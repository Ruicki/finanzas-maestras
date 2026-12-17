import { Decimal, DecimalValue, toMoney } from './decimal';
import { clampDayToMonth, addMonthsClamped, businessToday } from './dates';

/**
 * Un día del calendario de Panamá, anclado al mediodía UTC como
 * `parseDateOnly`. Con `new Date(año, mes, día)` (medianoche local) el
 * servidor, que corre en UTC, fabricaba el 20 a las 00:00 UTC, y
 * `formatEnTimezonaDeNegocio` lo mostraba como el 19: el aviso "Corte en N
 * días (fecha)" salía un día atrás en el HTML del servidor y no coincidía con
 * el del navegador.
 */
function diaAncla(year: number, month: number, day: number): Date {
    return new Date(Date.UTC(year, month, day, 12));
}

export interface FinancialCreditCard {
    limit: number;
    balance: number;
    cutoffDay: number;
    paymentDay: number;
    interestRate?: number | null;   // Tasa mensual nominal %
    insuranceRate?: number | null;  // Desgravamen mensual %
}

export function roundToCents(val: number): number {
    return toMoney(val);
}

/**
 * Calculates the best day to buy with a credit card to maximize time before payment.
 * Strategy: The best day is the day IMMEDIATELY after the cutoff day.
 */
export function getBestPurchaseDay(cutoffDay: number): { date: Date; daysRemaining: number } {
    const today = businessToday();
    const currentDay = today.getUTCDate();
    const currentMonth = today.getUTCMonth();
    const currentYear = today.getUTCFullYear();

    let bestDayDate: Date;

    if (currentDay > cutoffDay) {
        const targetMonth = currentMonth + 1;
        const targetYear = currentYear + Math.floor(targetMonth / 12);
        const effectiveCutoff = clampDayToMonth(cutoffDay, targetYear, targetMonth % 12);
        bestDayDate = diaAncla(targetYear, targetMonth % 12, effectiveCutoff + 1);
    } else {
        const effectiveCutoff = clampDayToMonth(cutoffDay, currentYear, currentMonth);
        bestDayDate = diaAncla(currentYear, currentMonth, effectiveCutoff + 1);
    }

    const diffTime = bestDayDate.getTime() - today.getTime();
    const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    return { date: bestDayDate, daysRemaining };
}

export function calculateCreditHealth(utilization: number): { status: 'Excellent' | 'Good' | 'Fair' | 'Critical'; color: string } {
    if (utilization <= 10) return { status: 'Excellent', color: 'text-emerald-400' };
    if (utilization <= 30) return { status: 'Good', color: 'text-green-400' };
    if (utilization <= 75) return { status: 'Fair', color: 'text-yellow-400' };
    return { status: 'Critical', color: 'text-red-500' };
}

function projectedInterestDecimal(balance: DecimalValue, monthlyRate: number): DecimalValue {
    if (!monthlyRate || balance.lessThanOrEqualTo(0)) return new Decimal(0);
    return balance.times(monthlyRate).dividedBy(100);
}

export function calculateMinimumPayment(
    balance: number,
    monthlyRate: number,
    insuranceRate: number = 0.25,
    percentage: number = 3.0,
    itbmsRate: number = 0.07,
    minFloor: number = 0,
): number {
    if (balance <= 0) return 0;
    const balanceD = new Decimal(balance);
    const interest = projectedInterestDecimal(balanceD, monthlyRate);
    const insurance = balanceD.times(insuranceRate).dividedBy(100);
    const capital = balanceD.times(percentage).dividedBy(100);
    const itbms = interest.times(itbmsRate);
    let total = interest.plus(insurance).plus(capital).plus(itbms);
    if (minFloor > 0 && total.lessThan(minFloor)) total = new Decimal(minFloor);
    return toMoney(total);
}

export function calculateProjectedInterest(balance: number, monthlyRate: number): number {
    return toMoney(projectedInterestDecimal(new Decimal(balance), monthlyRate));
}

export function calculateMonthlyCharges(balance: number, monthlyRate: number, insuranceRate: number = 0.25): {
    interest: number;
    insurance: number;
    total: number;
} {
    if (balance <= 0) return { interest: 0, insurance: 0, total: 0 };
    const balanceD = new Decimal(balance);
    const interest = projectedInterestDecimal(balanceD, monthlyRate);
    const insurance = balanceD.times(insuranceRate).dividedBy(100);
    return {
        interest: toMoney(interest),
        insurance: toMoney(insurance),
        total: toMoney(interest.plus(insurance)),
    };
}

export function getDaysToCutoff(cutoffDay: number): { days: number; date: Date; status: 'normal' | 'warning' | 'urgent' | 'passed' } {
    const today = businessToday();
    const currentDay = today.getUTCDate();
    const currentMonth = today.getUTCMonth();
    const currentYear = today.getUTCFullYear();

    let nextCutoffDate: Date;
    let days: number;

    const effectiveCutoffThisMonth = clampDayToMonth(cutoffDay, currentYear, currentMonth);
    if (currentDay <= effectiveCutoffThisMonth) {
        nextCutoffDate = diaAncla(currentYear, currentMonth, effectiveCutoffThisMonth);
        days = effectiveCutoffThisMonth - currentDay;
    } else {
        const targetMonth = currentMonth + 1;
        const targetYear = currentYear + Math.floor(targetMonth / 12);
        const effectiveCutoffNextMonth = clampDayToMonth(cutoffDay, targetYear, targetMonth % 12);
        nextCutoffDate = diaAncla(targetYear, targetMonth % 12, effectiveCutoffNextMonth);
        days = Math.ceil((nextCutoffDate.getTime() - diaAncla(currentYear, currentMonth, currentDay).getTime()) / 86400000);
    }

    let status: 'normal' | 'warning' | 'urgent' | 'passed';
    if (days > 7) status = 'normal';
    else if (days > 3) status = 'warning';
    else if (days >= 0) status = 'urgent';
    else status = 'passed';

    return { days, date: nextCutoffDate, status };
}

export function getDaysToPayment(paymentDay: number): { days: number; date: Date } {
    const today = businessToday();
    const currentDay = today.getUTCDate();
    const currentMonth = today.getUTCMonth();
    const currentYear = today.getUTCFullYear();

    let nextPaymentDate: Date;

    const effectivePaymentDayThisMonth = clampDayToMonth(paymentDay, currentYear, currentMonth);
    if (currentDay <= effectivePaymentDayThisMonth) {
        nextPaymentDate = diaAncla(currentYear, currentMonth, effectivePaymentDayThisMonth);
    } else {
        const targetMonth = currentMonth + 1;
        const targetYear = currentYear + Math.floor(targetMonth / 12);
        const effectivePaymentDayNextMonth = clampDayToMonth(paymentDay, targetYear, targetMonth % 12);
        nextPaymentDate = diaAncla(targetYear, targetMonth % 12, effectivePaymentDayNextMonth);
    }

    const diffTime = nextPaymentDate.getTime() - today.getTime();
    const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    return { days, date: nextPaymentDate };
}


// --- LOAN LOGIC ---

/**
 * Calculates the breakdown of the next monthly payment (Principal vs Interest).
 */
export function calculateNextPaymentSplit(balance: number, annualRate: number, monthlyPayment: number) {
    if (balance <= 0) return { principal: 0, interest: 0 };

    // Monthly Interest Rate = Annual / 12 / 100
    const monthlyRate = new Decimal(annualRate).dividedBy(100).dividedBy(12);
    const interestPayment = new Decimal(balance).times(monthlyRate);
    const monthlyPaymentD = new Decimal(monthlyPayment);

    // Principal is whatever is left of the payment
    const principalPayment = Decimal.max(monthlyPaymentD.minus(interestPayment), 0);

    // If interest is higher than payment, debt grows (bad!)
    // If payment > balance + interest, we cap it.

    return {
        interest: toMoney(interestPayment),
        principal: toMoney(principalPayment),
        isNegativeAmortization: interestPayment.greaterThan(monthlyPaymentD)
    };
}

/**
 * Estimates the "Freedom Date" (when balance hits 0) assuming constant payments.
 */
export function calculateLoanPayoffDate(balance: number, annualRate: number, monthlyPayment: number): Date | null {
    if (balance <= 0) return new Date();
    if (monthlyPayment <= 0) return null; // Never

    const monthlyRate = new Decimal(annualRate).dividedBy(100).dividedBy(12);
    const balanceD = new Decimal(balance);
    const monthlyPaymentD = new Decimal(monthlyPayment);

    if (monthlyRate.isZero()) {
        // Simple division
        const months = Math.ceil(balanceD.dividedBy(monthlyPaymentD).toNumber());
        return addMonthsClamped(new Date(), months);
    }

    // Amortization Formula: n = -log(1 - (r*PV) / PMT) / log(1 + r)
    // If (r*PV) / PMT >= 1, it never pays off (Infinite)

    const numeratorInner = new Decimal(1).minus(monthlyRate.times(balanceD).dividedBy(monthlyPaymentD));
    if (numeratorInner.lessThanOrEqualTo(0)) return null; // Forever debt

    const nMonths = numeratorInner.ln().negated().dividedBy(new Decimal(1).plus(monthlyRate).ln());

    return addMonthsClamped(new Date(), Math.ceil(nMonths.toNumber()));
}

/**
 * Amortización mes a mes, como la cobra el banco: el interés del mes se
 * redondea al centavo sobre el saldo y luego se aplica la cuota (la última,
 * solo lo que falte). `null` si nunca se termina de pagar: la cuota no cubre
 * el interés, o pasaría de `maxMeses` (100 años).
 */
export function simularAmortizacion(
    balance: number,
    annualRate: number,
    monthlyPayment: number,
    maxMeses = 1200,
): { meses: number; interesTotal: number } | null {
    if (!(balance > 0)) return { meses: 0, interesTotal: 0 };
    if (!(monthlyPayment > 0) || !Number.isFinite(annualRate)) return null;
    const tasaMensual = new Decimal(annualRate).dividedBy(100).dividedBy(12);
    const cuota = new Decimal(monthlyPayment);
    let saldo = new Decimal(balance);
    let interesTotal = new Decimal(0);
    let meses = 0;
    while (saldo.greaterThan(0)) {
        if (meses >= maxMeses) return null;
        const interes = new Decimal(toMoney(saldo.times(tasaMensual)));
        if (interes.greaterThanOrEqualTo(cuota)) return null;
        interesTotal = interesTotal.plus(interes);
        saldo = Decimal.max(0, saldo.plus(interes).minus(cuota));
        meses++;
    }
    return { meses, interesTotal: toMoney(interesTotal) };
}

/**
 * Cuánto interés y cuántos meses ahorras pagando `extraPayment` más cada mes.
 *
 * Antes lo estimaba con meses de 30 días entre dos fechas y contando cuotas
 * completas hasta el final, y se desviaba mucho: con $15,000 al 9 % y $350/mes,
 * +$50 decía "ahorras $190" cuando el ahorro real es $484.54. Ahora compara dos
 * amortizaciones mes a mes.
 */
export function calculatePayoffImpact(balance: number, annualRate: number, monthlyPayment: number, extraPayment: number) {
    const regular = simularAmortizacion(balance, annualRate, monthlyPayment);
    const conExtra = simularAmortizacion(balance, annualRate, monthlyPayment + extraPayment);

    if (!regular || !conExtra) return null;

    return {
        newDate: addMonthsClamped(new Date(), conExtra.meses),
        monthsSaved: regular.meses - conExtra.meses,
        interestSaved: toMoney(Decimal.max(0, new Decimal(regular.interesTotal).minus(conExtra.interesTotal))),
    };
}

// --- SALARY LOGIC (STRATEGY PATTERN INJECTED) ---

import { ITaxStrategy } from './strategies/tax/tax.strategy';
import { SalaryCalculationResult } from '../types/finance';

export function calculateSalary(
    grossVal: number,
    bonus: number,
    frequency: 'monthly' | 'biweekly',
    absentDays: number,
    taxStrategy: ITaxStrategy
): SalaryCalculationResult & { grossVal: number, bonus: number } {

    const grossValD = new Decimal(grossVal);
    const daysInPeriod = frequency === 'biweekly' ? 15 : 30;
    const dailyRate = grossValD.dividedBy(daysInPeriod);

    const absenceDeduction = dailyRate.times(absentDays);
    const grossAfterAbsenceD = Decimal.max(0, grossValD.minus(absenceDeduction));

    // La estrategia recibe el bruto DEL PERÍODO y la frecuencia: ella misma
    // anualiza (×2 en quincenal) y reparte el ISR por pago. Antes se le pasaba
    // el bruto ya mensualizado (×2), así que en quincenal el Seguro Social y
    // el Educativo salían del mes entero y el ISR se anualizaba al doble.
    const taxBreakdown = taxStrategy.calculateTaxes(grossAfterAbsenceD.toNumber(), frequency);

    // Final calculations
    const totalDeductions = taxBreakdown.totalTaxes;
    const netVal = grossAfterAbsenceD.plus(bonus).minus(totalDeductions);

    return {
        ...taxBreakdown,
        netVal: toMoney(netVal),
        grossAfterAbsence: toMoney(grossAfterAbsenceD),
        grossVal,
        bonus
    };
}
