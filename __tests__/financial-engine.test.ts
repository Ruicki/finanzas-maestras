import {
    calculateSalary,
    calculateCreditHealth,
    calculateMinimumPayment,
    calculateProjectedInterest,
    calculateMonthlyCharges,
    getDaysToCutoff,
    getDaysToPayment,
    calculateNextPaymentSplit,
    calculateLoanPayoffDate,
    calculatePayoffImpact,
    simularAmortizacion,
    getBestPurchaseDay,
    roundToCents,
} from '../lib/financial-engine';
import { PanamaTaxStrategy } from '../lib/strategies/tax/panama.tax.strategy';

const taxStrategy = new PanamaTaxStrategy();

describe('roundToCents', () => {
    it('rounds to 2 decimal places', () => {
        expect(roundToCents(14.535)).toBe(14.54);
        expect(roundToCents(14.534)).toBe(14.53);
        expect(roundToCents(0.1 + 0.2)).toBe(0.3);
    });

    it('rounds 1.005 correctly (Math.round(1.005*100)/100 da 1 por error de punto flotante)', () => {
        expect(roundToCents(1.005)).toBe(1.01);
    });
});

describe('calculateSalary', () => {
    it('calculates taxes below first bracket ($833/month)', () => {
        const result = calculateSalary(833, 0, 'monthly', 0, taxStrategy);
        expect(result.grossVal).toBe(833);
        expect(result.incomeTax).toBe(0);
        expect(result.socialSec).toBeCloseTo(833 * 0.0975, 2);
        expect(result.eduIns).toBeCloseTo(833 * 0.0125, 2);
    });

    it('calculates taxes in second bracket ($1,500/month)', () => {
        const result = calculateSalary(1500, 0, 'monthly', 0, taxStrategy);
        expect(result.incomeTax).toBeCloseTo(87.5, 2);
    });

    it('applies absent days deduction', () => {
        const result = calculateSalary(1500, 0, 'monthly', 2, taxStrategy);
        expect(result.grossAfterAbsence).toBe(1400);
        expect(result.incomeTax).toBeCloseTo(72.5, 2);
    });

    it('handles bonuses correctly', () => {
        const result = calculateSalary(1500, 500, 'monthly', 0, taxStrategy);
        expect(result.bonus).toBe(500);
    });

    it('en quincenal cada pago descuenta la mitad que el mes ($750 por quincena = $1,500 al mes)', () => {
        const mensual = calculateSalary(1500, 0, 'monthly', 0, taxStrategy);
        const quincena = calculateSalary(750, 0, 'biweekly', 0, taxStrategy);
        // Antes: SS 146.25 e ISR 156.25 por quincena (más que el mes entero).
        // Cada parte se redondea a centavos (9.375 → 9.38): tolerancia de 1 centavo.
        const centavo = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(0.0051);
        centavo(quincena.socialSec, mensual.socialSec / 2);
        centavo(quincena.eduIns, mensual.eduIns / 2);
        centavo(quincena.incomeTax, mensual.incomeTax / 2);
        expect(quincena.netVal * 2).toBeCloseTo(mensual.netVal, 1);
    });

    it('en quincenal los días faltados se descuentan sobre 15 días', () => {
        const result = calculateSalary(750, 0, 'biweekly', 3, taxStrategy);
        expect(result.grossAfterAbsence).toBe(600);
        expect(result.socialSec).toBeCloseTo(600 * 0.0975, 2);
    });
});

describe('calculateCreditHealth', () => {
    it('returns Excellent for utilization <= 10%', () => {
        expect(calculateCreditHealth(5).status).toBe('Excellent');
        expect(calculateCreditHealth(10).status).toBe('Excellent');
    });

    it('returns Good for utilization 11-30%', () => {
        expect(calculateCreditHealth(15).status).toBe('Good');
        expect(calculateCreditHealth(30).status).toBe('Good');
    });

    it('returns Fair for utilization 31-75%', () => {
        expect(calculateCreditHealth(50).status).toBe('Fair');
        expect(calculateCreditHealth(75).status).toBe('Fair');
    });

    it('returns Critical for utilization > 75%', () => {
        expect(calculateCreditHealth(80).status).toBe('Critical');
        expect(calculateCreditHealth(100).status).toBe('Critical');
    });
});

describe('calculateProjectedInterest', () => {
    it('calculates interest correctly for CMF rate (6.25%)', () => {
        expect(calculateProjectedInterest(500, 6.25)).toBeCloseTo(31.25, 2);
    });

    it('returns 0 for zero balance', () => {
        expect(calculateProjectedInterest(0, 6.25)).toBe(0);
    });

    it('returns 0 for zero rate', () => {
        expect(calculateProjectedInterest(500, 0)).toBe(0);
    });

    it('handles negative balance gracefully', () => {
        expect(calculateProjectedInterest(-100, 6.25)).toBe(0);
    });
});

describe('calculateMinimumPayment', () => {
    it('calculates minimum payment correctly', () => {
        const result = calculateMinimumPayment(1000, 6.25, 0.25, 3.0, 0.07);
        expect(result).toBeCloseTo(99.38, 2);
    });

    it('returns 0 for zero balance', () => {
        expect(calculateMinimumPayment(0, 6.25)).toBe(0);
    });

    it('returns 0 for negative balance', () => {
        expect(calculateMinimumPayment(-500, 6.25)).toBe(0);
    });

    it('applies minFloor when total is below it', () => {
        const result = calculateMinimumPayment(100, 0, 0, 3, 0, 25);
        expect(result).toBe(25);
    });
});

describe('calculateMonthlyCharges', () => {
    it('calculates interest + insurance breakdown', () => {
        const result = calculateMonthlyCharges(1000, 6.25, 0.25);
        expect(result.interest).toBeCloseTo(62.50, 2);
        expect(result.insurance).toBeCloseTo(2.50, 2);
        expect(result.total).toBeCloseTo(65.00, 2);
    });

    it('returns zeros for zero balance', () => {
        const result = calculateMonthlyCharges(0, 6.25, 0.25);
        expect(result.interest).toBe(0);
        expect(result.insurance).toBe(0);
        expect(result.total).toBe(0);
    });
});

describe('getDaysToCutoff', () => {
    it('returns a valid result structure', () => {
        const result = getDaysToCutoff(15);
        expect(result).toHaveProperty('days');
        expect(result).toHaveProperty('date');
        expect(result).toHaveProperty('status');
        expect(['normal', 'warning', 'urgent', 'passed']).toContain(result.status);
    });

    it('returns non-negative days', () => {
        const result = getDaysToCutoff(15);
        expect(result.days).toBeGreaterThanOrEqual(0);
    });

    it('treats day 0 as urgent', () => {
        const today = new Date();
        const result = getDaysToCutoff(today.getDate());
        expect(result.days).toBe(0);
        expect(result.status).toBe('urgent');
    });
});

describe('getDaysToPayment', () => {
    it('returns a valid result with days and date', () => {
        const result = getDaysToPayment(15);
        expect(result).toHaveProperty('days');
        expect(result).toHaveProperty('date');
        expect(result.days).toBeGreaterThanOrEqual(0);
        expect(result.date).toBeInstanceOf(Date);
    });
});

describe('getBestPurchaseDay', () => {
    it('returns a date after the cutoff day', () => {
        const result = getBestPurchaseDay(15);
        expect(result.date.getDate()).toBe(16);
    });

    it('returns positive daysRemaining when cutoff is in future', () => {
        const today = new Date();
        const futureCutoff = today.getDate() > 1 ? 1 : 28;
        const result = getBestPurchaseDay(futureCutoff);
        expect(typeof result.daysRemaining).toBe('number');
    });

    it('returns next month when past cutoff', () => {
        const today = new Date();
        const pastCutoff = Math.max(1, today.getDate() - 1);
        const result = getBestPurchaseDay(pastCutoff);
        expect(result.date).toBeInstanceOf(Date);
        expect(result.daysRemaining).toBeGreaterThanOrEqual(0);
    });
});

describe('calculateNextPaymentSplit', () => {
    it('splits payment correctly between principal and interest', () => {
        const result = calculateNextPaymentSplit(10000, 12, 200);
        expect(result.interest).toBeCloseTo(100, 2);
        expect(result.principal).toBeCloseTo(100, 2);
        expect(result.isNegativeAmortization).toBe(false);
    });

    it('detects negative amortization when payment < interest', () => {
        const result = calculateNextPaymentSplit(100000, 12, 500);
        expect(result.isNegativeAmortization).toBe(true);
        expect(result.principal).toBe(0);
    });

    it('returns zeros for zero balance', () => {
        const result = calculateNextPaymentSplit(0, 12, 200);
        expect(result.principal).toBe(0);
        expect(result.interest).toBe(0);
    });
});

describe('calculateLoanPayoffDate', () => {
    it('returns a date in the future for a valid loan', () => {
        const result = calculateLoanPayoffDate(10000, 12, 200);
        expect(result).toBeInstanceOf(Date);
        expect(result!.getTime()).toBeGreaterThan(Date.now());
    });

    it('returns today for zero balance', () => {
        const result = calculateLoanPayoffDate(0, 12, 200);
        expect(result).toBeInstanceOf(Date);
    });

    it('returns null when payment is zero', () => {
        const result = calculateLoanPayoffDate(10000, 12, 0);
        expect(result).toBeNull();
    });

    it('handles zero interest rate', () => {
        const result = calculateLoanPayoffDate(1000, 0, 100);
        expect(result).toBeInstanceOf(Date);
        const months = Math.ceil(1000 / 100);
        const expected = new Date();
        expected.setMonth(expected.getMonth() + months);
        expect(result!.getMonth()).toBe(expected.getMonth());
    });

    it('returns null for forever debt (payment < interest)', () => {
        const result = calculateLoanPayoffDate(100000, 12, 500);
        expect(result).toBeNull();
    });
});

describe('calculatePayoffImpact', () => {
    it('calculates months and interest saved with extra payment', () => {
        const result = calculatePayoffImpact(10000, 12, 200, 100);
        expect(result).not.toBeNull();
        expect(result!.monthsSaved).toBeGreaterThanOrEqual(0);
        expect(result!.interestSaved).toBeGreaterThanOrEqual(0);
        expect(result!.newDate).toBeInstanceOf(Date);
    });

    it('returns null when no payoff possible', () => {
        const result = calculatePayoffImpact(100000, 12, 500, 100);
        expect(result).toBeNull();
    });

    it('el ahorro es el de una amortización mes a mes', () => {
        // Calculado a mano mes a mes (interés redondeado al centavo).
        expect(calculatePayoffImpact(10000, 12, 200, 100)).toMatchObject({ monthsSaved: 29, interestSaved: 1707.4 });
        // La estimación anterior decía $190.
        expect(calculatePayoffImpact(15000, 9, 350, 50)).toMatchObject({ monthsSaved: 7, interestSaved: 484.54 });
        expect(calculatePayoffImpact(5000, 18, 150, 50)).toMatchObject({ monthsSaved: 15, interestSaved: 669.64 });
    });
});

describe('simularAmortizacion', () => {
    it('sin interés: saldo entre cuota, la última parcial', () => {
        expect(simularAmortizacion(1000, 0, 300)).toEqual({ meses: 4, interesTotal: 0 });
    });

    it('cuenta el interés de cada mes', () => {
        // 1000 al 12 %: 10.00 el primer mes (queda 500), 5.00 el segundo.
        expect(simularAmortizacion(1000, 12, 510)).toEqual({ meses: 2, interesTotal: 15 });
    });

    it('null si la cuota no cubre el interés, o si es cero', () => {
        expect(simularAmortizacion(100000, 12, 1000)).toBeNull();
        expect(simularAmortizacion(1000, 12, 0)).toBeNull();
    });

    it('saldo cero: nada que pagar', () => {
        expect(simularAmortizacion(0, 12, 100)).toEqual({ meses: 0, interesTotal: 0 });
    });
});

/**
 * Perfil recien creado: todo en cero. Un usuario que entra por primera vez
 * atraviesa exactamente este estado, asi que ninguna de estas funciones puede
 * devolver NaN o Infinity — cualquiera de los dos llega hasta la pantalla y se
 * muestra como cifra.
 */
describe('perfil vacio (primer uso)', () => {
    const esNumeroReal = (v: number) => Number.isFinite(v);

    it('calculateCreditHealth no rompe con utilizacion 0/0', () => {
        // Sin tarjetas, el uso de credito se calcula sobre un limite de 0.
        const utilizacionSinLimite = 0 / 0; // NaN, que es lo que llega desde la UI
        expect(() => calculateCreditHealth(utilizacionSinLimite)).not.toThrow();
        expect(() => calculateCreditHealth(0)).not.toThrow();
        expect(calculateCreditHealth(0).status).toBe('Excellent');
    });

    it('calculateMinimumPayment con saldo 0 devuelve un numero real', () => {
        const pago = calculateMinimumPayment(0, 0, 0);
        const valor = typeof pago === 'number' ? pago : Number(Object.values(pago)[0]);
        expect(esNumeroReal(valor)).toBe(true);
    });

    it('calculateProjectedInterest con saldo 0 no genera NaN', () => {
        expect(calculateProjectedInterest(0, 0)).toBe(0);
        expect(esNumeroReal(calculateProjectedInterest(0, 0.02))).toBe(true);
    });

    it('calculateMonthlyCharges con todo en cero devuelve numeros reales', () => {
        const cargos = calculateMonthlyCharges(0, 0);
        for (const [campo, valor] of Object.entries(cargos)) {
            expect({ campo, esReal: esNumeroReal(valor as number) })
                .toEqual({ campo, esReal: true });
        }
    });

    it('calculateLoanPayoffDate sin pago mensual no devuelve una fecha inventada', () => {
        // Un pago de 0 nunca amortiza: debe rendirse con null en vez de
        // calcular una fecha infinita.
        expect(calculateLoanPayoffDate(1000, 10, 0)).toBeNull();
    });

    it('roundToCents mantiene el cero como cero', () => {
        expect(roundToCents(0)).toBe(0);
        expect(Object.is(roundToCents(0), -0)).toBe(false);
    });
});
