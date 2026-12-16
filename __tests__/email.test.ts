import { normalizarCorreo } from '@/lib/email';

describe('normalizarCorreo', () => {
    it('pasa a minúsculas y quita espacios alrededor', () => {
        expect(normalizarCorreo('  Ana@Correo.COM ')).toBe('ana@correo.com');
    });

    it('dos formas del mismo correo quedan iguales (misma clave de límite de intentos)', () => {
        expect(normalizarCorreo('ANA@correo.com')).toBe(normalizarCorreo('ana@CORREO.com'));
    });

    it('no toca un correo ya normalizado', () => {
        expect(normalizarCorreo('demo@finanzas.local')).toBe('demo@finanzas.local');
    });
});
