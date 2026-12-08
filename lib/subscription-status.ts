/**
 * Estado de pago de una suscripcion/gasto recurrente, considerando la fecha de
 * cobro (dueDate) y una prorroga opcional (graceDays) antes de considerarse
 * vencido. Ej: factura de datos emitida el dia 22 con 16 dias de gracia -> se
 * puede pagar hasta el 7-8 del mes siguiente sin considerarse atrasada.
 *
 * Suscripciones sin graceDays (ej. Netflix, debito directo) se comportan como
 * antes: pendiente hasta el dia de cobro, vencido inmediatamente despues.
 */
import { clampDayToMonth, businessToday } from './dates';

export type SubscriptionStatus = 'PAID' | 'PENDING' | 'OVERDUE';

function atMidnight(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Calcula la ocurrencia del dia de cobro (dueDay) mas reciente que ya paso
 * (o es hoy), recortando al ultimo dia del mes si dueDay no existe en el mes
 * (ej. 31 en febrero -> 28/29).
 */
export function getMostRecentDueDate(dueDay: number, today: Date = businessToday()): Date {
    const effectiveDayThisMonth = clampDayToMonth(dueDay, today.getFullYear(), today.getMonth());

    if (today.getDate() >= effectiveDayThisMonth) {
        return new Date(today.getFullYear(), today.getMonth(), effectiveDayThisMonth);
    }

    const prevMonthAnchor = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const effectiveDayPrevMonth = clampDayToMonth(dueDay, prevMonthAnchor.getFullYear(), prevMonthAnchor.getMonth());
    return new Date(prevMonthAnchor.getFullYear(), prevMonthAnchor.getMonth(), effectiveDayPrevMonth);
}

export function getSubscriptionStatus(
    dueDay: number,
    graceDays: number | null | undefined,
    lastPaidAt: Date | string | null | undefined,
    // "Hoy" en la timezone de negocio (Panamá), nunca en la del dispositivo
    // que mira la pantalla — mismo criterio que GAS-07 (Fase 26): cerca de
    // la medianoche, un `new Date()` sin timezone puede marcar Pagado/
    // Pendiente/Vencido un día antes o después de lo real.
    today: Date = businessToday(),
): SubscriptionStatus {
    const lastDue = getMostRecentDueDate(dueDay, today);

    if (lastPaidAt) {
        const paidDate = new Date(lastPaidAt);
        if (paidDate.getTime() >= lastDue.getTime()) return 'PAID';
    }

    const deadline = new Date(lastDue);
    deadline.setDate(deadline.getDate() + (graceDays || 0));

    return atMidnight(today).getTime() > deadline.getTime() ? 'OVERDUE' : 'PENDING';
}
