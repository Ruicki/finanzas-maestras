process.env.JWT_SECRET = 'a'.repeat(32);

// `jose` publica solo ESM y no hay transform para .js de node_modules en
// este jest.config — nada en la suite había importado auth-utils.ts (y por
// lo tanto jose) hasta ahora. Se reemplaza por un JWT de juguete (base64 del
// payload, sin firma real) solo para probar la lógica propia de
// requireAuth (cookie vs. header) — la corrección criptográfica de jose no
// es lo que está bajo prueba aquí.
jest.mock('jose', () => {
    class SignJWT {
        private payload: Record<string, unknown>;
        constructor(payload: Record<string, unknown>) {
            this.payload = payload;
        }
        setProtectedHeader() { return this; }
        setIssuedAt() { return this; }
        setExpirationTime() { return this; }
        async sign() {
            return Buffer.from(JSON.stringify(this.payload)).toString('base64url');
        }
    }
    async function jwtVerify(token: string) {
        try {
            const payload = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
            if (!payload || typeof payload !== 'object') throw new Error('invalid');
            return { payload };
        } catch {
            throw new Error('token invalido');
        }
    }
    return { SignJWT, jwtVerify };
});

const cookieStore = new Map<string, string>();
let headerMap = new Map<string, string>();

jest.mock('next/headers', () => ({
    cookies: async () => ({
        get: (name: string) => (cookieStore.has(name) ? { value: cookieStore.get(name) } : undefined),
    }),
    headers: async () => ({
        get: (name: string) => headerMap.get(name.toLowerCase()) ?? null,
    }),
}));

import { signSession, requireAuth, requireOwnership, getImpersonatedId, getSession } from '../lib/auth-utils';

/**
 * El navegador autentica con la cookie httpOnly. La app móvil del widget
 * no tiene cookie jar, así que manda el mismo JWT en
 * `Authorization: Bearer <token>` — requireAuth debe aceptar las dos vías,
 * sin que la cookie tenga prioridad silenciosa sobre un header válido.
 */
describe('requireAuth', () => {
    beforeEach(() => {
        cookieStore.clear();
        headerMap = new Map();
    });

    it('autentica con la cookie de sesión (flujo web)', async () => {
        const token = await signSession({ userId: '42', role: 'USER' });
        cookieStore.set('auth_session', token);

        const result = await requireAuth();
        expect(result).toEqual({ userId: 42, role: 'USER' });
    });

    it('autentica con Authorization: Bearer cuando no hay cookie (flujo móvil)', async () => {
        const token = await signSession({ userId: '7', role: 'ADMIN' });
        headerMap.set('authorization', `Bearer ${token}`);

        const result = await requireAuth();
        expect(result).toEqual({ userId: 7, role: 'ADMIN' });
    });

    it('rechaza sin cookie y sin header', async () => {
        await expect(requireAuth()).rejects.toThrow('No autenticado');
    });

    it('rechaza un token inválido en el header', async () => {
        headerMap.set('authorization', 'Bearer esto-no-es-un-jwt');
        await expect(requireAuth()).rejects.toThrow('Sesión inválida');
    });

    it('ignora un header Authorization sin el prefijo Bearer', async () => {
        const token = await signSession({ userId: '9' });
        headerMap.set('authorization', token);
        await expect(requireAuth()).rejects.toThrow('No autenticado');
    });
});

describe('requireOwnership', () => {
    beforeEach(() => {
        cookieStore.clear();
        headerMap = new Map();
    });

    it('deja pasar al dueño del recurso', async () => {
        cookieStore.set('auth_session', await signSession({ userId: '42', role: 'USER' }));
        await expect(requireOwnership(42)).resolves.toBeUndefined();
    });

    it('rechaza a otro usuario (anti-IDOR)', async () => {
        cookieStore.set('auth_session', await signSession({ userId: '42', role: 'USER' }));
        await expect(requireOwnership(43)).rejects.toThrow('No autorizado');
    });

    it('un administrador puede acceder a cualquier perfil', async () => {
        cookieStore.set('auth_session', await signSession({ userId: '1', role: 'ADMIN' }));
        await expect(requireOwnership(99)).resolves.toBeUndefined();
    });

    it('sin sesión no pasa', async () => {
        await expect(requireOwnership(42)).rejects.toThrow('No autenticado');
    });
});

describe('getImpersonatedId', () => {
    beforeEach(() => {
        cookieStore.clear();
        headerMap = new Map();
    });

    it('un usuario normal no puede suplantar a otro editando la cookie', async () => {
        cookieStore.set('auth_session', await signSession({ userId: '42', role: 'USER' }));
        cookieStore.set('impersonate_id', '7');
        await expect(getImpersonatedId()).resolves.toBeNull();
    });

    it('sin sesión la cookie de suplantación se ignora', async () => {
        cookieStore.set('impersonate_id', '7');
        await expect(getImpersonatedId()).resolves.toBeNull();
    });

    it('con sesión de administrador se respeta', async () => {
        cookieStore.set('auth_session', await signSession({ userId: '1', role: 'ADMIN' }));
        cookieStore.set('impersonate_id', '7');
        await expect(getImpersonatedId()).resolves.toBe(7);
    });
});

describe('getSession', () => {
    beforeEach(() => cookieStore.clear());

    it('devuelve el id del usuario de la cookie', async () => {
        cookieStore.set('auth_session', await signSession({ userId: '42' }));
        await expect(getSession()).resolves.toBe(42);
    });

    it('null sin cookie o con un token inválido', async () => {
        await expect(getSession()).resolves.toBeNull();
        cookieStore.set('auth_session', 'basura');
        await expect(getSession()).resolves.toBeNull();
    });
});
