import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

const FORMATO_USD = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

/**
 * Formatea un monto en USD.
 *
 * - Un resto de coma flotante como -0.0000001 (o un -0) se mostraba como
 *   "-$0.00": lo que no llega a medio centavo se muestra como $0.00.
 * - Un valor no numérico (NaN, Infinity) se muestra como "—": antes salía
 *   "$NaN" en pantalla, y un "$0.00" ocultaría que el dato está mal.
 */
export const formatMoney = (amount: number) => {
    if (!Number.isFinite(amount)) return '—';
    // Menos de medio centavo se muestra como cero (y así -0 y -0.0001 no
    // salen como "-$0.00"). El resto lo redondea Intl, que con 1.005 da
    // $1.01; multiplicar por 100 y redondear daría $1.00.
    return FORMATO_USD.format(Math.abs(amount) < 0.005 ? 0 : amount);
};

export const formatCurrency = formatMoney;

const FORMATO_NUMERO_2 = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

/**
 * Un monto en cualquier moneda, con su símbolo: "$ 12,345.60", "€ 980.00".
 * Para cuentas que pueden no estar en USD (formatMoney siempre pone "$").
 */
export const formatMontoConSimbolo = (monto: number, simbolo?: string | null) => {
    const n = Number(monto);
    if (!Number.isFinite(n)) return '—';
    return `${simbolo || '$'} ${FORMATO_NUMERO_2.format(Math.abs(n) < 0.005 ? 0 : n)}`;
};
