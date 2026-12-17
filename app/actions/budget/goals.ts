'use server'

import { prisma } from '@/lib/prisma';
import { assertMontoNoNegativo, assertMontoPositivo, assertOpcionalEnRango, MONTO_MAXIMO } from '@/lib/montos';
import { Goal } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { toNum, toNumOrNull } from './serializers';
import { requireOwnership } from '@/lib/auth-utils';
import { errorDeFechaDeMovimiento, formatEnTimezonaDeNegocio } from '@/lib/dates';
import { decrementAccountBalance, mensajeSaldoInsuficiente } from '@/lib/ledger';
import { ErrorDeUsuario } from '@/lib/error-usuario';
import { assertLargoMaximo, LARGO } from '@/lib/textos';

// ─── GOALS ─────────────────────────────────────────────────────────────────

export interface CreateGoalInput {
    name: string;
    targetAmount: number;
    currentAmount?: number;
    deadline?: Date;
    profileId: number;
    type: string;
    frequency?: string | null;
    contributionAmount?: number | null;
    priority?: string;
    category?: string;
    notes?: string | null;
    isPaused?: boolean;
    sourceAccountId?: number | null;
    destinationAccountId?: number | null;
}

function serializeGoal<T extends Goal>(goal: T) {
    return {
        ...goal,
        targetAmount: toNum(goal.targetAmount),
        currentAmount: toNum(goal.currentAmount),
        contributionAmount: toNumOrNull(goal.contributionAmount),
    };
}

function validarFechaLimite(deadline: Date | string | null | undefined) {
    const error = errorDeFechaDeMovimiento(deadline);
    if (error) throw new ErrorDeUsuario(error.replace('La fecha', 'La fecha límite'));
}

function validarMontosDeMeta(data: Partial<CreateGoalInput>) {
    if (data.targetAmount !== undefined) assertMontoPositivo(data.targetAmount, 'El objetivo de la meta debe ser mayor a cero');
    // currentAmount crea la cuenta de ahorro con ese saldo: negativo dejaría
    // una cuenta en rojo que no salió de ningún lado.
    if (data.currentAmount !== undefined) assertMontoNoNegativo(data.currentAmount, 'Lo ahorrado no puede ser negativo');
    assertOpcionalEnRango(data.contributionAmount, 0, MONTO_MAXIMO, 'El aporte no puede ser negativo');
}

export async function createGoal(data: CreateGoalInput) {
    assertLargoMaximo(data.name, 'El nombre', LARGO.nombre);
    assertLargoMaximo(data.notes, 'Las notas', LARGO.notas);
    await requireOwnership(data.profileId);
    validarMontosDeMeta(data);
    validarFechaLimite(data.deadline);
    const initialAmount = data.currentAmount ?? 0;

    if (data.sourceAccountId && data.destinationAccountId && data.sourceAccountId === data.destinationAccountId) {
        throw new ErrorDeUsuario('La cuenta de origen y destino no pueden ser la misma');
    }

    const goal = await prisma.$transaction(async (tx) => {
        // Toda cuenta referenciada por la meta (origen o destino) debe pertenecer
        // al mismo perfil: sin esto, un id de cuenta ajeno permitiria mover dinero
        // real de otro usuario al confirmar/retirar/reclamar esta meta.
        if (data.sourceAccountId) {
            const sourceAccount = await tx.account.findUnique({ where: { id: data.sourceAccountId } });
            if (!sourceAccount) throw new ErrorDeUsuario('Cuenta origen no encontrada');
            if (sourceAccount.profileId !== data.profileId) throw new ErrorDeUsuario('La cuenta origen no pertenece a este perfil');
        }
        if (data.destinationAccountId) {
            const destAccount = await tx.account.findUnique({ where: { id: data.destinationAccountId } });
            if (!destAccount) throw new ErrorDeUsuario('Cuenta destino no encontrada');
            if (destAccount.profileId !== data.profileId) throw new ErrorDeUsuario('La cuenta destino no pertenece a este perfil');
        }

        // Toda meta debe estar respaldada por una cuenta real (para que el dinero
        // ahorrado se vea reflejado en Cuentas, no solo como un numero dentro de la
        // meta). Si no se eligio una cuenta existente, se crea una dedicada.
        let destinationAccountId = data.destinationAccountId;
        if (!destinationAccountId) {
            const savingsAccount = await tx.account.create({
                data: {
                    name: `Ahorro: ${data.name}`,
                    type: 'SAVINGS',
                    purpose: 'SAVINGS',
                    balance: initialAmount,
                    profileId: data.profileId,
                },
            });
            destinationAccountId = savingsAccount.id;
        }

        return tx.goal.create({
            data: {
                name: data.name,
                targetAmount: data.targetAmount,
                currentAmount: initialAmount,
                deadline: data.deadline,
                profileId: data.profileId,
                type: data.type,
                frequency: data.frequency,
                contributionAmount: data.contributionAmount,
                priority: data.priority,
                category: data.category,
                notes: data.notes,
                isPaused: data.isPaused ?? false,
                sourceAccountId: data.sourceAccountId,
                destinationAccountId,
            },
        });
    });

    revalidatePath('/');
    return serializeGoal(goal);
}

export async function updateGoal(id: number, data: Partial<CreateGoalInput>) {
    assertLargoMaximo(data.name, 'El nombre', LARGO.nombre);
    assertLargoMaximo(data.notes, 'Las notas', LARGO.notas);
    const existing = await prisma.goal.findUnique({ where: { id } });
    if (!existing) throw new ErrorDeUsuario('Meta no encontrada');
    await requireOwnership(existing.profileId);
    validarMontosDeMeta(data);
    validarFechaLimite(data.deadline);

    const newSourceId = data.sourceAccountId !== undefined ? data.sourceAccountId : existing.sourceAccountId;
    const newDestId = data.destinationAccountId !== undefined ? data.destinationAccountId : existing.destinationAccountId;
    if (newSourceId && newDestId && newSourceId === newDestId) {
        throw new ErrorDeUsuario('La cuenta de origen y destino no pueden ser la misma');
    }
    if (data.sourceAccountId !== undefined && data.sourceAccountId !== null) {
        const sourceAccount = await prisma.account.findUnique({ where: { id: data.sourceAccountId } });
        if (!sourceAccount) throw new ErrorDeUsuario('Cuenta origen no encontrada');
        if (sourceAccount.profileId !== existing.profileId) throw new ErrorDeUsuario('La cuenta origen no pertenece a este perfil');
    }
    if (data.destinationAccountId !== undefined && data.destinationAccountId !== null) {
        const destAccount = await prisma.account.findUnique({ where: { id: data.destinationAccountId } });
        if (!destAccount) throw new ErrorDeUsuario('Cuenta destino no encontrada');
        if (destAccount.profileId !== existing.profileId) throw new ErrorDeUsuario('La cuenta destino no pertenece a este perfil');
    }

    const goal = await prisma.$transaction(async (tx) => {
        // Si destinationAccountId realmente cambia, hay que mover el dinero ya
        // ahorrado (currentAmount) de la cuenta vieja a la nueva - si solo se
        // actualiza el FK, el saldo se queda "atrapado" en la cuenta anterior
        // mientras la meta pasa a apuntar a otra cuenta vacía.
        const destinationChanging =
            data.destinationAccountId !== undefined &&
            data.destinationAccountId !== existing.destinationAccountId;

        let finalDestinationId = existing.destinationAccountId;

        if (destinationChanging) {
            const amount = Number(existing.currentAmount);

            if (existing.destinationAccountId && amount > 0) {
                await tx.account.update({
                    where: { id: existing.destinationAccountId },
                    data: { balance: { decrement: amount } },
                });
            }

            if (data.destinationAccountId) {
                finalDestinationId = data.destinationAccountId;
                if (amount > 0) {
                    await tx.account.update({
                        where: { id: data.destinationAccountId },
                        data: { balance: { increment: amount } },
                    });
                }
            } else {
                // "Crear cuenta de ahorro automáticamente" (mismo comportamiento que createGoal)
                const savingsAccount = await tx.account.create({
                    data: {
                        name: `Ahorro: ${data.name ?? existing.name}`,
                        type: 'SAVINGS',
                        purpose: 'SAVINGS',
                        balance: amount,
                        profileId: existing.profileId,
                    },
                });
                finalDestinationId = savingsAccount.id;
            }
        }

        return tx.goal.update({
            where: { id },
            data: {
                name: data.name,
                targetAmount: data.targetAmount,
                deadline: data.deadline,
                type: data.type,
                frequency: data.frequency,
                contributionAmount: data.contributionAmount,
                priority: data.priority,
                category: data.category,
                notes: data.notes,
                isPaused: data.isPaused,
                sourceAccountId: data.sourceAccountId,
                destinationAccountId: finalDestinationId,
            },
        });
    });
    revalidatePath('/');
    return serializeGoal(goal);
}

export async function toggleGoalPaused(id: number): Promise<void> {
    const goal = await prisma.goal.findUnique({ where: { id } });
    if (!goal) throw new ErrorDeUsuario('Meta no encontrada');
    await requireOwnership(goal.profileId);
    await prisma.goal.update({
        where: { id },
        data: { isPaused: !goal.isPaused },
    });
    revalidatePath('/');
}

export async function deleteGoal(id: number): Promise<void> {
    const goal = await prisma.goal.findUnique({ where: { id } });
    if (!goal) throw new ErrorDeUsuario('Meta no encontrada');
    await requireOwnership(goal.profileId);
    if (Number(goal.currentAmount) > 0) {
        throw new ErrorDeUsuario('No se puede eliminar una meta con dinero. Usa deleteGoalWithReclaim para reclamar los fondos primero.');
    }
    await prisma.goal.delete({ where: { id } });
    revalidatePath('/');
}

export async function deleteGoalWithReclaim(
    id: number,
    targetAccountId: number,
): Promise<void> {
    await prisma.$transaction(async (tx) => {
        const goal = await tx.goal.findUnique({ where: { id } });
        if (!goal) throw new ErrorDeUsuario('Meta no encontrada');
        await requireOwnership(goal.profileId);

        if (Number(goal.currentAmount) > 0) {
            const targetAccount = await tx.account.findUnique({ where: { id: targetAccountId } });
            if (!targetAccount) throw new ErrorDeUsuario('Cuenta destino no encontrada.');
            if (targetAccount.profileId !== goal.profileId) throw new ErrorDeUsuario('La cuenta destino no pertenece a este perfil.');

            if (goal.destinationAccountId) {
                const savingsAccount = await tx.account.findUnique({ where: { id: goal.destinationAccountId } });
                if (!savingsAccount) throw new ErrorDeUsuario('Cuenta de ahorro no encontrada.');
                if (savingsAccount.profileId !== goal.profileId) throw new ErrorDeUsuario('La cuenta de ahorro no pertenece a este perfil.');

                await tx.account.update({
                    where: { id: goal.destinationAccountId },
                    data: { balance: { decrement: goal.currentAmount } },
                });
            }

            await tx.account.update({
                where: { id: targetAccountId },
                data: { balance: { increment: goal.currentAmount } },
            });
        }

        await tx.goal.delete({ where: { id } });
    });
    revalidatePath('/');
}

export async function handleGoalTransaction(
    goalId: number,
    amount: number,
    type: 'DEPOSIT' | 'WITHDRAW',
    accountId?: number,
    note?: string,
) {
    const goal = await prisma.goal.findUnique({ where: { id: goalId } });
    if (!goal) throw new ErrorDeUsuario('Meta no encontrada');
    await requireOwnership(goal.profileId);
    assertMontoPositivo(amount);

    const updatedGoal = await prisma.$transaction(async (tx) => {
        if (type === 'DEPOSIT') {
            const sourceAccountId = accountId || goal.sourceAccountId;
            if (!sourceAccountId) throw new ErrorDeUsuario('Se requiere una cuenta de origen.');

            const sourceAccount = await tx.account.findUnique({ where: { id: sourceAccountId } });
            if (!sourceAccount) throw new ErrorDeUsuario('Cuenta origen no encontrada.');
            if (sourceAccount.profileId !== goal.profileId) throw new ErrorDeUsuario('La cuenta origen no pertenece a este perfil.');
            if (Number(sourceAccount.balance) < amount) throw new ErrorDeUsuario(mensajeSaldoInsuficiente(sourceAccount.name, Number(sourceAccount.balance)));
            if (sourceAccount.lockDate && new Date(sourceAccount.lockDate) > new Date()) {
                throw new ErrorDeUsuario(`Cuenta bloqueada hasta ${formatEnTimezonaDeNegocio(sourceAccount.lockDate, { day: 'numeric', month: 'long', year: 'numeric' })}`);
            }

            // Resta condicionada (WHERE balance >= amount): la comprobación de
            // arriba da el mensaje con el saldo, pero solo esta cierra la
            // carrera de dos aportes a la vez.
            await decrementAccountBalance(tx, sourceAccountId, amount, sourceAccount.name);

            const destAccountId = goal.destinationAccountId;
            if (destAccountId) {
                const destAccount = await tx.account.findUnique({ where: { id: destAccountId } });
                if (!destAccount) throw new ErrorDeUsuario('Cuenta de ahorro no encontrada.');
                if (destAccount.profileId !== goal.profileId) throw new ErrorDeUsuario('La cuenta de ahorro no pertenece a este perfil.');

                await tx.account.update({
                    where: { id: destAccountId },
                    data: { balance: { increment: amount } },
                });
            }
        } else {
            if (Number(goal.currentAmount) < amount)
                throw new ErrorDeUsuario('No puedes retirar más de lo ahorrado.');

            const destAccountId = accountId;
            if (!destAccountId) throw new ErrorDeUsuario('Debes seleccionar una cuenta de destino.');

            const destAccount = await tx.account.findUnique({ where: { id: destAccountId } });
            if (!destAccount) throw new ErrorDeUsuario('Cuenta destino no encontrada.');
            if (destAccount.profileId !== goal.profileId) throw new ErrorDeUsuario('La cuenta destino no pertenece a este perfil.');
            if (destAccount.lockDate && new Date(destAccount.lockDate) > new Date()) {
                throw new ErrorDeUsuario(`Cuenta bloqueada hasta ${formatEnTimezonaDeNegocio(destAccount.lockDate, { day: 'numeric', month: 'long', year: 'numeric' })}`);
            }

            if (goal.destinationAccountId) {
                const savingsAccount = await tx.account.findUnique({ where: { id: goal.destinationAccountId } });
                if (!savingsAccount) throw new ErrorDeUsuario('Cuenta de ahorro no encontrada.');
                if (savingsAccount.profileId !== goal.profileId) throw new ErrorDeUsuario('La cuenta de ahorro no pertenece a este perfil.');
                if (Number(savingsAccount.balance) < amount) throw new ErrorDeUsuario(mensajeSaldoInsuficiente(savingsAccount.name, Number(savingsAccount.balance)));
                if (savingsAccount.lockDate && new Date(savingsAccount.lockDate) > new Date()) {
                    throw new ErrorDeUsuario(`Cuenta de ahorro bloqueada hasta ${formatEnTimezonaDeNegocio(savingsAccount.lockDate, { day: 'numeric', month: 'long', year: 'numeric' })}`);
                }

                await decrementAccountBalance(tx, goal.destinationAccountId, amount, savingsAccount.name);
            }

            await tx.account.update({
                where: { id: destAccountId },
                data: { balance: { increment: amount } },
            });
        }

        // Registrar transacción
        await tx.goalTransaction.create({
            data: {
                goalId,
                type,
                amount,
                note: note || null,
                accountId: accountId || null,
            },
        });

        // Incremento/decremento en la base, no "lo leído ± monto": con el valor
        // absoluto, dos aportes de $50 a la vez sobre $100 dejaban la meta en
        // $150 mientras las cuentas movían $100.
        if (type === 'DEPOSIT') {
            return tx.goal.update({
                where: { id: goalId },
                data: { currentAmount: { increment: amount } },
            });
        }
        const { count } = await tx.goal.updateMany({
            where: { id: goalId, currentAmount: { gte: amount } },
            data: { currentAmount: { decrement: amount } },
        });
        if (count === 0) throw new ErrorDeUsuario('No puedes retirar más de lo ahorrado.');
        return tx.goal.findUniqueOrThrow({ where: { id: goalId } });
    });

    revalidatePath('/');
    return serializeGoal(updatedGoal);
}

export async function getGoalTransactions(goalId: number) {
    const goal = await prisma.goal.findUnique({ where: { id: goalId } });
    if (!goal) throw new ErrorDeUsuario('Meta no encontrada');
    await requireOwnership(goal.profileId);

    const transactions = await prisma.goalTransaction.findMany({
        where: { goalId },
        orderBy: { createdAt: 'desc' },
    });
    return transactions.map(t => ({
        ...t,
        amount: toNum(t.amount),
    }));
}
