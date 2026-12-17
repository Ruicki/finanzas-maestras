import { errorDePresupuestoMensual } from '@/lib/budgets';

describe('errorDePresupuestoMensual', () => {
    it('acepta un presupuesto normal y el 0 (sin presupuesto)', () => {
        expect(errorDePresupuestoMensual(2026, 12, 300)).toBeNull();
        expect(errorDePresupuestoMensual(2026, 1, 0)).toBeNull();
    });

    it('rechaza meses fuera de 1-12 y años absurdos', () => {
        expect(errorDePresupuestoMensual(2026, 0, 100)).toBe('Mes no válido');
        expect(errorDePresupuestoMensual(2026, 13, 100)).toBe('Mes no válido');
        expect(errorDePresupuestoMensual(2026, 1.5, 100)).toBe('Mes no válido');
        expect(errorDePresupuestoMensual(NaN, 5, 100)).toBe('Año no válido');
        expect(errorDePresupuestoMensual(1999, 5, 100)).toBe('Año no válido');
    });

    it('rechaza límites no numéricos, infinitos o negativos', () => {
        expect(errorDePresupuestoMensual(2026, 5, NaN)).toBe('El límite no es válido');
        expect(errorDePresupuestoMensual(2026, 5, Infinity)).toBe('El límite no es válido');
        expect(errorDePresupuestoMensual(2026, 5, 100_000_000)).toBe('El límite no es válido');
        expect(errorDePresupuestoMensual(2026, 5, -5)).toBe('El límite no puede ser negativo');
    });
});
