import { assertMontoNoNegativo, assertMontoPositivo } from '@/lib/montos';

describe('assertMontoPositivo', () => {
    it('acepta montos mayores a cero', () => {
        expect(() => assertMontoPositivo(0.01)).not.toThrow();
        expect(() => assertMontoPositivo(1500)).not.toThrow();
    });

    it('rechaza cero, negativos, NaN, Infinity y lo que no es número', () => {
        for (const malo of [0, -5, NaN, Infinity, -Infinity, '10', null, undefined]) {
            expect(() => assertMontoPositivo(malo)).toThrow('El monto debe ser mayor a cero');
        }
    });

    it('NaN ya no se cuela como con `monto <= 0`', () => {
        expect(NaN <= 0).toBe(false); // por eso la comprobación vieja no lo detectaba
        expect(() => assertMontoPositivo(NaN)).toThrow();
    });

    it('usa el mensaje propio si se le da', () => {
        expect(() => assertMontoPositivo(-1, 'Monto debe ser positivo')).toThrow('Monto debe ser positivo');
    });
});

describe('assertMontoNoNegativo', () => {
    it('acepta cero y positivos', () => {
        expect(() => assertMontoNoNegativo(0)).not.toThrow();
        expect(() => assertMontoNoNegativo(2450.35)).not.toThrow();
    });

    it('rechaza negativos y NaN', () => {
        expect(() => assertMontoNoNegativo(-0.01)).toThrow('El monto no puede ser negativo');
        expect(() => assertMontoNoNegativo(NaN)).toThrow();
    });
});
