import { claveDeComercio, interpretarAviso, limpiarTexto, pareceElMismoNombre } from '@/lib/ingest/parser';

// Textos con la forma real de los avisos; nombres, montos y números inventados.
const correo = (remitente: string, texto: string, titulo = '') =>
    interpretarAviso({ canal: 'CORREO', remitente, titulo, texto });
const BG_TARJETA = 'transaccionesbg@bgeneral.com';
const BG = 'mensajesyalertas@bgeneral.com';
const YAPPY = 'notificaciones@yappy.com.pa';

describe('Banco General', () => {
    it('lee una compra con tarjeta', () => {
        expect(correo(BG_TARJETA, 'Escríbenos a info@bgeneral.com. | La tarjeta VISA DEBITO PLATINUM a nombre de ANA PEREZ, terminación 1234 pagó $1,002.50 en FACEBK *AB12CD. |\n| Si no reconoces la transacción llámanos al 300-5000. |'))
            .toMatchObject({ resultado: 'MOVIMIENTO', tipo: 'GASTO', monto: 1002.5, contraparte: 'FACEBK *AB12CD', terminacion: '1234', llegaDoble: false });
    });
    it('conserva el punto dentro del nombre del comercio', () => {
        expect(correo(BG_TARJETA, '<td>terminaci&oacute;n 1234 pag&oacute; $9.99 en NETFLIX.COM.</td><td>Si no reconoces</td>'))
            .toMatchObject({ contraparte: 'NETFLIX.COM', monto: 9.99 });
    });
    it('ignora la compra rechazada y la recarga rechazada', () => {
        expect(correo(BG_TARJETA, 'Por falta de fondos, se rechazó el pago en SUPER por $53.66 con la tarjeta VISA')).toMatchObject({ resultado: 'IGNORAR' });
        expect(correo(BG, 'Tu recarga de METRO Y METROBUS por US$1.00 realizada por BANCA MOVIL fue RECHAZADA.')).toMatchObject({ resultado: 'IGNORAR' });
    });
    it('lee una transferencia con su cuenta de destino', () => {
        expect(correo(BG, 'Hola, ANA:\n\nLa siguiente transferencia, debitada de la cuenta con terminación 5555, ha sido realizada:\n\nA: Comercio SA\nBanco: BANCO ALIADO\nCuenta con terminación: 6666\nMonto: US$15.00\nFecha de transferencia: 02-dic-26'))
            .toMatchObject({ monto: 15, contraparte: 'Comercio SA', terminacion: '5555', destino: { banco: 'BANCO ALIADO', terminacion: '6666' }, llegaDoble: true });
    });
    it('lee una transferencia cuyo aviso omite la cuenta de origen', () => {
        expect(correo(BG, 'La siguiente transferencia, debitada de la cuenta con terminación , ha sido realizada: A: Comercio SA Banco: BANCO ALIADO Cuenta con terminación: 6666 Monto: US$15.00'))
            .toMatchObject({ terminacion: '', monto: 15 });
    });
    it('lee recargas de transporte y de celular', () => {
        expect(correo(BG, 'Tu recarga de METRO Y METROBUS por US$2.20 realizada por BANCA MOVIL fue REALIZADA. Para'))
            .toMatchObject({ contraparte: 'Recarga METRO Y METROBUS', monto: 2.2, llegaDoble: true });
        expect(correo(BG, 'Tu recarga a +MÓVIL por US$10.00 fue realizada el 07-dic-26 a las 7:27 am. El número de referencia es 1000000001.'))
            .toMatchObject({ contraparte: 'Recarga +MÓVIL', referencia: '1000000001' });
    });
    it('no cuenta un pago que solo fue creado', () => {
        expect(correo(BG, 'El siguiente pago ha sido creado: Entidad: METRO Referencia: 001')).toMatchObject({ resultado: 'IGNORAR' });
    });
});

describe('Yappy', () => {
    const aviso = (verbo: string, quien: string) =>
        `| # *${verbo} con Yappy* ## *$65.00 * | | ${quien} | | Fecha *15 dic 2026 04:49 p. m.* | Mensaje | Confirmación *ABCDE-12345678* |`;

    it('distingue recibido, enviado y pagado', () => {
        expect(correo(YAPPY, aviso('Te enviaron', 'Enviado por *Ana** Perez* *60000000*')))
            .toMatchObject({ tipo: 'INGRESO', monto: 65, contraparte: 'Ana Perez', referencia: 'ABCDE-12345678' });
        expect(correo(YAPPY, aviso('Enviaste', 'Enviado a *Luis Diaz* *60000000*'))).toMatchObject({ tipo: 'GASTO', contraparte: 'Luis Diaz' });
        expect(correo(YAPPY, aviso('Pagaste', 'Pagado a *tienda*'))).toMatchObject({ tipo: 'GASTO', contraparte: 'tienda' });
    });
});

describe('avisos que no son movimientos, o no se conocen', () => {
    const notificacion = (texto: string) =>
        interpretarAviso({ canal: 'NOTIFICACION', remitente: 'com.banistmo.app', titulo: 'Banistmo', texto });

    it('nunca deja pasar códigos, aunque traigan monto', () => {
        expect(notificacion('Tu código de seguridad es 123456 para pagar $20.00')).toMatchObject({ resultado: 'IGNORAR' });
    });
    it('manda a revisión un formato nuevo con monto', () => {
        expect(notificacion('Compra por $12.50 en SUPER con tarjeta terminada en 4321. Código de autorización 9988'))
            .toMatchObject({ resultado: 'DESCONOCIDO', banco: 'BANISTMO', monto: 12.5, tipo: 'GASTO', terminacion: '4321' });
        expect(notificacion('Recibiste una transferencia de B/.100.00')).toMatchObject({ tipo: 'INGRESO', monto: 100 });
    });
    it('ignora inicios de sesión y remitentes ajenos', () => {
        expect(correo('notificaciones@banistmo.com', 'Reporte - Inicio de sesión en el dispositivo, el día 2026-12-16')).toMatchObject({ resultado: 'IGNORAR' });
        expect(correo('transaccionesbg@bgeneral.com.ejemplo.com', 'terminación 1234 pagó $10.00 en X. Si')).toMatchObject({ resultado: 'IGNORAR' });
    });
});

describe('utilidades', () => {
    it('limpia HTML, estilos y entidades', () => {
        expect(limpiarTexto('<style>a{b:1}</style><p>pag&oacute;&nbsp;&#36;5</p>')).toBe('pagó $5');
        expect(limpiarTexto('&#99999999999; ok')).toBe('ok');
    });
    it('reconoce el mismo comercio y la misma suscripción', () => {
        expect(claveDeComercio('FACEBK *AB12')).toBe(claveDeComercio('FACEBK *ZZ99'));
        expect(pareceElMismoNombre('Netflix', 'NETFLIX.COM')).toBe(true);
        expect(pareceElMismoNombre('Luz', 'SUPER 99')).toBe(false);
    });
});
