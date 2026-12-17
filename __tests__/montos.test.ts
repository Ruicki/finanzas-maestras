import { assertEnteroOpcionalEnRango, assertMontoNoNegativo, assertMontoPositivo } from '@/lib/montos';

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

import { assertOpcionalEnRango } from '@/lib/montos';

describe('assertOpcionalEnRango', () => {
    const tasa = (v: unknown) => assertOpcionalEnRango(v, 0, 100, 'La tasa debe estar entre 0 y 100');

    it('sin valor no comprueba nada', () => {
        expect(() => tasa(null)).not.toThrow();
        expect(() => tasa(undefined)).not.toThrow();
    });

    it('acepta valores dentro del rango, incluidos los extremos', () => {
        expect(() => tasa(0)).not.toThrow();
        expect(() => tasa(6.25)).not.toThrow();
        expect(() => tasa(100)).not.toThrow();
    });

    it('rechaza fuera de rango, NaN e Infinity', () => {
        for (const malo of [-0.5, 100.01, NaN, Infinity, '5']) {
            expect(() => tasa(malo)).toThrow('La tasa debe estar entre 0 y 100');
        }
    });
});

describe('límites de los montos', () => {
    const { assertMontoPositivo, assertMontoNoNegativo, MONTO_MAXIMO } = jest.requireActual('@/lib/montos');

    it('acepta el máximo que cabe en la base y rechaza lo que no cabe', () => {
        expect(() => assertMontoPositivo(MONTO_MAXIMO)).not.toThrow();
        expect(() => assertMontoPositivo(100_000_000)).toThrow('demasiado alto');
        expect(() => assertMontoNoNegativo(1e12)).toThrow('demasiado alto');
    });

    it('un monto positivo de menos de medio centavo cuenta como cero', () => {
        expect(() => assertMontoPositivo(0.001)).toThrow('mayor a cero');
        expect(() => assertMontoPositivo(0.004)).toThrow('mayor a cero');
        expect(() => assertMontoPositivo(0.005)).not.toThrow();
        expect(() => assertMontoPositivo(0.01)).not.toThrow();
    });
});

describe('assertOpcionalEnRango con el tope del dinero', () => {
    const { assertOpcionalEnRango, MONTO_MAXIMO } = jest.requireActual('@/lib/montos');

    it('pasarse del tope avisa de eso, no del mensaje de negativo', () => {
        expect(() => assertOpcionalEnRango(500_000_000, 0, MONTO_MAXIMO, 'La anualidad no puede ser negativa'))
            .toThrow('demasiado alto');
        expect(() => assertOpcionalEnRango(-1, 0, MONTO_MAXIMO, 'La anualidad no puede ser negativa'))
            .toThrow('no puede ser negativa');
        expect(() => assertOpcionalEnRango(120, 0, MONTO_MAXIMO, 'x')).not.toThrow();
    });
});

describe('assertEnteroOpcionalEnRango (columnas Int: días, meses)', () => {
    const plazo = (v: unknown) => () => assertEnteroOpcionalEnRango(v, 0, 1200, 'plazo');

    it('acepta vacío, 0 y enteros dentro del rango', () => {
        expect(plazo(undefined)).not.toThrow();
        expect(plazo(null)).not.toThrow();
        expect(plazo(0)).not.toThrow();
        expect(plazo(36)).not.toThrow();
    });

    it('rechaza NaN (campo vaciado), decimales y fuera de rango con el aviso', () => {
        expect(plazo(NaN)).toThrow('plazo');
        expect(plazo(2.5)).toThrow('plazo');
        expect(plazo(-1)).toThrow('plazo');
        expect(plazo(1201)).toThrow('plazo');
        expect(plazo('12')).toThrow('plazo');
    });
});
