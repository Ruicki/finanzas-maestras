import { authSchema, claimSchema, quickExpenseSchema, validate } from '@/lib/validators/schemas';

describe('claimSchema (canjear código de acceso)', () => {
    it('acepta un correo válido y una contraseña que cumple la política', () => {
        expect(validate(claimSchema, { email: 'ana@correo.com', password: 'Segura123' }).success).toBe(true);
    });

    it('rechaza contraseñas débiles, como el registro', () => {
        for (const password of ['a', 'segura123', 'SEGURA123', 'SeguraSin', 'Seg1']) {
            expect(validate(claimSchema, { email: 'ana@correo.com', password }).success).toBe(false);
        }
    });

    it('rechaza un correo mal escrito', () => {
        const r = validate(claimSchema, { email: 'ana@', password: 'Segura123' });
        expect(r.success).toBe(false);
        if (!r.success) expect(r.error).toContain('Correo');
    });
});

describe('topes de authSchema', () => {

    it('contraseña de más de 72 bytes: bcrypt ignoraría el resto', () => {
        const larga = 'Aa1' + 'x'.repeat(70); // 73
        const r = validate(authSchema.shape.password, larga);
        expect(r.success).toBe(false);
        if (!r.success) expect(r.error).toContain('72');
        expect(validate(authSchema.shape.password, 'Aa1' + 'x'.repeat(69)).success).toBe(true); // 72
    });

    it('los acentos cuentan como 2 bytes', () => {
        expect(validate(authSchema.shape.password, 'Aa1' + 'ñ'.repeat(35)).success).toBe(false); // 3 + 70 = 73 bytes
    });

    it('nombre de más de 100 caracteres, con mensaje en español', () => {
        const r = validate(authSchema.shape.name, 'x'.repeat(101));
        expect(r.success).toBe(false);
        if (!r.success) expect(r.error).toBe('El nombre admite como máximo 100 caracteres');
    });
});

describe('mensajes de zod en español', () => {
    it('un monto enviado como texto a la API móvil da un mensaje en español', () => {
        const r = validate(quickExpenseSchema, { amount: 'cien' });
        expect(r.success).toBe(false);
        if (!r.success) {
            expect(r.error).not.toMatch(/expected|received|Invalid/);
            expect(r.error).toMatch(/número/);
        }
    });

    it('un monto por encima del tope de la base', () => {
        const r = validate(quickExpenseSchema, { amount: 500_000_000 });
        expect(r.success).toBe(false);
        if (!r.success) expect(r.error).toContain('demasiado alto');
    });
});
