import { Decimal } from '@prisma/client/runtime/library';
import { serializeCategory } from '@/app/actions/budget/serializers';

const base = { id: 1, name: 'Comida', icon: 'ShoppingBag', color: 'text-orange-500', type: 'VARIABLE', isRollover: true };

describe('serializeCategory', () => {
    it('convierte los dos Decimal a número (antes rolloverBalance quedaba como Decimal)', () => {
        const r = serializeCategory({ ...base, monthlyLimit: new Decimal('500.00'), rolloverBalance: new Decimal('42.35') });
        expect(r.monthlyLimit).toBe(500);
        expect(r.rolloverBalance).toBe(42.35);
        expect(typeof r.rolloverBalance).toBe('number');
    });

    it('sin límite sigue siendo null y el arrastre en cero es 0', () => {
        const r = serializeCategory({ ...base, monthlyLimit: null, rolloverBalance: new Decimal(0) });
        expect(r.monthlyLimit).toBeNull();
        expect(r.rolloverBalance).toBe(0);
    });

    it('el resultado no contiene ninguna instancia de clase (se puede enviar al cliente)', () => {
        const r = serializeCategory({ ...base, monthlyLimit: new Decimal('10'), rolloverBalance: new Decimal('-5.5') });
        for (const v of Object.values(r)) {
            if (v !== null && typeof v === 'object') throw new Error('quedó un objeto: ' + String(v));
        }
        expect(r.rolloverBalance).toBe(-5.5);
    });
});
