import { getDaysToCutoff, getDaysToPayment, getBestPurchaseDay } from '@/lib/financial-engine';
import { formatEnTimezonaDeNegocio } from '@/lib/dates';

/**
 * Las tarjetas se renderizan primero en el servidor (Vercel corre en UTC) y
 * luego en el navegador (Panamá). Los días y la fecha del corte tienen que
 * salir iguales en los dos y ser los del calendario de Panamá: por eso las
 * fechas quedan ancladas al mediodía UTC (como `parseDateOnly`), que es el
 * mismo día en cualquier zona razonable. Con medianoche local, el servidor
 * mostraba el corte un día antes.
 *
 * Para probarlo en otra zona: `TZ=UTC npx jest dias-zona`.
 */
describe('días al corte y al pago', () => {
    const dia = (d: Date) => formatEnTimezonaDeNegocio(d, { day: 'numeric', month: 'numeric' });

    beforeEach(() => {
        jest.useFakeTimers();
        // 15 de diciembre, 22:00 en Panamá (16 de diciembre, 03:00 UTC).
        jest.setSystemTime(new Date('2026-12-16T03:00:00Z'));
    });

    afterEach(() => jest.useRealTimers());

    it('el corte del 20 queda a 5 días, anclado al mediodía UTC del 20', () => {
        const r = getDaysToCutoff(20);
        expect(r.days).toBe(5);
        expect(r.date.toISOString()).toBe('2026-12-20T12:00:00.000Z');
        expect(dia(r.date)).toBe('20/12');
    });

    it('un corte ya pasado (día 10) es el 10 de enero', () => {
        const r = getDaysToCutoff(10);
        expect(r.days).toBe(26);
        expect(r.date.toISOString()).toBe('2027-01-10T12:00:00.000Z');
    });

    it('el pago del 28 queda a 13 días', () => {
        const r = getDaysToPayment(28);
        expect(r.days).toBe(13);
        expect(r.date.toISOString()).toBe('2026-12-28T12:00:00.000Z');
    });

    it('el mejor día para comprar con corte el 20 es el 21, en 6 días', () => {
        const r = getBestPurchaseDay(20);
        expect(r.date.toISOString()).toBe('2026-12-21T12:00:00.000Z');
        expect(r.daysRemaining).toBe(6);
    });
});
