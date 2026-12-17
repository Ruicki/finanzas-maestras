'use server'

import { prisma } from "@/lib/prisma";
import { assertMontoNoNegativo, assertMontoPositivo, assertOpcionalEnRango, assertEnteroOpcionalEnRango, MONTO_MAXIMO } from '@/lib/montos';
import { Account } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { toNum, toNumOrNull } from './budget/serializers';
import { requireOwnership } from '@/lib/auth-utils';
import { decrementAccountBalance, decrementLoanBalance, mensajeSaldoInsuficiente } from '@/lib/ledger';
import { businessToday, businessMonthKey, errorDeFechaDeMovimiento, formatEnTimezonaDeNegocio } from '@/lib/dates';
import { interesMensualDelPrestamo } from '@/lib/debts';
import { ErrorDeUsuario } from '@/lib/error-usuario';
import { assertLargoMaximo, LARGO } from '@/lib/textos';
import { formatMoney } from '@/lib/utils';

export type CreateLoanInput = {
    name: string;
    lender: string;
    type: string;
    totalAmount: number;
    currentBalance: number;
    interestRate?: number;
    termMonths?: number;
    monthlyPayment?: number;
    paymentDay?: number;
    isAutomatic: boolean;
    profileId: number;
    startDate?: Date;
}

// Solo montos y tasas: el loanSchema de lib/validators no se puede usar tal
// cual porque exige prestamista y plazo > 0, y un préstamo de un amigo sin
// interés se guarda legítimamente con plazo 0 y sin prestamista.
function validarMontosDePrestamo(data: Partial<CreateLoanInput>) {
    if (data.totalAmount !== undefined) assertMontoPositivo(data.totalAmount, 'El monto del préstamo debe ser mayor a cero');
    if (data.currentBalance !== undefined) assertMontoNoNegativo(data.currentBalance, 'El saldo del préstamo no puede ser negativo');
    // Tope = columna Decimal(6,2). No 100: un préstamo informal al 10 % mensual
    // se guarda como 120 % anual y es legítimo.
    assertOpcionalEnRango(data.interestRate, 0, 9999.99, 'La tasa de interés no puede ser negativa');
    assertOpcionalEnRango(data.monthlyPayment, 0, MONTO_MAXIMO, 'La cuota mensual no puede ser negativa');
    assertEnteroOpcionalEnRango(data.paymentDay, 1, 31, 'El día de pago debe ser un día entre 1 y 31');
    // 0 = sin plazo fijo (préstamo informal). 1200 meses = 100 años.
    assertEnteroOpcionalEnRango(data.termMonths, 0, 1200, 'El plazo debe ser un número entero de meses, entre 0 y 1200');
}

export async function createLoan(data: CreateLoanInput) {
    assertLargoMaximo(data.name, 'El nombre', LARGO.nombre);
    assertLargoMaximo(data.lender, 'El prestamista', LARGO.nombre);
    await requireOwnership(data.profileId);
    validarMontosDePrestamo({ ...data, interestRate: data.interestRate || 0, monthlyPayment: data.monthlyPayment || 0 });
    const errorDeFecha = errorDeFechaDeMovimiento(data.startDate);
    if (errorDeFecha) throw new ErrorDeUsuario(errorDeFecha.replace('La fecha', 'La fecha de inicio'));
    const loan = await prisma.loan.create({
        data: {
            name: data.name,
            lender: data.lender,
            type: data.type,
            totalAmount: data.totalAmount,
            currentBalance: data.currentBalance,
            interestRate: data.interestRate || 0,
            termMonths: data.termMonths || 0,
            monthlyPayment: data.monthlyPayment || 0,
            paymentDay: data.paymentDay || 15,
            isAutomatic: data.isAutomatic || false,
            profileId: data.profileId,
            startDate: data.startDate || new Date()
        }
    });

    revalidatePath('/');
    return {
        ...loan,
        totalAmount: toNum(loan.totalAmount),
        currentBalance: toNum(loan.currentBalance),
        interestRate: toNumOrNull(loan.interestRate),
        monthlyPayment: toNumOrNull(loan.monthlyPayment),
    };
}

export async function updateLoan(id: number, data: Partial<CreateLoanInput>) {
    assertLargoMaximo(data.name, 'El nombre', LARGO.nombre);
    assertLargoMaximo(data.lender, 'El prestamista', LARGO.nombre);
    const existing = await prisma.loan.findUnique({ where: { id } });
    if (!existing) throw new ErrorDeUsuario('Préstamo no encontrado');
    await requireOwnership(existing.profileId);
    validarMontosDePrestamo(data);

    await prisma.loan.update({
        where: { id },
        data: {
            name: data.name,
            lender: data.lender,
            type: data.type,
            totalAmount: data.totalAmount,
            currentBalance: data.currentBalance,
            interestRate: data.interestRate,
            termMonths: data.termMonths,
            monthlyPayment: data.monthlyPayment,
            paymentDay: data.paymentDay,
            isAutomatic: data.isAutomatic,
        }
    });
    revalidatePath('/');
}

/**
 * Corrige el saldo de un préstamo a mano, sin pasar por payLoan.
 *
 * payLoan es la única vía para bajar currentBalance, pero es un pago real e
 * inmediato (descuenta cuenta y registra un gasto si hay cuenta de origen).
 * No sirve para el caso "el saldo no coincide con lo que dice el banco" —
 * mismo patrón que adjustAccountBalance en app/actions/budget/accounts.ts.
 */
export async function adjustLoanBalance(
    loanId: number,
    newBalance: number,
    reason: string,
) {
    assertMontoNoNegativo(newBalance, 'El saldo no puede ser negativo');
    assertLargoMaximo(reason, 'El motivo', LARGO.notas);

    await prisma.$transaction(async (tx) => {
        const loan = await tx.loan.findUnique({ where: { id: loanId } });
        if (!loan) throw new ErrorDeUsuario('Préstamo no encontrado');
        await requireOwnership(loan.profileId);

        const oldBalance = Number(loan.currentBalance);

        await tx.loan.update({
            where: { id: loanId },
            data: { currentBalance: newBalance },
        });

        await tx.auditLog.create({
            data: {
                action: 'LOAN_BALANCE_ADJUSTMENT',
                details: reason || 'Sin razón especificada',
                targetId: loanId,
                profileId: loan.profileId,
                oldBalance,
                newBalance,
            },
        });
    });

    revalidatePath('/');
}

export async function deleteLoan(id: number) {
    const loan = await prisma.loan.findUnique({ where: { id } });
    if (!loan) throw new ErrorDeUsuario('Préstamo no encontrado');
    await requireOwnership(loan.profileId);
    await prisma.loan.delete({ where: { id } });
    revalidatePath('/');
}

export async function payLoan(loanId: number, amount: number, sourceAccountId?: number | null) {
    assertMontoPositivo(amount, "El monto debe ser positivo");

    const loan = await prisma.loan.findUnique({ where: { id: loanId } });
    if (!loan) throw new ErrorDeUsuario("Préstamo no encontrado");
    await requireOwnership(loan.profileId);

    if (amount > Number(loan.currentBalance)) {
        throw new ErrorDeUsuario(`El pago excede la deuda actual (${formatMoney(Number(loan.currentBalance))})`);
    }

    let account: Account | null = null;
    if (sourceAccountId) {
        account = await prisma.account.findUnique({ where: { id: sourceAccountId } });
        if (!account) throw new ErrorDeUsuario("Cuenta no encontrada");
        if (account.profileId !== loan.profileId) throw new ErrorDeUsuario("La cuenta no pertenece a este perfil");
        if (account.lockDate && new Date(account.lockDate) > new Date()) {
            throw new ErrorDeUsuario(`Cuenta bloqueada hasta ${formatEnTimezonaDeNegocio(account.lockDate, { day: 'numeric', month: 'long', year: 'numeric' })}`);
        }
        if (Number(account.balance) < amount) throw new ErrorDeUsuario(mensajeSaldoInsuficiente(account.name, Number(account.balance)));
    }

    await prisma.$transaction(async (tx) => {
        // 1. Deducir de la cuenta de origen (SI EXISTE) — UPDATE condicionado para
        // cerrar la carrera de dos pagos concurrentes sobre el mismo saldo.
        if (sourceAccountId && account) {
            await decrementAccountBalance(tx, sourceAccountId, amount, account.name);
        }

        // 2. Reducir el saldo del préstamo, igual de condicionado
        await decrementLoanBalance(tx, loanId, amount);
        const updatedLoan = await tx.loan.findUniqueOrThrow({ where: { id: loanId } });

        // 3. Registrar el pago en la categoría "Deudas" — SIEMPRE, con o sin
        // cuenta de origen. Antes solo se registraba si había cuenta, así que
        // un pago "externo" (sin cuenta, ej. efectivo pagado aparte) no dejaba
        // ningún rastro: no había forma de ver el historial de pagos de un
        // préstamo ni analizarlo junto al resto de los gastos.
        let debtCategory = await tx.category.findFirst({
            where: { profileId: loan.profileId, name: "Deudas" }
        });

        if (!debtCategory) {
            debtCategory = await tx.category.create({
                data: {
                    name: "Deudas",
                    icon: "Ban",
                    color: "text-red-500",
                    type: "FIXED",
                    profileId: loan.profileId
                }
            });
        }

        await tx.expense.create({
            data: {
                name: `Pago Préstamo: ${loan.name}`,
                amount: amount,
                category: "Deudas",
                categoryId: debtCategory.id,
                isRecurring: false,
                isOneTime: true,
                isDebtSettlement: true,
                loanId: loan.id,
                paymentMethod: sourceAccountId ? "TRANSFER" : "CASH",
                profileId: loan.profileId,
                accountId: sourceAccountId || null
            }
        });

        // 5. Si el saldo llega a 0 (o menos), marcarlo pagado — NUNCA borrarlo.
        // Antes se eliminaba el préstamo entero, lo que hacía su historial de
        // pagos inaccesible para siempre (getLoanPayments exige que el préstamo
        // exista) justo en el momento en que más importa: cuando se terminó de
        // pagar. Ahora se conserva marcado, y la pestaña de Deudas lo muestra
        // en una sección aparte de "pagados" en vez de en la lista activa.
        if (Number(updatedLoan.currentBalance) <= 0.01) {
            await tx.loan.update({ where: { id: loanId }, data: { paidOffAt: new Date() } });
        }
    });

    revalidatePath('/');
}

// ─── INTERÉS AUTOMÁTICO ─────────────────────────────────────────────────────

export interface ProcessLoanInterestResult {
    processed: number;
    applied: number;
    errors: string[];
}

function isInterestAppliedThisCycle(lastInterestAppliedAt: Date | null, today: Date): boolean {
    if (!lastInterestAppliedAt) return false;
    return businessMonthKey(lastInterestAppliedAt) === businessMonthKey(today);
}

/**
 * Aplica el interés mensual (interestRate se interpreta como tasa ANUAL,
 * igual que en lib/financial-engine.ts) al saldo de cada préstamo, el día
 * de pago del préstamo (mismo campo paymentDay que ya usa el cron de gastos
 * recurrentes, recortado al último día del mes si es más corto).
 *
 * No depende de si el usuario pagó ese mes o no: el interés se acumula sobre
 * el saldo pendiente igual que en un préstamo real, y los pagos (payLoan)
 * siguen restando directamente del saldo por separado.
 */
export async function processLoanInterest(): Promise<ProcessLoanInterestResult> {
    // Mismo fix de timezone que processRecurringExpenses: "hoy" en Panamá, no
    // en la timezone del servidor del cron.
    const today = businessToday();
    const currentDay = today.getDate();
    const daysInCurrentMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    // `lastInterestAppliedAt` se guarda como `today` (mediodía UTC del día de
    // Panamá), así que "aplicado este mes" es "desde el día 1 a las 00:00 UTC".
    const inicioDelMes = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));

    const result: ProcessLoanInterestResult = { processed: 0, applied: 0, errors: [] };

    try {
        const loans = await prisma.loan.findMany({
            where: {
                paymentDay: { not: null },
                interestRate: { gt: 0 },
                currentBalance: { gt: 0 },
            },
        });

        for (const loan of loans) {
            result.processed++;

            const effectiveDay = Math.min(loan.paymentDay!, daysInCurrentMonth);
            if (effectiveDay !== currentDay) continue;
            if (isInterestAppliedThisCycle(loan.lastInterestAppliedAt, today)) continue;

            try {
                const monthlyInterest = interesMensualDelPrestamo(Number(loan.currentBalance), Number(loan.interestRate));
                if (monthlyInterest <= 0) continue;

                const aplicado = await prisma.$transaction(async (tx) => {
                    // Comprobar y marcar en la misma sentencia: con leer y luego
                    // escribir, dos ejecuciones a la vez (un reintento del cron,
                    // o la acción invocada directamente) veían las dos "sin
                    // aplicar" y cobraban el interés dos veces. Postgres bloquea
                    // la fila y la segunda ya no cumple la condición.
                    const marcado = await tx.loan.updateMany({
                        where: {
                            id: loan.id,
                            OR: [
                                { lastInterestAppliedAt: null },
                                { lastInterestAppliedAt: { lt: inicioDelMes } },
                            ],
                        },
                        data: {
                            currentBalance: { increment: monthlyInterest },
                            lastInterestAppliedAt: today,
                        },
                    });
                    if (marcado.count === 0) return false;
                    const updated = await tx.loan.findUniqueOrThrow({ where: { id: loan.id } });

                    await tx.auditLog.create({
                        data: {
                            action: 'LOAN_INTEREST_ACCRUED',
                            details: `Interés mensual de "${loan.name}": +${formatMoney(monthlyInterest)}`,
                            targetId: loan.id,
                            profileId: loan.profileId,
                            oldBalance: loan.currentBalance,
                            newBalance: updated.currentBalance,
                        },
                    });
                    return true;
                });

                if (aplicado) result.applied++;
            } catch (error) {
                result.errors.push(`Error aplicando interés a "${loan.name}": ${error}`);
            }
        }

        revalidatePath('/');
    } catch (error) {
        result.errors.push(`Error general: ${error}`);
    }

    return result;
}

// ─── HISTORIAL DE PAGOS ─────────────────────────────────────────────────────

export interface PagoDePrestamo {
    id: number;
    amount: number;
    createdAt: Date;
    accountName: string | null;
}

/**
 * Los pagos reales de un préstamo, más recientes primero.
 *
 * Antes no existía ninguna vista de esto: el usuario no tenía forma de
 * comprobar si ya había pagado una cuota antes de volver a pagarla, y llegó
 * a pagar la misma deuda dos veces por esto mismo.
 */
export async function getLoanPayments(loanId: number): Promise<PagoDePrestamo[]> {
    const loan = await prisma.loan.findUnique({ where: { id: loanId } });
    if (!loan) throw new ErrorDeUsuario('Préstamo no encontrado');
    await requireOwnership(loan.profileId);

    const pagos = await prisma.expense.findMany({
        where: { loanId, isDebtSettlement: true },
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
 * Deshace un pago de préstamo ya registrado: devuelve el monto al saldo del
 * préstamo (y lo reabre si ya estaba marcado pagado), devuelve el dinero a la
 * cuenta de origen (si lo hubo) y borra el gasto. Para cuando el usuario se
 * equivocó de monto o de préstamo — antes no había ninguna forma de corregir
 * esto desde la app.
 *
 * El único caso en que el préstamo puede no existir ya es un dato de antes de
 * este cambio (payLoan solía BORRAR el préstamo al llegar a $0, no solo
 * marcarlo pagado) — para esos pagos huérfanos no hay saldo al que devolver
 * el dinero, así que se rechaza en vez de adivinar.
 */
export async function deleteLoanPayment(expenseId: number): Promise<void> {
    const expense = await prisma.expense.findUnique({ where: { id: expenseId } });
    if (!expense) throw new ErrorDeUsuario('Pago no encontrado');
    if (!expense.isDebtSettlement || !expense.loanId) {
        throw new ErrorDeUsuario('Este gasto no es un pago de préstamo registrado por la app');
    }
    await requireOwnership(expense.profileId);

    const loan = await prisma.loan.findUnique({ where: { id: expense.loanId } });
    if (!loan) {
        throw new ErrorDeUsuario('No se puede deshacer: este préstamo ya no existe. Si fue un error, crea el préstamo de nuevo con el saldo correcto.');
    }

    const amount = toNum(expense.amount);

    await prisma.$transaction(async (tx) => {
        const updatedLoan = await tx.loan.update({
            where: { id: loan.id },
            data: {
                currentBalance: { increment: amount },
                // Si este pago era el que lo había dejado en $0, deshacerlo lo
                // vuelve a dejar con saldo pendiente: ya no está "pagado".
                paidOffAt: loan.paidOffAt ? null : undefined,
            },
        });

        if (expense.accountId) {
            await tx.account.update({
                where: { id: expense.accountId },
                data: { balance: { increment: amount } },
            });
        }

        await tx.auditLog.create({
            data: {
                action: 'LOAN_PAYMENT_DELETED',
                details: `Pago de ${formatMoney(amount)} a "${loan.name}" eliminado y revertido`,
                targetId: loan.id,
                profileId: loan.profileId,
                oldBalance: loan.currentBalance,
                newBalance: updatedLoan.currentBalance,
            },
        });

        await tx.expense.delete({ where: { id: expenseId } });
    });

    revalidatePath('/');
}
