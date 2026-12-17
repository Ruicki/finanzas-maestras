import { formatMoney } from '@/lib/utils';
import { toMoney } from '@/lib/decimal';

describe('formatMoney', () => {
    it('formatea montos normales con separador de miles y 2 decimales', () => {
        expect(formatMoney(2635.05)).toBe('$2,635.05');
        expect(formatMoney(-6100.15)).toBe('-$6,100.15');
        expect(formatMoney(0)).toBe('$0.00');
        expect(formatMoney(1234567.8)).toBe('$1,234,567.80');
    });

    it('no muestra "-$0.00" por restos de coma flotante ni por -0', () => {
        expect(formatMoney(-0)).toBe('$0.00');
        expect(formatMoney(-0.001)).toBe('$0.00');
        expect(formatMoney(0.1 + 0.2 - 0.30000000000000004 - 1e-12)).toBe('$0.00');
        expect(formatMoney(100 - 99.99 - 0.01)).toBe('$0.00');
    });

    it('sigue mostrando negativos reales de un centavo o más', () => {
        expect(formatMoney(-0.01)).toBe('-$0.01');
        expect(formatMoney(-0.006)).toBe('-$0.01');
    });

    it('redondea igual que antes (lo hace Intl)', () => {
        expect(formatMoney(1.005)).toBe('$1.01');
        expect(formatMoney(2.675)).toBe('$2.68');
    });

    it('muestra "—" en vez de "$NaN" para valores no numéricos', () => {
        expect(formatMoney(NaN)).toBe('—');
        expect(formatMoney(Infinity)).toBe('—');
        expect(formatMoney(-Infinity)).toBe('—');
    });
});

describe('toMoney', () => {
    it('suma sin error de coma flotante', () => {
        expect(toMoney(0.1 + 0.2)).toBe(0.3);
    });

    it('redondea a centavos', () => {
        expect(toMoney('2.675')).toBe(2.68);
        expect(toMoney('1.005')).toBe(1.01);
        expect(toMoney(10 / 3)).toBe(3.33);
    });
});

import { formatMontoConSimbolo } from '@/lib/utils';

describe('formatMontoConSimbolo', () => {
    it('pone separador de miles y el símbolo de la cuenta', () => {
        expect(formatMontoConSimbolo(12345.6, '$')).toBe('$ 12,345.60');
        expect(formatMontoConSimbolo(980, '€')).toBe('€ 980.00');
    });

    it('usa $ si la cuenta no tiene símbolo', () => {
        expect(formatMontoConSimbolo(5, null)).toBe('$ 5.00');
    });

    it('no muestra -0.00 ni NaN', () => {
        expect(formatMontoConSimbolo(-0.001, '$')).toBe('$ 0.00');
        expect(formatMontoConSimbolo(NaN, '$')).toBe('—');
    });
});
