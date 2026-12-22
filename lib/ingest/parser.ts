/**
 * Convierte el aviso de un banco (correo o notificación del teléfono) en un
 * movimiento. Funciones puras: ni base de datos ni red.
 *
 * Tres salidas posibles, y ninguna es un descarte silencioso:
 *  - MOVIMIENTO: formato conocido, se entiende entero.
 *  - IGNORAR: se sabe qué es y no mueve dinero (rechazo, inicio de sesión…).
 *  - DESCONOCIDO: habla de un monto pero con un formato no visto todavía. Va a
 *    la bandeja para que lo decida la persona.
 */

export type Banco = 'BANCO_GENERAL' | 'YAPPY' | 'BANISTMO';
export type TipoMovimiento = 'GASTO' | 'INGRESO';

export interface Aviso {
    canal: 'CORREO' | 'NOTIFICACION';
    /** Dirección de correo o nombre de paquete de la app de Android. */
    remitente: string;
    titulo: string;
    texto: string;
}

export interface Movimiento {
    resultado: 'MOVIMIENTO';
    banco: Banco;
    tipo: TipoMovimiento;
    monto: number;
    contraparte: string;
    /** Últimos 4 de la cuenta o tarjeta propia; '' si el aviso no lo dice. */
    terminacion: string;
    referencia: string | null;
    /** Solo en transferencias: cuenta que recibe, para detectar las propias. */
    destino: { banco: string; terminacion: string } | null;
    /** El banco manda este aviso por duplicado (dos correos, ids distintos). */
    llegaDoble: boolean;
}

export type ResultadoDeAviso =
    | Movimiento
    | { resultado: 'IGNORAR'; motivo: string }
    | { resultado: 'DESCONOCIDO'; banco: Banco; monto: number; tipo: TipoMovimiento; texto: string; terminacion: string };

const BANCO_POR_REMITENTE: Record<string, Banco> = {
    'transaccionesbg@bgeneral.com': 'BANCO_GENERAL',
    'mensajesyalertas@bgeneral.com': 'BANCO_GENERAL',
    'notificaciones@yappy.com.pa': 'YAPPY',
    'notificaciones@banistmo.com': 'BANISTMO',
};

/**
 * Códigos de un solo uso y claves. El script y la app ya los filtran antes de
 * enviar; aquí se repite para que nunca lleguen a guardarse. "Código de
 * autorización" queda fuera a propósito: lo traen las compras normales.
 */
const ES_SECRETO = /c[oó]digo (?:de (?:seguridad|verificaci[oó]n|acceso|confirmaci[oó]n)|para tu compra|temporal|otp|es\b)|clave (?:din[aá]mica|temporal|de acceso)|contrase[nñ]a|\botp\b|\bpin\b|token/i;

const MONTO = String.raw`(?:US|B\/\.?|USD)?\s*\$?\s*(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)`;
const MONTO_CON_SIMBOLO = /(?:US\$|\$|B\/\.?|USD)\s*(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/i;

export function leerMonto(texto: string): number | null {
    const n = Number(texto.replace(/,/g, ''));
    return Number.isFinite(n) && n > 0 ? n : null;
}

const ENTIDADES: Record<string, string> = {
    nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
    aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ',
    Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ',
};

function codigoATexto(codigo: number): string {
    return codigo > 0 && codigo <= 0x10ffff ? String.fromCodePoint(codigo) : ' ';
}

/** HTML o texto del correo a una sola línea legible. */
export function limpiarTexto(texto: string): string {
    return texto
        .replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => codigoATexto(parseInt(h, 16)))
        .replace(/&#(\d+);/g, (_, d: string) => codigoATexto(Number(d)))
        .replace(/&([a-z]+);/gi, (todo, nombre: string) => ENTIDADES[nombre] ?? todo)
        .replace(/[\u200b-\u200f\u034f\ufeff|]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

type Parcial = Partial<Omit<Movimiento, 'resultado' | 'banco' | 'monto'>> & { tipo: TipoMovimiento; contraparte: string };

function movimiento(banco: Banco, montoTexto: string, datos: Parcial): Movimiento | null {
    const monto = leerMonto(montoTexto);
    if (monto === null) return null;
    return {
        resultado: 'MOVIMIENTO', banco, monto, terminacion: '', referencia: null, destino: null, llegaDoble: false,
        ...datos,
        contraparte: datos.contraparte.trim().slice(0, 120),
    };
}

function bancoGeneral(t: string): Movimiento | { resultado: 'IGNORAR'; motivo: string } | null {
    if (/se rechaz[oó] el pago|fue RECHAZAD[AO]/i.test(t)) return { resultado: 'IGNORAR', motivo: 'Operación rechazada' };
    if (/pago ha sido creado/i.test(t)) return { resultado: 'IGNORAR', motivo: 'Pago creado, todavía sin cobrar' };

    let m = t.match(new RegExp(String.raw`terminaci[oó]n (\d{4}),? pag[oó] ${MONTO} en (.+?)\.(?=\s|$)`, 'i'));
    if (m) return movimiento('BANCO_GENERAL', m[2], { tipo: 'GASTO', contraparte: m[3], terminacion: m[1] });

    m = t.match(new RegExp(String.raw`debitada de la cuenta con terminaci[oó]n\s*(\d{4})?\s*,.*?realizada:\s*A: (.+?) Banco: (.+?) Cuenta con terminaci[oó]n:\s*(\d{4})?.*?Monto: ${MONTO}`, 'i'));
    if (m) {
        return movimiento('BANCO_GENERAL', m[5], {
            tipo: 'GASTO', contraparte: m[2], terminacion: m[1] ?? '', llegaDoble: true,
            destino: { banco: m[3].trim(), terminacion: m[4] ?? '' },
        });
    }

    m = t.match(new RegExp(String.raw`Tu recarga (?:de|a) (.+?) por ${MONTO} .*?fue realizada`, 'i'));
    if (m) {
        return movimiento('BANCO_GENERAL', m[2], {
            tipo: 'GASTO', contraparte: `Recarga ${m[1]}`, llegaDoble: true,
            referencia: t.match(/n[uú]mero de referencia es (\d+)/i)?.[1] ?? null,
        });
    }
    return null;
}

function yappy(conAsteriscos: string): Movimiento | null {
    const t = conAsteriscos.replace(/[*#]/g, ' ').replace(/\s+/g, ' ');
    const m = t.match(new RegExp(String.raw`(Te enviaron|Enviaste|Pagaste) con Yappy ${MONTO} (?:Enviado por|Enviado a|Pagado a) (.+?)(?: \d{7,8})? Fecha`, 'i'));
    if (!m) return null;
    return movimiento('YAPPY', m[2], {
        tipo: /^te enviaron/i.test(m[1]) ? 'INGRESO' : 'GASTO',
        contraparte: m[3],
        referencia: t.match(/Confirmaci[oó]n ([A-Z]{5}-\d{6,})/i)?.[1] ?? null,
    });
}

function bancoDe(aviso: Aviso): Banco | null {
    const remitente = aviso.remitente.trim().toLowerCase();
    if (aviso.canal === 'CORREO') return BANCO_POR_REMITENTE[remitente] ?? null;
    if (remitente.includes('banistmo')) return 'BANISTMO';
    if (remitente.includes('yappy')) return 'YAPPY';
    if (remitente.includes('bgeneral') || remitente.includes('bancogeneral')) return 'BANCO_GENERAL';
    return null;
}

export function interpretarAviso(aviso: Aviso): ResultadoDeAviso {
    const banco = bancoDe(aviso);
    if (!banco) return { resultado: 'IGNORAR', motivo: 'Remitente no reconocido' };

    const texto = limpiarTexto(aviso.texto);
    const todo = `${limpiarTexto(aviso.titulo)} ${texto}`;

    const conocido = banco === 'BANCO_GENERAL' ? bancoGeneral(texto) : banco === 'YAPPY' ? yappy(texto) : null;
    if (conocido) return conocido;

    if (ES_SECRETO.test(todo)) return { resultado: 'IGNORAR', motivo: 'Código o clave' };
    if (/inicio de sesi[oó]n/i.test(todo)) return { resultado: 'IGNORAR', motivo: 'Inicio de sesión' };
    if (/rechazad|declinad|no fue aprobad|fondos insuficientes/i.test(todo)) {
        return { resultado: 'IGNORAR', motivo: 'Operación rechazada' };
    }

    const monto = leerMonto(todo.match(MONTO_CON_SIMBOLO)?.[1] ?? '');
    if (monto === null) return { resultado: 'IGNORAR', motivo: 'No menciona ningún monto' };

    return {
        resultado: 'DESCONOCIDO', banco, monto,
        tipo: /recibi|te envi|acredit|dep[oó]sito|abono|a tu favor/i.test(todo) ? 'INGRESO' : 'GASTO',
        texto: todo.slice(0, 300),
        terminacion: todo.match(/(?:terminaci[oó]n|terminad[ao] en|\*{2,}|x{2,})\s*:?\s*(\d{4})\b/i)?.[1] ?? '',
    };
}

/**
 * Clave del comercio para recordar su categoría: sin el código que cambia en
 * cada cobro ("FACEBK *RQDHBN66P4" y "FACEBK *ABCD" son el mismo comercio).
 */
export function claveDeComercio(contraparte: string): string {
    return contraparte
        .split('*')[0]
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .slice(0, 60);
}

/** ¿El nombre de una suscripción ("Netflix") aparece en el comercio ("NETFLIX.COM")? */
export function pareceElMismoNombre(a: string, b: string): boolean {
    const x = claveDeComercio(a).replace(/ /g, '');
    const y = claveDeComercio(b).replace(/ /g, '');
    return x.length >= 4 && y.length >= 4 && (x.includes(y) || y.includes(x));
}
