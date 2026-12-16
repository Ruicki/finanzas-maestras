import { interesMensualDelPrestamo } from '@/lib/debts';
import { calculateNextPaymentSplit } from '@/lib/financial-engine';

describe('interesMensualDelPrestamo', () => {
    it('redondea a centavos sin error de coma flotante', () => {
        // 101 × 18 % / 12 = 1.515 → 1.52 (en coma flotante salía 1.5149999… → 1.51)
        expect(interesMensualDelPrestamo(101, 18)).toBe(1.52);
        expect(interesMensualDelPrestamo(100.5, 36)).toBe(3.02);
        expect(interesMensualDelPrestamo(9750, 7.5)).toBe(60.94);
    });

    it('coincide con el "Interés / Mes" que muestra la tarjeta', () => {
        for (const [saldo, tasa] of [[101, 18], [15000, 7.5], [2345.67, 24.5], [0.5, 36]]) {
            expect(interesMensualDelPrestamo(saldo, tasa)).toBe(calculateNextPaymentSplit(saldo, tasa, 0).interest);
        }
    });

    it('es 0 sin saldo o sin tasa', () => {
        expect(interesMensualDelPrestamo(0, 18)).toBe(0);
        expect(interesMensualDelPrestamo(-50, 18)).toBe(0);
        expect(interesMensualDelPrestamo(1000, 0)).toBe(0);
        expect(interesMensualDelPrestamo(1000, NaN)).toBe(0);
    });
});
