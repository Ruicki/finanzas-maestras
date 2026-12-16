/**
 * Estilos comunes de la interfaz: una sola fuente para tarjetas, botones,
 * campos y títulos, para que cada pantalla no reinvente su propio radio,
 * relleno y foco.
 *
 * Reglas:
 *  - Solo usa los tokens que ya existen (bg-surface, zinc-*, indigo-*,
 *    emerald/red/amber semánticos). Ningún color nuevo: así todo hereda los
 *    seis temas en claro y en oscuro sin tocar globals.css.
 *  - Cualquier elemento pulsable mide al menos 44 px de alto (WCAG 2.5.5).
 *  - Se combinan con `cn()` para añadir ajustes puntuales.
 */

/** Tarjeta base: superficie del tema, borde suave, sombra mínima. */
export const card =
    'bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-3xl shadow-sm';

/** Tarjeta pulsable: igual que `card` con realce al pasar/tocar. */
export const cardInteractive = `${card} transition-[transform,box-shadow] duration-200 hover:shadow-md active:scale-[0.99]`;

/** Etiqueta pequeña en mayúsculas sobre una cifra o sección. */
export const eyebrow = 'text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300';

/** Título de sección dentro de una pestaña. */
export const sectionTitle = 'font-title text-xl md:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white';

/**
 * Subtítulo/explicación bajo un título. zinc-600/300 y no 500/400: medido,
 * el 500 quedaba por debajo de 4.5:1 en casi todos los temas claros.
 */
export const sectionSubtitle = 'text-sm text-zinc-600 dark:text-zinc-300';

const btnBase =
    'inline-flex items-center justify-center gap-2 min-h-11 px-5 rounded-2xl text-sm font-bold transition-[background-color,color,transform,box-shadow] duration-150 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none';

/**
 * Acción principal. En claro: relleno del acento del tema (--t-btn), texto
 * blanco. En oscuro: relleno claro con tinta oscura del tema — --t-btn es el
 * tono oscuro de la paleta y en Ultravioleta/Salvia/Burdeos oscuro casi
 * desaparecía sobre la tarjeta. Es el mismo criterio que la app ya usaba
 * (dark:bg-white) en sus botones principales.
 */
export const btnPrimary = `${btnBase} bg-indigo-600 text-white shadow-sm hover:bg-indigo-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200`;

/** Acción secundaria: superficie neutra. */
export const btnSecondary = `${btnBase} bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700`;

/** Acción terciaria / de texto. */
export const btnGhost = `${btnBase} text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800`;

/** Acción destructiva. */
export const btnDanger = `${btnBase} bg-red-600 text-white hover:bg-red-700`;

/** Botón cuadrado solo-icono, 44×44 mínimo. Requiere aria-label. */
export const iconButton =
    'inline-flex items-center justify-center size-11 shrink-0 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors';

/** Etiqueta de campo de formulario. */
export const fieldLabel = 'block text-xs font-bold text-zinc-600 dark:text-zinc-300 mb-1.5 ml-1';

/** Campo de texto/selección. 48 px de alto: cómodo con el pulgar. */
export const input =
    'w-full min-h-12 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-2xl px-4 text-base md:text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 transition-[border-color,box-shadow]';

/** Bloque gris animado para estados de carga. */
export const skeleton = 'animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800';

/** Acción secundaria con borde, pensada para filas de acciones en tarjetas. */
export const btnOutline =
    'inline-flex items-center justify-center gap-2 min-h-11 px-3 rounded-2xl border border-zinc-200 dark:border-zinc-700 text-sm font-bold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors';
