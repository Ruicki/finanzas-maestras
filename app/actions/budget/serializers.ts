// ─── Helpers de serialización (Decimal → number) ───────────────────────────
// Este archivo NO es un Server Action — son utilidades puras de conversión.

import { Decimal } from '@prisma/client/runtime/library';
import { CreditCard } from '@prisma/client';

type Numeric = Decimal | number | string | null | undefined;

export const toNum = (val: Numeric): number => {
    if (val === null || val === undefined) return 0;
    if (typeof val === 'object' && 'toNumber' in val) {
        return val.toNumber();
    }
    return Number(val);
};

export const toNumOrNull = (val: Numeric): number | null => {
    if (val === null || val === undefined) return null;
    if (typeof val === 'object' && 'toNumber' in val) {
        return val.toNumber();
    }
    return Number(val);
};

export function serializeCreditCard<T extends CreditCard>(card: T) {
    return {
        ...card,
        limit: toNum(card.limit),
        balance: toNum(card.balance),
        interestRate: toNumOrNull(card.interestRate),
        annualFee: toNumOrNull(card.annualFee),
        minPaymentPercentage: toNumOrNull(card.minPaymentPercentage),
        insuranceRate: toNumOrNull(card.insuranceRate),
        itbmsRate: toNumOrNull(card.itbmsRate),
        minPaymentFloor: toNumOrNull(card.minPaymentFloor),
        lateFee: toNumOrNull(card.lateFee),
    };
}

/**
 * Categoría lista para cruzar al cliente. Antes vivía en actions/categories.ts
 * y solo convertía `monthlyLimit`: `rolloverBalance` (Decimal, añadido después)
 * viajaba como objeto Decimal y React lo rechaza ("Only plain objects can be
 * passed to Client Components"). Pasaba al crear, editar y listar categorías
 * —este último cada vez que se abría "Nuevo gasto" sin categorías cargadas.
 */
export function serializeCategory<T extends { monthlyLimit: Numeric; rolloverBalance: Numeric }>(cat: T) {
    return {
        ...cat,
        monthlyLimit: toNumOrNull(cat.monthlyLimit),
        rolloverBalance: toNum(cat.rolloverBalance),
    };
}
