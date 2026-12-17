import { isrDelPeriodo } from '@/lib/isr';

describe('isrDelPeriodo', () => {
    it('en mensual el pago retiene el ISR del mes completo', () => {
        expect(isrDelPeriodo(187.5, 'monthly')).toBe(187.5);
    });

    it('en quincenal cada pago retiene la mitad, y las dos quincenas suman el mes', () => {
        const mensual = 187.5;
        const porQuincena = isrDelPeriodo(mensual, 'biweekly');
        expect(porQuincena).toBe(93.75);
        expect(porQuincena * 2).toBe(mensual);
    });

    it('sin ISR (bajo el mínimo exento) no retiene nada en ninguna frecuencia', () => {
        expect(isrDelPeriodo(0, 'monthly')).toBe(0);
        expect(isrDelPeriodo(0, 'biweekly')).toBe(0);
    });
});
