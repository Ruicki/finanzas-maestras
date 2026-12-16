/**
 * Clases de color de una categoría (icono con fondo suave y muestra sólida).
 *
 * Las categorías guardan su color como una clase de texto (`text-orange-500`).
 * Antes cada pantalla fabricaba el fondo con `color.replace('text-', 'bg-')
 * .replace('500', '100')` + `dark:bg-opacity-10`. Tailwind solo genera las
 * clases escritas literalmente en el código, así que varios fondos no existían,
 * y `bg-opacity-*` ya no existe en Tailwind v4: en modo oscuro los chips salían
 * pastel claro. Aquí van escritas completas, una vez, para las 12 opciones de
 * CategoryManager. Solo familias que ya existen en el tema.
 */

const CHIP: Record<string, string> = {
    'text-blue-500': 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
    'text-orange-500': 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
    'text-pink-500': 'bg-pink-100 text-pink-700 dark:bg-pink-900/40 dark:text-pink-300',
    'text-yellow-500': 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300',
    'text-red-500': 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
    'text-indigo-500': 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
    'text-cyan-500': 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-300',
    'text-emerald-500': 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
    'text-purple-500': 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
    'text-lime-500': 'bg-lime-100 text-lime-700 dark:bg-lime-900/40 dark:text-lime-300',
    'text-fuchsia-500': 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-900/40 dark:text-fuchsia-300',
    'text-zinc-500': 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
};

const MUESTRA: Record<string, string> = {
    'text-blue-500': 'bg-blue-500',
    'text-orange-500': 'bg-orange-500',
    'text-pink-500': 'bg-pink-500',
    'text-yellow-500': 'bg-yellow-500',
    'text-red-500': 'bg-red-500',
    'text-indigo-500': 'bg-indigo-500',
    'text-cyan-500': 'bg-cyan-500',
    'text-emerald-500': 'bg-emerald-500',
    'text-purple-500': 'bg-purple-500',
    'text-lime-500': 'bg-lime-500',
    'text-fuchsia-500': 'bg-fuchsia-500',
    'text-zinc-500': 'bg-zinc-500',
};

const CHIP_NEUTRO = 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300';

/** Fondo suave + color de icono, legible en claro y oscuro. */
export function categoryChipClass(color: string | null | undefined): string {
    return (color && CHIP[color]) || CHIP_NEUTRO;
}

/** Relleno sólido, para la muestra del selector de color. */
export function categorySwatchClass(color: string | null | undefined): string {
    return (color && MUESTRA[color]) || 'bg-zinc-500';
}
