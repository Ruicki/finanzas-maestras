/**
 * El límite de intentos protege el inicio de sesión, el registro y el canje de
 * códigos de acceso contra fuerza bruta. Aquí se prueba el modo en memoria
 * (sin Upstash), que es el que corre en desarrollo y si faltan credenciales.
 */
let ipActual = '203.0.113.7';

jest.mock('next/headers', () => ({
    headers: async () => ({
        get: (nombre: string) => (nombre === 'x-forwarded-for' ? ipActual : null),
    }),
}));

describe('checkRateLimit (memoria)', () => {
    let checkRateLimit: typeof import('@/lib/rate-limit').checkRateLimit;
    let ahora: number;

    beforeEach(() => {
        jest.resetModules();
        delete process.env.UPSTASH_REDIS_REST_URL;
        delete process.env.UPSTASH_REDIS_REST_TOKEN;
        ahora = Date.UTC(2026, 11, 16, 4, 0, 0);
        jest.spyOn(Date, 'now').mockImplementation(() => ahora);
        ipActual = '203.0.113.7';
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        checkRateLimit = require('@/lib/rate-limit').checkRateLimit;
    });

    afterEach(() => jest.restoreAllMocks());

    it('permite 10 intentos por correo y bloquea el 11.º', async () => {
        for (let i = 0; i < 10; i++) {
            expect((await checkRateLimit('login:ana@correo.com')).allowed).toBe(true);
        }
        const bloqueado = await checkRateLimit('login:ana@correo.com');
        expect(bloqueado.allowed).toBe(false);
        expect(bloqueado.retryAfterMs).toBeGreaterThan(0);
        expect(bloqueado.retryAfterMs).toBeLessThanOrEqual(15 * 60 * 1000);
    });

    it('vuelve a permitir pasados 15 minutos', async () => {
        for (let i = 0; i < 11; i++) await checkRateLimit('login:ana@correo.com');
        ahora += 15 * 60 * 1000 + 1;
        expect((await checkRateLimit('login:ana@correo.com')).allowed).toBe(true);
    });

    it('no se esquiva rotando el correo: tope de 30 por IP y acción', async () => {
        for (let i = 0; i < 30; i++) {
            expect((await checkRateLimit(`claim:persona${i}@correo.com`)).allowed).toBe(true);
        }
        expect((await checkRateLimit('claim:otra@correo.com')).allowed).toBe(false);
        // Otra acción desde la misma IP tiene su propio cupo.
        expect((await checkRateLimit('login:otra@correo.com')).allowed).toBe(true);
    });

    it('descarta las ventanas vencidas para no crecer sin límite', async () => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { entradasEnMemoria } = require('@/lib/rate-limit');
        const ip = (i: number) => `10.0.${Math.floor(i / 250)}.${i % 250}`;
        // Cada intento, de una IP y un correo distintos: dos entradas por intento.
        for (let i = 0; i < 600; i++) { ipActual = ip(i); await checkRateLimit(`login:p${i}@correo.com`); }
        expect(entradasEnMemoria()).toBe(1200); // ninguna ha vencido todavía
        ahora += 16 * 60 * 1000;
        for (let i = 0; i < 100; i++) { ipActual = ip(1000 + i); await checkRateLimit(`login:q${i}@correo.com`); }
        // Al primer intento se descartaron las 1200 vencidas: quedan solo las nuevas.
        expect(entradasEnMemoria()).toBe(200);
    });

    it('cada IP lleva su propia cuenta', async () => {
        for (let i = 0; i < 11; i++) await checkRateLimit('login:ana@correo.com');
        ipActual = '198.51.100.20';
        expect((await checkRateLimit('login:ana@correo.com')).allowed).toBe(true);
    });
});
