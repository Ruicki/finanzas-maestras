'use server'

import { prisma } from '@/lib/prisma';
import { assertEnteroOpcionalEnRango, assertMontoPositivo } from '@/lib/montos';
import { revalidatePath } from 'next/cache';
import { toNum } from './serializers';
import { requireOwnership } from '@/lib/auth-utils';
import { ErrorDeUsuario } from '@/lib/error-usuario';
import { errorDeFechaDeMovimiento } from '@/lib/dates';
import { assertLargoMaximo, LARGO } from '@/lib/textos';

// ─── INCOMES ───────────────────────────────────────────────────────────────

export interface CreateIncomeInput {
    name: string;
    amount: number;
    type: string;
    frequency?: string;
    durationMonths?: number;
    profileId: number;
    accountId?: number;
    icon?: string;
    date?: Date;
}

export async function createIncome(data: CreateIncomeInput) {
    assertLargoMaximo(data.name, 'El nombre', LARGO.nombreDeGasto);
    await requireOwnership(data.profileId);
    assertMontoPositivo(data.amount);
    const errorDeFecha = errorDeFechaDeMovimiento(data.date);
    if (errorDeFecha) throw new ErrorDeUsuario(errorDeFecha);
    assertEnteroOpcionalEnRango(data.durationMonths, 0, 1200, 'La duración debe ser un número entero de meses, entre 0 y 1200');

    if (data.accountId) {
        const account = await prisma.account.findUnique({ where: { id: data.accountId } });
        if (!account) throw new ErrorDeUsuario('Cuenta no encontrada');
        if (account.profileId !== data.profileId) throw new ErrorDeUsuario('La cuenta no pertenece a este perfil');
    }

    return await prisma.$transaction(async (tx) => {
        const income = await tx.additionalIncome.create({
            data: {
                name: data.name,
                amount: data.amount,
                type: data.type,
                frequency: data.frequency,
                durationMonths: data.durationMonths,
                profileId: data.profileId,
                accountId: data.accountId,
                icon: data.icon,
                date: data.date || new Date(),
            },
        });

        if (data.accountId) {
            await tx.account.update({
                where: { id: data.accountId },
                data: { balance: { increment: data.amount } },
            });
        }

        return { ...income, amount: toNum(income.amount) };
    });
}

export async function updateIncome(id: number, data: Partial<CreateIncomeInput>) {
    assertLargoMaximo(data.name, 'El nombre', LARGO.nombreDeGasto);
    const oldIncome = await prisma.additionalIncome.findUnique({ where: { id } });
    if (!oldIncome) throw new ErrorDeUsuario('Ingreso no encontrado');
    await requireOwnership(oldIncome.profileId);
    if (data.amount !== undefined) assertMontoPositivo(data.amount);
    const errorDeFecha = errorDeFechaDeMovimiento(data.date);
    if (errorDeFecha) throw new ErrorDeUsuario(errorDeFecha);
    assertEnteroOpcionalEnRango(data.durationMonths, 0, 1200, 'La duración debe ser un número entero de meses, entre 0 y 1200');

    if (data.accountId !== undefined && data.accountId !== null) {
        const account = await prisma.account.findUnique({ where: { id: data.accountId } });
        if (!account) throw new ErrorDeUsuario('Cuenta no encontrada');
        if (account.profileId !== oldIncome.profileId) throw new ErrorDeUsuario('La cuenta no pertenece a este perfil');
    }

    await prisma.$transaction(async (tx) => {
        // Revertir impacto anterior
        if (oldIncome.accountId) {
            await tx.account.update({
                where: { id: oldIncome.accountId },
                data: { balance: { decrement: oldIncome.amount } },
            });
        }

        const newAmount = data.amount !== undefined ? data.amount : Number(oldIncome.amount);
        const newAccountId =
            data.accountId !== undefined ? data.accountId : oldIncome.accountId;

        if (newAccountId) {
            await tx.account.update({
                where: { id: newAccountId },
                data: { balance: { increment: newAmount } },
            });
        }

        await tx.additionalIncome.update({
            where: { id },
            data: {
                name: data.name,
                amount: newAmount,
                type: data.type,
                frequency: data.frequency,
                durationMonths: data.durationMonths,
                accountId: newAccountId,
                icon: data.icon,
                date: data.date,
            },
        });
    });

    revalidatePath('/');
}

export async function deleteIncome(id: number): Promise<void> {
    await prisma.$transaction(async (tx) => {
        const income = await tx.additionalIncome.findUnique({ where: { id } });

        if (income) {
            await requireOwnership(income.profileId);
            if (income.accountId) {
                await tx.account.update({
                    where: { id: income.accountId },
                    data: { balance: { decrement: income.amount } },
                });
            }
            await tx.additionalIncome.delete({ where: { id } });
        }
    });

    revalidatePath('/');
}
