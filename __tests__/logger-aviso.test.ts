import { logger, reportError } from '@/lib/logger';
import { ErrorDeUsuario } from '@/lib/error-usuario';

describe('reportError', () => {
    afterEach(() => jest.restoreAllMocks());

    it('registra un aviso para el usuario como warn, no como error', () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger);
        const error = jest.spyOn(logger, 'error').mockImplementation(() => logger);
        const e = new ErrorDeUsuario('Saldo insuficiente');
        expect(reportError(e, { accion: 'crear gasto', profileId: 1 })).toBe(e);
        expect(warn).toHaveBeenCalledWith('Saldo insuficiente', expect.objectContaining({ accion: 'crear gasto', aviso: true }));
        expect(error).not.toHaveBeenCalled();
    });

    it('un fallo real sigue siendo error, con su pila', () => {
        const error = jest.spyOn(logger, 'error').mockImplementation(() => logger);
        reportError(new Error('connection refused'), { accion: 'crear gasto' });
        expect(error).toHaveBeenCalledWith('connection refused', expect.objectContaining({ accion: 'crear gasto', stack: expect.any(String) }));
    });
});
