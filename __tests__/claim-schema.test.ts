import { claimSchema, validate } from '@/lib/validators/schemas';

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
