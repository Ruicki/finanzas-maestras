'use server'

import { prisma } from '@/lib/prisma';
import { assertEnteroOpcionalEnRango, assertMontoPositivo, assertOpcionalEnRango, MONTO_MAXIMO } from '@/lib/montos';
import { revalidatePath } from 'next/cache';
import { serializeCreditCard, toNum } from './serializers';
import {logger, reportError } from '@/lib/logger';
import { requireOwnership } from '@/lib/auth-utils';
import { decrementAccountBalance, decrementCreditCardBalance, mensajeSaldoInsuficiente } from '@/lib/ledger';
import { formatEnTimezonaDeNegocio } from '@/lib/dates';
import { ErrorDeUsuario } from '@/lib/error-usuario';
import { assertLargoMaximo, LARGO } from '@/lib/textos';
import { formatMoney } from '@/lib/utils';

// ─── CREDIT CARDS ──────────────────────────────────────────────────────────

export interface CreateCreditCardInput {
    name: string;
    limit: number;
    cutoffDay: number;
    paymentDay: number;
    profileId: number;
    interestRate?: number | null;
    insuranceRate?: number | null;
    minPaymentPercentage?: number | null;
    itbmsRate?: number | null;
    minPaymentFloor?: number | null;
    annualFee?: number | null;
    annualFeeMonth?: number | null;
    bank?: string | null;
    initialBalance?: number;
    lateFee?: number | null;
}

// Tasas en %, cargos en dinero. Los campos opcionales vacíos llegan como
// null o undefined y no se comprueban.
function validarMontosDeTarjeta(data: Partial<CreateCreditCardInput>) {
    assertOpcionalEnRango(data.initialBalance, 0, MONTO_MAXIMO, 'El saldo inicial no puede ser negativo');
    // Topes = columnas Decimal(6,2) y, el ITBMS, Decimal(4,2).
    assertOpcionalEnRango(data.interestRate, 0, 9999.99, 'La tasa de interés no puede ser negativa');
    assertOpcionalEnRango(data.insuranceRate, 0, 100, 'La tasa de seguro debe estar entre 0 y 100');
    assertOpcionalEnRango(data.itbmsRate, 0, 99.99, 'El ITBMS debe estar entre 0 y 99.99');
    assertOpcionalEnRango(data.minPaymentPercentage, 0, 100, 'El pago mínimo debe estar entre 0 y 100 %');
    assertOpcionalEnRango(data.minPaymentFloor, 0, MONTO_MAXIMO, 'El pago mínimo fijo no puede ser negativo');
    assertOpcionalEnRango(data.annualFee, 0, MONTO_MAXIMO, 'La anualidad no puede ser negativa');
    assertOpcionalEnRango(data.lateFee, 0, MONTO_MAXIMO, 'El cargo por mora no puede ser negativo');
    // Columnas Int: un 2.5 llegaba a Prisma y fallaba con un error interno.
    assertEnteroOpcionalEnRango(data.cutoffDay, 1, 31, 'El día de corte debe ser un día entre 1 y 31');
    assertEnteroOpcionalEnRango(data.paymentDay, 1, 31, 'El día de pago debe ser un día entre 1 y 31');
    assertEnteroOpcionalEnRango(data.annualFeeMonth, 1, 12, 'El mes de la anualidad debe estar entre 1 y 12');
}

export async function createCreditCard(data: CreateCreditCardInput) {
    assertLargoMaximo(data.name, 'El nombre', LARGO.nombre);
    assertLargoMaximo(data.bank, 'El banco', LARGO.nombre);
    await requireOwnership(data.profileId);
    assertMontoPositivo(data.limit, 'El límite de la tarjeta debe ser mayor a cero');
    validarMontosDeTarjeta(data);
    const card = await prisma.creditCard.create({
        data: {
            name: data.name,
            limit: data.limit,
            cutoffDay: data.cutoffDay,
            paymentDay: data.paymentDay,
            profileId: data.profileId,
            interestRate: data.interestRate,
            insuranceRate: data.insuranceRate,
            minPaymentPercentage: data.minPaymentPercentage,
            itbmsRate: data.itbmsRate,
            minPaymentFloor: data.minPaymentFloor,
            annualFee: data.annualFee,
            annualFeeMonth: data.annualFeeMonth,
            bank: data.bank,
            balance: data.initialBalance ?? 0,
            lateFee: data.lateFee,
        },
    });
    revalidatePath('/');
    return serializeCreditCard(card);
}

export async function updateCreditCardDetails(
    id: number,
    data: Partial<CreateCreditCardInput>,
) {
    assertLargoMaximo(data.name, 'El nombre', LARGO.nombre);
    assertLargoMaximo(data.bank, 'El banco', LARGO.nombre);
    const existing = await prisma.creditCard.findUnique({ where: { id } });
    if (!existing) throw new ErrorDeUsuario('Tarjeta no encontrada');
    await requireOwnership(existing.profileId);
    if (data.limit !== undefined) assertMontoPositivo(data.limit, 'El límite de la tarjeta debe ser mayor a cero');
    validarMontosDeTarjeta(data);

    const card = await prisma.creditCard.update({
        where: { id },
        data: {
            name: data.name,
            limit: data.limit,
            cutoffDay: data.cutoffDay,
            paymentDay: data.paymentDay,
            interestRate: data.interestRate,
            insuranceRate: data.insuranceRate,
            minPaymentPercentage: data.minPaymentPercentage,
            itbmsRate: data.itbmsRate,
            minPaymentFloor: data.minPaymentFloor,
            annualFee: data.annualFee,
            annualFeeMonth: data.annualFeeMonth,
            bank: data.bank,
            lateFee: data.lateFee,
        },
    });
    revalidatePath('/');
    return serializeCreditCard(card);
}

export async function deleteCreditCard(id: number) {
    const card = await prisma.creditCard.findUnique({ where: { id } });
    if (!card) throw new ErrorDeUsuario('Tarjeta no encontrada');
    await requireOwnership(card.profileId);

    // linkedCardId no es una foreign key real en el schema, así que borrar la
    // tarjeta sin esto no falla — pero deja gastos apuntando a un id
    // inexistente, y la próxima vez que se editen/confirmen (que sí hacen
    // tx.creditCard.update({ where: { id: linkedCardId } })) revientan con
    // "Record not found". Mismo patrón que deleteAccount para accountId.
    await prisma.$transaction(async (tx) => {
        await tx.expense.updateMany({ where: { linkedCardId: id }, data: { linkedCardId: null } });
        await tx.creditCard.delete({ where: { id } });
    });

    revalidatePath('/');
}

export async function payCreditCard(cardId: number, amount: number, accountId: number) {
    assertMontoPositivo(amount, 'Monto debe ser positivo');

    const account = await prisma.account.findUnique({ where: { id: accountId } });
    if (!account) throw new ErrorDeUsuario('Cuenta no encontrada');
    await requireOwnership(account.profileId);
    if (account.lockDate && new Date(account.lockDate) > new Date()) {
        throw new ErrorDeUsuario(`Cuenta bloqueada hasta ${formatEnTimezonaDeNegocio(account.lockDate, { day: 'numeric', month: 'long', year: 'numeric' })}`);
    }
    if (Number(account.balance) < amount) throw new ErrorDeUsuario(mensajeSaldoInsuficiente(account.name, Number(account.balance)));

    const card = await prisma.creditCard.findUnique({ where: { id: cardId } });
    if (!card) throw new ErrorDeUsuario('Tarjeta no encontrada');
    if (card.profileId !== account.profileId) throw new ErrorDeUsuario('La tarjeta y la cuenta deben pertenecer al mismo perfil');
    if (amount > Number(card.balance)) throw new ErrorDeUsuario(`El pago excede el saldo de la tarjeta (${formatMoney(Number(card.balance))})`);

    try {
        await prisma.$transaction(async (tx) => {
            // UPDATE condicionado (no leer-luego-escribir): cierra la carrera de dos
            // pagos concurrentes que leen el mismo saldo antes de que ninguno confirme.
            await decrementAccountBalance(tx, accountId, amount, account.name);
            await decrementCreditCardBalance(tx, cardId, amount);

            const card = await tx.creditCard.findUnique({ where: { id: cardId } });

            let cat = await tx.category.findFirst({
                where: { profileId: account.profileId, name: 'Pagos Tarjeta' },
            });
            if (!cat) {
                cat = await tx.category.create({
                    data: {
                        name: 'Pagos Tarjeta',
                        icon: 'CreditCard',
                        profileId: account.profileId,
                        type: 'FIXED',
                        color: 'zinc',
                    },
                });
            }

            await tx.expense.create({
                data: {
                    name: `Pago: ${card?.name || 'Tarjeta'}`,
                    amount,
                    category: 'Pagos Tarjeta',
                    categoryId: cat.id,
                    profileId: account.profileId,
                    accountId,
                    isOneTime: true,
                    isRecurring: false,
                    isDebtSettlement: true,
                    creditCardSettledId: cardId,
                    paymentMethod: 'TRANSFER',
                },
            });
        });

        logger.info(`Credit card payment: $${amount} to card ${cardId} from account ${accountId}`);
        revalidatePath('/');
    } catch (error) {
        reportError(error, { accion: 'pagar tarjeta de credito', targetId: cardId });
        throw error;
    }
}

// ─── HISTORIAL DE PAGOS ─────────────────────────────────────────────────────

export interface PagoDeTarjeta {
    id: number;
    amount: number;
    createdAt: Date;
    accountName: string | null;
}

/**
 * Los pagos reales de una tarjeta, más recientes primero. Mismo motivo que
 * getLoanPayments en debts.ts: sin esto no había forma de comprobar si un
 * pago ya se había registrado antes de volver a pagarlo.
 */
export async function getCreditCardPayments(cardId: number): Promise<PagoDeTarjeta[]> {
    const card = await prisma.creditCard.findUnique({ where: { id: cardId } });
    if (!card) throw new ErrorDeUsuario('Tarjeta no encontrada');
    await requireOwnership(card.profileId);

    const pagos = await prisma.expense.findMany({
        where: { creditCardSettledId: cardId, isDebtSettlement: true },
        orderBy: { createdAt: 'desc' },
        include: { account: { select: { name: true } } },
    });

    return pagos.map((p) => ({
        id: p.id,
        amount: toNum(p.amount),
        createdAt: p.createdAt,
        accountName: p.account?.name ?? null,
    }));
}

/**
 * Deshace un pago de tarjeta ya registrado: devuelve el monto al saldo de la
 * tarjeta, devuelve el dinero a la cuenta de origen y borra el gasto. Mismo
 * motivo que deleteLoanPayment en debts.ts.
 */
export async function deleteCreditCardPayment(expenseId: number): Promise<void> {
    const expense = await prisma.expense.findUnique({ where: { id: expenseId } });
    if (!expense) throw new ErrorDeUsuario('Pago no encontrado');
    if (!expense.isDebtSettlement || !expense.creditCardSettledId) {
        throw new ErrorDeUsuario('Este gasto no es un pago de tarjeta registrado por la app');
    }
    await requireOwnership(expense.profileId);

    const card = await prisma.creditCard.findUnique({ where: { id: expense.creditCardSettledId } });
    if (!card) throw new ErrorDeUsuario('No se puede deshacer: esta tarjeta ya no existe.');

    const amount = toNum(expense.amount);

    await prisma.$transaction(async (tx) => {
        const updatedCard = await tx.creditCard.update({
            where: { id: card.id },
            data: { balance: { increment: amount } },
        });

        if (expense.accountId) {
            await tx.account.update({
                where: { id: expense.accountId },
                data: { balance: { increment: amount } },
            });
        }

        await tx.auditLog.create({
            data: {
                action: 'CARD_PAYMENT_DELETED',
                details: `Pago de ${formatMoney(amount)} a "${card.name}" eliminado y revertido`,
                targetId: card.id,
                profileId: card.profileId,
                oldBalance: card.balance,
                newBalance: updatedCard.balance,
            },
        });

        await tx.expense.delete({ where: { id: expenseId } });
    });

    revalidatePath('/');
}
