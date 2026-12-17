import {
    CATEGORIAS_POR_DEFECTO,
    CUENTA_EFECTIVO,
    datosInicialesDelPerfil,
    necesitaSiembraInicial,
} from '@/lib/perfil-nuevo';
import { categoryChipClass, categorySwatchClass } from '@/lib/category-colors';

/**
 * Lo que recibe cada perfil nuevo (registro, alta por admin y seed). Un error
 * aquí lo heredan todas las cuentas que se creen a partir de ahora.
 */
describe('datos iniciales del perfil', () => {
    it('empieza con una cuenta de Efectivo en $0, marcada como la predeterminada', () => {
        expect(CUENTA_EFECTIVO).toMatchObject({ name: 'Efectivo', balance: 0, type: 'CASH', isDefault: true });
        expect(datosInicialesDelPerfil.accounts.create).toEqual(CUENTA_EFECTIVO);
    });

    it('las categorías por defecto tienen nombres únicos y un tipo válido', () => {
        const nombres = CATEGORIAS_POR_DEFECTO.map((c) => c.name);
        expect(new Set(nombres).size).toBe(nombres.length);
        for (const c of CATEGORIAS_POR_DEFECTO) {
            expect(['FIXED', 'VARIABLE', 'LUXURY']).toContain(c.type);
        }
    });

    it('cada color por defecto tiene su chip y su muestra (no cae al gris de respaldo)', () => {
        for (const c of CATEGORIAS_POR_DEFECTO) {
            const familia = c.color.replace(/^text-/, '').replace(/-\d+$/, '');
            expect(categoryChipClass(c.color)).toContain(familia);
            expect(categorySwatchClass(c.color)).toContain(familia);
        }
    });

    it('se siembran todas las categorías, como copias (no las constantes compartidas)', () => {
        const creadas = datosInicialesDelPerfil.categories.create;
        expect(creadas).toHaveLength(CATEGORIAS_POR_DEFECTO.length);
        expect(creadas[0]).toEqual(CATEGORIAS_POR_DEFECTO[0]);
        expect(creadas[0]).not.toBe(CATEGORIAS_POR_DEFECTO[0]);
    });
});

describe('necesitaSiembraInicial', () => {
    it('sí, si le falta la cuenta o las categorías', () => {
        expect(necesitaSiembraInicial({ accounts: [], categories: [{}] })).toBe(true);
        expect(necesitaSiembraInicial({ accounts: [{}], categories: [] })).toBe(true);
    });

    it('no, si ya tiene ambas', () => {
        expect(necesitaSiembraInicial({ accounts: [{}], categories: [{}] })).toBe(false);
    });
});
