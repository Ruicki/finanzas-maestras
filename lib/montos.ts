import { ErrorDeUsuario } from '@/lib/error-usuario';

/**
 * Guardianes de montos para las acciones de servidor.
 *
 * Las acciones de servidor son endpoints públicos: la validación del
 * formulario no basta. Y `if (monto <= 0)` no protege de todo: con `NaN`
 * cualquier comparación es falsa, así que NaN pasaba esas comprobaciones.
 * `createExpense`/`updateExpense` ni siquiera tenían una: un gasto negativo
 * sumaba dinero a la cuenta.
 */
/**
 * El monto más alto que cabe en las columnas de dinero (`Decimal(10, 2)`).
 * Uno mayor hacía fallar a Postgres por desbordamiento y la persona veía un
 * error genérico en vez de saber qué pasaba.
 */
export const MONTO_MAXIMO = 99_999_999.99;
const MENSAJE_MAXIMO = 'El monto es demasiado alto (máximo $99,999,999.99)';

export function assertMontoPositivo(monto: unknown, mensaje = 'El monto debe ser mayor a cero'): asserts monto is number {
    // Menos de medio centavo se guardaría como $0.00: también cuenta como cero.
    if (typeof monto !== 'number' || !Number.isFinite(monto) || Math.round(monto * 100) < 1) {
        throw new ErrorDeUsuario(mensaje);
    }
    if (monto > MONTO_MAXIMO) throw new ErrorDeUsuario(MENSAJE_MAXIMO);
}

export function assertMontoNoNegativo(monto: unknown, mensaje = 'El monto no puede ser negativo'): asserts monto is number {
    if (typeof monto !== 'number' || !Number.isFinite(monto) || monto < 0) {
        throw new ErrorDeUsuario(mensaje);
    }
    if (monto > MONTO_MAXIMO) throw new ErrorDeUsuario(MENSAJE_MAXIMO);
}

/**
 * Para campos opcionales (tasas, cuotas, cargos): sin valor (`null` o
 * `undefined`) no se comprueba; si lo hay, tiene que ser un número finito
 * dentro del rango. Postgres guarda NaN en columnas numeric sin protestar,
 * así que un NaN que se colaba quedaba guardado.
 */
/**
 * Para columnas Int (días, meses): además del rango, exige un entero. Un 2.5
 * o un NaN (campo vaciado, `parseFloat('')`) llegaban a Prisma, que fallaba
 * con un error interno en vez de un aviso que el usuario entienda.
 */
export function assertEnteroOpcionalEnRango(valor: unknown, min: number, max: number, mensaje: string): void {
    if (valor === null || valor === undefined) return;
    if (typeof valor !== 'number' || !Number.isInteger(valor) || valor < min || valor > max) {
        throw new ErrorDeUsuario(mensaje);
    }
}

export function assertOpcionalEnRango(valor: unknown, min: number, max: number, mensaje: string): void {
    if (valor === null || valor === undefined) return;
    // Pasarse del tope del dinero no es "ser negativo": que el aviso lo diga.
    if (typeof valor === 'number' && max >= MONTO_MAXIMO && valor > max) throw new ErrorDeUsuario(MENSAJE_MAXIMO);
    if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < min || valor > max) {
        throw new ErrorDeUsuario(mensaje);
    }
}
