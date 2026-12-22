/**
 * Estado de pago de una suscripcion/gasto recurrente por CICLO de cobro.
 *
 * Un ciclo es una fecha de cobro concreta (segun dueDate y recurrenceType).
 * Un pago cubre un ciclo (`lastPaidCycle`), no "el mes en que se hizo": pagar
 * en enero lo de diciembre no paga enero, y pagar dos dias antes del cobro si
 * paga ese cobro. `graceDays` es la prorroga antes de considerarlo vencido.
 */
import { clampDayToMonth, businessMonthKey, businessToday, formatDateOnly, parseDateOnly } from './dates';

export type SubscriptionStatus = 'PAID' | 'PENDING' | 'OVERDUE';

/** Dias antes del cobro desde los que ya se puede pagar el ciclo siguiente. */
export const EARLY_PAYMENT_DAYS = 10;

type DateLike = Date | string | null | undefined;

export interface SubscriptionLike {
    dueDate?: number | null;
    graceDays?: number | null;
    recurrenceType?: string | null;
    createdAt?: DateLike;
    lastPaidAt?: DateLike;
    lastPaidCycle?: DateLike;
    failedCycle?: DateLike;
}

const INTERVALS: Record<string, number> = { MONTHLY: 1, QUARTERLY: 3, SEMIANNUAL: 6, ANNUAL: 12 };
const DAY_MS = 86_400_000;

function atMidnight(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function monthIndex(date: Date): number {
    return date.getFullYear() * 12 + date.getMonth();
}

/**
 * Mes de creación en el calendario de Panamá. `createdAt` es un instante real
 * (no una fecha anclada al mediodía), así que con `getMonth()` una suscripción
 * creada el 31 de enero a las 21:00 de Panamá figuraba como de febrero en el
 * cron (que corre en UTC): una trimestral cobraba en may/ago/nov en vez de
 * abr/jul/oct.
 */
function monthIndexDeNegocio(fecha: DateLike): number {
    const [year, month] = businessMonthKey(fecha).split('-').map(Number);
    return year * 12 + (month - 1);
}

function daysBetween(from: Date, to: Date): number {
    return Math.round((atMidnight(to).getTime() - atMidnight(from).getTime()) / DAY_MS);
}

function occurrenceInMonth(sub: SubscriptionLike, index: number): Date {
    const year = Math.floor(index / 12);
    const month = index - year * 12;
    return new Date(year, month, clampDayToMonth(sub.dueDate || 1, year, month));
}

/** Los meses con cobro se cuentan desde el mes de creacion de la suscripcion. */
function hasCharge(sub: SubscriptionLike, index: number): boolean {
    const interval = INTERVALS[sub.recurrenceType || 'MONTHLY'] ?? 1;
    if (interval === 1 || !sub.createdAt) return true;
    return (((index - monthIndexDeNegocio(sub.createdAt)) % interval) + interval) % interval === 0;
}

/** Ultimo cobro que cae en `date` o antes. */
/**
 * Tope de la búsqueda. El intervalo más largo es 12 meses, así que con datos
 * válidos siempre hay un cobro antes. Sin tope, una fecha inválida (índice
 * NaN) hacía que `hasCharge` nunca diera true y el bucle no terminara: la
 * pestaña se congelaba.
 */
const MESES_DE_BUSQUEDA = 24;

export function getMostRecentDueDate(sub: SubscriptionLike, date: Date = businessToday()): Date {
    const inicio = monthIndex(date);
    for (let paso = 0; paso <= MESES_DE_BUSQUEDA; paso++) {
        const index = inicio - paso;
        if (!hasCharge(sub, index)) continue;
        const due = occurrenceInMonth(sub, index);
        if (due <= atMidnight(date)) return due;
    }
    return occurrenceInMonth(sub, inicio);
}

/** Primer cobro posterior a `date`. */
export function getNextDueDate(sub: SubscriptionLike, date: Date = businessToday()): Date {
    const inicio = monthIndex(date);
    for (let paso = 0; paso <= MESES_DE_BUSQUEDA; paso++) {
        const index = inicio + paso;
        if (!hasCharge(sub, index)) continue;
        const due = occurrenceInMonth(sub, index);
        if (due > atMidnight(date)) return due;
    }
    return occurrenceInMonth(sub, inicio);
}

/** Ultimo ciclo cubierto por un pago, o null si no hay ninguno. */
export function getPaidCycle(sub: SubscriptionLike): Date | null {
    if (sub.lastPaidCycle) return new Date(sub.lastPaidCycle);
    if (!sub.lastPaidAt) return null;
    // Pagos anteriores a `lastPaidCycle`: poco despues de un cobro lo cubren a
    // el; mas tarde se entienden como adelanto del siguiente.
    const paid = new Date(sub.lastPaidAt);
    const previous = getMostRecentDueDate(sub, paid);
    const window = Math.max(sub.graceDays || 0, 15);
    return daysBetween(previous, paid) <= window ? previous : getNextDueDate(sub, paid);
}

/** Se compara por mes para que cambiar el dia de cobro no vuelva a cobrar. */
export function isCyclePaid(sub: SubscriptionLike, cycle: Date): boolean {
    const paid = getPaidCycle(sub);
    return paid !== null && monthIndex(paid) >= monthIndex(cycle);
}

/** El ciclo que toca mirar (y pagar) hoy. */
export function getCurrentCycle(sub: SubscriptionLike, today: Date = businessToday()): Date {
    const previous = getMostRecentDueDate(sub, today);
    const next = getNextDueDate(sub, today);
    // Los cobros de meses anteriores a la creacion no se deben.
    const owed = !sub.createdAt || monthIndex(previous) >= monthIndexDeNegocio(sub.createdAt);
    if (!owed) return next;
    const nextIsClose = daysBetween(today, next) <= EARLY_PAYMENT_DAYS;
    return nextIsClose && isCyclePaid(sub, previous) ? next : previous;
}

export function getSubscriptionStatus(sub: SubscriptionLike, today: Date = businessToday()): SubscriptionStatus {
    const cycle = getCurrentCycle(sub, today);
    if (isCyclePaid(sub, cycle)) return 'PAID';
    return daysBetween(cycle, today) > (sub.graceDays || 0) ? 'OVERDUE' : 'PENDING';
}

/**
 * True si el usuario deshizo a mano el pago de `cycle`. `markSubscriptionUnpaid`
 * es lo unico que deja `lastPaidAt` vacio con `lastPaidCycle` en el ciclo previo.
 */
function isCycleUndone(sub: SubscriptionLike, cycle: Date): boolean {
    if (sub.lastPaidAt || !sub.lastPaidCycle) return false;
    const dayBefore = new Date(cycle.getFullYear(), cycle.getMonth(), cycle.getDate() - 1);
    const previous = getMostRecentDueDate(sub, dayBefore);
    return monthIndex(new Date(sub.lastPaidCycle)) === monthIndex(previous);
}

/**
 * El ciclo que el cobro automatico debe cobrar hoy, o null si no toca.
 *
 * Si el cron no corrio el dia exacto, el ciclo se cobra tarde. Dos excepciones:
 * un ciclo anterior a la creacion no se debe, y uno cuyo pago deshizo el usuario
 * no se vuelve a cobrar solo (al dia siguiente le quitaria el dinero devuelto).
 */
export function getCycleToCharge(sub: SubscriptionLike, today: Date = businessToday()): Date | null {
    const cycle = getMostRecentDueDate(sub, today);
    // Sin ningun cobro anterior, la busqueda puede devolver una fecha futura.
    if (cycle > atMidnight(today) || isCyclePaid(sub, cycle)) return null;
    if (daysBetween(cycle, today) === 0 || hasFailedCharge(sub, today)) return cycle;

    const createdOn = sub.createdAt ? atMidnight(parseDateOnly(formatDateOnly(sub.createdAt))) : null;
    if (createdOn && cycle < createdOn) return null;
    return isCycleUndone(sub, cycle) ? null : cycle;
}

/** True si el cobro automatico del ciclo actual fallo y sigue sin pagarse. */
export function hasFailedCharge(sub: SubscriptionLike, today: Date = businessToday()): boolean {
    if (!sub.failedCycle) return false;
    const due = getMostRecentDueDate(sub, today);
    return monthIndex(new Date(sub.failedCycle)) === monthIndex(due) && !isCyclePaid(sub, due);
}
