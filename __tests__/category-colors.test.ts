import { categoryChipClass, categorySwatchClass } from '@/lib/category-colors';

const PALETA = [
    'text-blue-500', 'text-orange-500', 'text-zinc-500', 'text-pink-500',
    'text-yellow-500', 'text-red-500', 'text-indigo-500', 'text-cyan-500',
    'text-emerald-500', 'text-purple-500', 'text-lime-500', 'text-fuchsia-500',
];

describe('category-colors', () => {
    it('cada color de la paleta de CategoryManager tiene chip con variante oscura', () => {
        for (const color of PALETA) {
            const familia = color.split('-')[1];
            const chip = categoryChipClass(color);
            expect(chip).toContain(`bg-${familia}-`);
            expect(chip).toContain('dark:');
            expect(chip).not.toContain('bg-opacity');
        }
    });

    it('la muestra es el relleno sólido de la misma familia', () => {
        expect(categorySwatchClass('text-orange-500')).toBe('bg-orange-500');
    });

    it('un color desconocido o vacío cae en un chip neutro', () => {
        expect(categoryChipClass(undefined)).toContain('bg-zinc-100');
        expect(categoryChipClass('text-verde-raro')).toContain('bg-zinc-100');
        expect(categorySwatchClass(null)).toBe('bg-zinc-500');
    });
});
