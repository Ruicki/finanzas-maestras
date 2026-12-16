import { salarySchema, validate } from '@/lib/validators/schemas';

const base = { grossVal: 1000, bonus: 0, frequency: 'monthly' as const, absentDays: 0, paymentDate: '2026-12-15' };

describe('salarySchema', () => {
    it('acepta un salario normal, mensual y quincenal', () => {
        expect(validate(salarySchema, base).success).toBe(true);
        expect(validate(salarySchema, { ...base, frequency: 'biweekly', absentDays: 15 }).success).toBe(true);
    });

    it('rechaza montos negativos o que no son números', () => {
        expect(validate(salarySchema, { ...base, grossVal: -1 }).success).toBe(false);
        expect(validate(salarySchema, { ...base, bonus: -50 }).success).toBe(false);
        expect(validate(salarySchema, { ...base, grossVal: NaN }).success).toBe(false);
        expect(validate(salarySchema, { ...base, grossVal: Infinity }).success).toBe(false);
    });

    it('rechaza días faltados negativos, con decimales o más que los del período', () => {
        expect(validate(salarySchema, { ...base, absentDays: -2 }).success).toBe(false);
        expect(validate(salarySchema, { ...base, absentDays: 1.5 }).success).toBe(false);
        expect(validate(salarySchema, { ...base, absentDays: 31 }).success).toBe(false);
        expect(validate(salarySchema, { ...base, frequency: 'biweekly', absentDays: 16 }).success).toBe(false);
    });

    it('rechaza una fecha que no es AAAA-MM-DD', () => {
        expect(validate(salarySchema, { ...base, paymentDate: '15/12/2026' }).success).toBe(false);
        expect(validate(salarySchema, { ...base, paymentDate: '' }).success).toBe(false);
        // Cumplen el formato pero no son fechas que sirvan
        expect(validate(salarySchema, { ...base, paymentDate: '0202-12-15' }).success).toBe(false);
        expect(validate(salarySchema, { ...base, paymentDate: '2026-13-01' }).success).toBe(false);
        expect(validate(salarySchema, { ...base, paymentDate: '2026-02-31' }).success).toBe(false);
        expect(validate(salarySchema, { ...base, paymentDate: '2028-02-29' }).success).toBe(true); // bisiesto
    });

    it('el mensaje explica qué corregir', () => {
        const r = validate(salarySchema, { ...base, absentDays: -1 });
        expect(r.success).toBe(false);
        if (!r.success) expect(r.error).toContain('negativos');
    });
});
