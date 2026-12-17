import { recortarTexto, MAX_DETALLE } from '@/lib/auditoria';

jest.mock('@/lib/prisma', () => ({ prisma: {} }));
jest.mock('@/lib/auth-utils', () => ({ getSession: jest.fn() }));

describe('recortarTexto', () => {
    it('deja igual un texto corto y conserva undefined', () => {
        expect(recortarTexto('CREATE_PROFILE', 64)).toBe('CREATE_PROFILE');
        expect(recortarTexto(undefined, 64)).toBeUndefined();
    });

    it('recorta un texto largo al máximo, con puntos suspensivos', () => {
        const largo = 'x'.repeat(5000);
        const r = recortarTexto(largo, MAX_DETALLE)!;
        expect(r).toHaveLength(MAX_DETALLE);
        expect(r.endsWith('…')).toBe(true);
    });
});
