import { ErrorDeUsuario, mensajeDeError, PREFIJO_AVISO } from '@/lib/error-usuario';
import { assertMontoPositivo } from '@/lib/montos';

describe('ErrorDeUsuario', () => {
    it('guarda el aviso en el digest, que es lo único que Next manda al navegador en producción', () => {
        const e = new ErrorDeUsuario('Saldo insuficiente');
        expect(e).toBeInstanceOf(Error);
        expect(e.message).toBe('Saldo insuficiente');
        expect(e.digest).toBe(PREFIJO_AVISO + 'Saldo insuficiente');
    });

    it('los guardianes de montos lanzan avisos legibles', () => {
        expect(() => assertMontoPositivo(-1)).toThrow(ErrorDeUsuario);
    });
});

describe('mensajeDeError', () => {
    it('en producción recupera el aviso desde el digest', () => {
        // Así llega al cliente: mensaje genérico de React y el digest original.
        const recibido = Object.assign(
            new Error('An error occurred in the Server Components render. The specific message is omitted in production builds to avoid leaking sensitive details.'),
            { digest: PREFIJO_AVISO + 'Saldo insuficiente en "Banco": tienes $5.14 disponibles' },
        );
        expect(mensajeDeError(recibido, 'Error al guardar')).toBe('Saldo insuficiente en "Banco": tienes $5.14 disponibles');
    });

    it('usa el respaldo para un error técnico oculto por Next', () => {
        const recibido = Object.assign(
            new Error('An error occurred in the Server Components render. The specific message is omitted in production builds to avoid leaking sensitive details.'),
            { digest: '1234567890' },
        );
        expect(mensajeDeError(recibido, 'Error al guardar')).toBe('Error al guardar');
    });

    it('en desarrollo (o en el cliente) usa el mensaje del error', () => {
        expect(mensajeDeError(new Error('Monto inválido'), 'Error')).toBe('Monto inválido');
    });

    it('usa el respaldo si no hay nada legible', () => {
        expect(mensajeDeError(undefined, 'Error al guardar')).toBe('Error al guardar');
        expect(mensajeDeError('texto', 'Error al guardar')).toBe('Error al guardar');
        expect(mensajeDeError(new Error(''), 'Error al guardar')).toBe('Error al guardar');
    });
});
