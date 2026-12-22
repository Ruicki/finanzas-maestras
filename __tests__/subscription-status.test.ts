import {
    getCurrentCycle,
    getCycleToCharge,
    getMostRecentDueDate,
    getNextDueDate,
    getSubscriptionStatus,
    hasFailedCharge,
    isCyclePaid,
} from '../lib/subscription-status';

const d = (year: number, month: number, day: number) => new Date(year, month - 1, day);
const internet = { dueDate: 22, createdAt: d(2026, 1, 1) };

describe('fechas de cobro', () => {
    it('usa el cobro de este mes o el del anterior segun el dia', () => {
        expect(getMostRecentDueDate(internet, d(2026, 2, 25))).toEqual(d(2026, 2, 22));
        expect(getMostRecentDueDate(internet, d(2026, 2, 5))).toEqual(d(2026, 1, 22));
    });

    it('recorta el dia 31 en febrero', () => {
        expect(getMostRecentDueDate({ dueDate: 31 }, d(2026, 2, 28))).toEqual(d(2026, 2, 28));
    });
});

describe('estado por ciclo', () => {
    it('pendiente el dia de cobro, vencido despues si no hay gracia', () => {
        expect(getSubscriptionStatus(internet, d(2026, 3, 22))).toBe('PENDING');
        expect(getSubscriptionStatus(internet, d(2026, 3, 23))).toBe('OVERDUE');
    });

    it('respeta la prorroga', () => {
        const sub = { ...internet, graceDays: 16 };
        expect(getSubscriptionStatus(sub, d(2026, 3, 5))).toBe('PENDING');
        expect(getSubscriptionStatus(sub, d(2026, 3, 11))).toBe('OVERDUE');
    });

    it('pagar en enero lo de diciembre no paga enero', () => {
        const sub = { ...internet, graceDays: 16, lastPaidAt: d(2027, 1, 5), lastPaidCycle: d(2026, 12, 22) };
        expect(isCyclePaid(sub, d(2027, 1, 22))).toBe(false);
        expect(getSubscriptionStatus(sub, d(2027, 1, 23))).toBe('PENDING');
    });

    it('pagar antes del cobro cubre ese cobro', () => {
        const before = { ...internet, lastPaidCycle: d(2026, 12, 22) };
        expect(getCurrentCycle(before, d(2027, 1, 20))).toEqual(d(2027, 1, 22));
        const paid = { ...internet, lastPaidAt: d(2027, 1, 20), lastPaidCycle: d(2027, 1, 22) };
        expect(getSubscriptionStatus(paid, d(2027, 1, 25))).toBe('PAID');
    });

    it('interpreta los pagos antiguos sin ciclo guardado', () => {
        expect(getSubscriptionStatus({ ...internet, lastPaidAt: d(2027, 1, 20) }, d(2027, 1, 23))).toBe('PAID');
        const late = { ...internet, lastPaidAt: d(2027, 1, 5) };
        expect(isCyclePaid(late, d(2027, 1, 22))).toBe(false);
    });

    it('una anual no vence en los meses que no tocan', () => {
        const annual = { dueDate: 10, recurrenceType: 'ANNUAL', createdAt: d(2026, 1, 3), lastPaidCycle: d(2027, 1, 10) };
        expect(getSubscriptionStatus(annual, d(2027, 3, 15))).toBe('PAID');
    });

    it('no exige cobros anteriores a la creacion', () => {
        const nueva = { dueDate: 22, createdAt: d(2027, 1, 3) };
        expect(getCurrentCycle(nueva, d(2027, 1, 5))).toEqual(d(2027, 1, 22));
        expect(getSubscriptionStatus(nueva, d(2027, 1, 5))).toBe('PENDING');
    });

    it('avisa de un cobro fallido hasta que se pague', () => {
        const failed = { ...internet, failedCycle: d(2027, 1, 22) };
        expect(hasFailedCharge(failed, d(2027, 1, 25))).toBe(true);
        expect(hasFailedCharge({ ...failed, lastPaidCycle: d(2027, 1, 22) }, d(2027, 1, 25))).toBe(false);
        expect(hasFailedCharge(failed, d(2027, 2, 23))).toBe(false);
    });
});

describe('cobro automatico', () => {
    const cobrada = { ...internet, lastPaidAt: d(2026, 2, 22), lastPaidCycle: d(2026, 2, 22) };

    it('cobra el dia del ciclo, y tarde si el cron no corrio', () => {
        expect(getCycleToCharge(cobrada, d(2026, 3, 21))).toBeNull();
        expect(getCycleToCharge(cobrada, d(2026, 3, 22))).toEqual(d(2026, 3, 22));
        expect(getCycleToCharge(cobrada, d(2026, 3, 23))).toEqual(d(2026, 3, 22));
        expect(getCycleToCharge(cobrada, d(2026, 4, 3))).toEqual(d(2026, 3, 22));
    });

    it('no cobra un ciclo ya pagado', () => {
        const pagada = { ...internet, lastPaidAt: d(2026, 3, 20), lastPaidCycle: d(2026, 3, 22) };
        expect(getCycleToCharge(pagada, d(2026, 3, 22))).toBeNull();
        expect(getCycleToCharge(pagada, d(2026, 3, 25))).toBeNull();
    });

    it('no cobra tarde un ciclo anterior a la creacion, ni del mismo mes', () => {
        expect(getCycleToCharge({ dueDate: 22, createdAt: d(2026, 3, 25) }, d(2026, 3, 26))).toBeNull();
        expect(getCycleToCharge({ dueDate: 22, createdAt: d(2026, 3, 20) }, d(2026, 3, 26))).toEqual(d(2026, 3, 22));
    });

    it('no vuelve a cobrar un pago que el usuario deshizo, pero si el siguiente', () => {
        const deshecha = { ...internet, lastPaidAt: null, lastPaidCycle: d(2026, 2, 22) };
        expect(getCycleToCharge(deshecha, d(2026, 3, 23))).toBeNull();
        expect(getCycleToCharge({ ...deshecha, dueDate: 25 }, d(2026, 3, 26))).toBeNull();
        expect(getCycleToCharge(deshecha, d(2026, 4, 22))).toEqual(d(2026, 4, 22));
        expect(getCycleToCharge(deshecha, d(2026, 4, 23))).toEqual(d(2026, 4, 22));
    });

    it('reintenta un cobro fallido', () => {
        const fallida = { ...cobrada, failedCycle: d(2026, 3, 22) };
        expect(getCycleToCharge(fallida, d(2026, 3, 30))).toEqual(d(2026, 3, 22));
    });

    it('una anual no se cobra en los meses que no tocan', () => {
        const anual = { dueDate: 10, recurrenceType: 'ANNUAL', createdAt: d(2026, 1, 3), lastPaidAt: d(2026, 1, 10), lastPaidCycle: d(2026, 1, 10) };
        expect(getCycleToCharge(anual, d(2026, 3, 10))).toBeNull();
        expect(getCycleToCharge(anual, d(2027, 1, 12))).toEqual(d(2027, 1, 10));
    });
});

describe('"hoy" es el de Panama', () => {
    afterEach(() => jest.useRealTimers());

    it('no marca vencido antes de tiempo cuando UTC ya es el dia siguiente', () => {
        // 23 ene 02:00 UTC = 22 ene 21:00 en Panama: el cobro del 22 aun no vence.
        jest.useFakeTimers().setSystemTime(new Date('2027-01-23T02:00:00Z'));
        expect(getSubscriptionStatus(internet)).toBe('PENDING');
    });
});

describe('mes de creación en Panamá', () => {
    it('una trimestral creada el 31 de enero a las 21:00 de Panamá cobra en abril, no en mayo', () => {
        // 21:00 del 31 de enero en Panamá son las 02:00 UTC del 1 de febrero.
        const trimestral = { dueDate: 15, recurrenceType: 'QUARTERLY', createdAt: '2026-02-01T02:00:00Z' };
        expect(getMostRecentDueDate(trimestral, d(2026, 4, 20))).toEqual(d(2026, 4, 15));
        expect(getMostRecentDueDate(trimestral, d(2026, 5, 20))).toEqual(d(2026, 4, 15));
    });
});

describe('búsqueda de cobros con datos corruptos', () => {
    // Antes eran bucles sin fin: con createdAt inválido el índice del mes era
    // NaN y nunca había "cobro", así que esta prueba se colgaba.
    it('createdAt inválido en una suscripción anual no congela', () => {
        const sub = { dueDate: 5, recurrenceType: 'ANNUAL', createdAt: 'no-es-fecha' };
        const hoy = new Date(2026, 5, 10);
        expect(getNextDueDate(sub, hoy)).toBeInstanceOf(Date);
        expect(getMostRecentDueDate(sub, hoy)).toBeInstanceOf(Date);
    });

    it('fecha de referencia inválida tampoco congela', () => {
        const sub = { dueDate: 5, recurrenceType: 'MONTHLY' };
        expect(getNextDueDate(sub, new Date('basura'))).toBeInstanceOf(Date);
        expect(getMostRecentDueDate(sub, new Date('basura'))).toBeInstanceOf(Date);
    });

    it('con datos válidos el resultado no cambia (anual creada en marzo)', () => {
        const sub = { dueDate: 5, recurrenceType: 'ANNUAL', createdAt: new Date(Date.UTC(2025, 2, 1, 12)) };
        const hoy = new Date(2026, 5, 10);
        expect(getNextDueDate(sub, hoy)).toEqual(new Date(2027, 2, 5));
        expect(getMostRecentDueDate(sub, hoy)).toEqual(new Date(2026, 2, 5));
    });
});
