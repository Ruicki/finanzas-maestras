'use server'

import { prisma } from '@/lib/prisma';
import { assertEnteroOpcionalEnRango, assertMontoPositivo } from '@/lib/montos';
import { Account } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { toNum } from './serializers';
import { reportError } from '@/lib/logger';
import { requireOwnership } from '@/lib/auth-utils';
import { decrementAccountBalance, decrementCreditCardBalance, mensajeSaldoInsuficiente } from '@/lib/ledger';
import { businessToday, businessMonthKey, parseDateOnly, formatEnTimezonaDeNegocio, errorDeFechaDeMovimiento } from '@/lib/dates';
import { getCurrentCycle, getMostRecentDueDate, isCyclePaid } from '@/lib/subscription-status';
import { ErrorDeUsuario } from '@/lib/error-usuario';
import { assertLargoMaximo, LARGO } from '@/lib/textos';
import { formatMoney } from '@/lib/utils';

// ─── EXPENSES ──────────────────────────────────────────────────────────────

type ClientePrisma = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/**
 * El nombre de categoría que se guarda en el gasto.
 *
 * `Expense.category` es texto y `Expense.categoryId` la relación: dos sitios
 * para el mismo dato. Hasta ahora el cliente mandaba los dos y nadie comprobaba
 * que dijeran lo mismo, así que podían separarse desde el primer momento.
 *
 * Ahora el texto lo deriva el servidor de la relación, y pasa a ser un espejo,
 * no una segunda opinión. De paso se comprueba que la categoría sea del perfil:
 * `categoryId` venía del cliente y llegaba a la base de datos sin mirarlo, que
 * es la misma puerta que ya cerramos en cuentas y tarjetas.
 *
 * `textoDeRespaldo` solo se usa cuando el gasto va sin categoría.
 */
async function resolverNombreCategoria(
    tx: ClientePrisma,
    categoryId: number | null | undefined,
    profileId: number,
    textoDeRespaldo?: string,
): Promise<string> {
    if (categoryId == null) return textoDeRespaldo?.trim() || 'Sin categoría';

    const categoria = await tx.category.findUnique({ where: { id: categoryId } });
    if (!categoria) throw new ErrorDeUsuario('Categoría no encontrada');
    if (categoria.profileId !== profileId) {
        throw new ErrorDeUsuario('La categoría no pertenece a este perfil');
    }
    return categoria.name;
}

/**
 * Evita crear/convertir una suscripción que ya existe con otro nombre
 * casi idéntico (mismo texto, espacios o mayúsculas aparte).
 *
 * Reportado en vivo por el usuario: terminó con dos plantillas "Intenet de
 * Casa" independientes (mismo monto, mismo día de cobro) — una con cobro
 * automático y marcada "Pagado", la otra manual y "Pendiente". Nada las
 * relacionaba entre sí: el cron y "Marcar pagado" cobran cada plantilla por
 * su cuenta, así que las dos pueden cobrarse de verdad por separado sin que
 * nada lo detecte — ahí está el riesgo real de doble cobro, no en que una
 * sola acción cree dos filas (se auditó el código entero: no lo hace).
 *
 * `excluirId` es el propio gasto al editarlo (no debe chocar consigo mismo).
 */
async function verificarSuscripcionDuplicada(
    tx: ClientePrisma,
    profileId: number,
    nombre: string,
    excluirId?: number,
): Promise<void> {
    const nombreNormalizado = nombre.trim().toLowerCase();
    if (!nombreNormalizado) return;

    const existentes = await tx.expense.findMany({
        where: { profileId, isRecurring: true, id: excluirId ? { not: excluirId } : undefined },
        select: { id: true, name: true },
    });
    const duplicada = existentes.find((e) => e.name.trim().toLowerCase() === nombreNormalizado);
    if (duplicada) {
        throw new ErrorDeUsuario(
            `Ya tienes una suscripción llamada "${duplicada.name}". Edita esa en vez de crear otra — ` +
            `si de verdad son dos servicios distintos, usa un nombre que las diferencie (ej. "Internet — Casa" vs "Internet — Oficina").`,
        );
    }
}

export interface CreateExpenseInput {
    name: string;
    amount: number;
    /**
     * Solo se usa si el gasto va sin `categoryId`. Con categoría, el nombre lo
     * pone el servidor a partir de la relación.
     */
    category: string;
    profileId: number;
    dueDate?: number | null;
    graceDays?: number | null;
    isRecurring?: boolean;
    isOneTime?: boolean;
    recurrenceType?: string;
    /** Solo aplica si isRecurring: false = el cron no lo cobra solo, el usuario lo paga a mano. */
    autoCharge?: boolean;
    paymentMethod?: string;
    linkedCardId?: number | null;
    accountId?: number | null;
    categoryId?: number;
    date?: Date | string;
    isProjected?: boolean;
}

export async function createExpense(data: CreateExpenseInput) {
    assertLargoMaximo(data.name, 'El nombre', LARGO.nombreDeGasto);
    assertLargoMaximo(data.category, 'La categoría', LARGO.nombre);
    await requireOwnership(data.profileId);
    // Antes sin comprobación: un monto negativo sumaba dinero a la cuenta.
    assertMontoPositivo(data.amount);
    const errorDeFecha = errorDeFechaDeMovimiento(data.date);
    if (errorDeFecha) throw new ErrorDeUsuario(errorDeFecha);
    assertEnteroOpcionalEnRango(data.graceDays, 0, 60, 'Los días de gracia deben ser un número entero entre 0 y 60');
    const isProjected = data.isProjected ?? false;
    // La plantilla de una suscripción/gasto recurrente es solo una definición
    // ("esto se cobra el día X de cada ciclo"): no es ella misma un cobro, así
    // que crearla no debe mover dinero ni validar fondos todavía — eso lo hace
    // el cobro real de cada ciclo (el cron `processRecurringExpenses` o
    // `markSubscriptionPaid`), igual que con una proyección.
    const esPlantillaRecurrente = !isProjected && (data.isRecurring ?? true);

    if (!isProjected) {
        if (data.accountId) {
            const account = await prisma.account.findUnique({ where: { id: data.accountId } });
            if (!account) throw new ErrorDeUsuario('Cuenta no encontrada');
            if (account.profileId !== data.profileId) throw new ErrorDeUsuario('La cuenta no pertenece a este perfil');
            if (!esPlantillaRecurrente) {
                if (account.lockDate && new Date(account.lockDate) > new Date()) {
                    throw new ErrorDeUsuario(`Cuenta bloqueada hasta ${formatEnTimezonaDeNegocio(account.lockDate, { day: 'numeric', month: 'long', year: 'numeric' })}`);
                }
                if (Number(account.balance) < data.amount) {
                    throw new ErrorDeUsuario(mensajeSaldoInsuficiente(account.name, Number(account.balance)));
                }
            }
        }
        if (data.linkedCardId) {
            const card = await prisma.creditCard.findUnique({ where: { id: data.linkedCardId } });
            if (!card) throw new ErrorDeUsuario('Tarjeta no encontrada');
            if (card.profileId !== data.profileId) throw new ErrorDeUsuario('La tarjeta no pertenece a este perfil');
        }
    }

    try {
        const expense = await prisma.$transaction(async (tx) => {
            if (esPlantillaRecurrente) {
                await verificarSuscripcionDuplicada(tx, data.profileId, data.name);
            }

            const created = await tx.expense.create({
                data: {
                    name: data.name,
                    amount: data.amount,
                    category: await resolverNombreCategoria(
                        tx, data.categoryId, data.profileId, data.category,
                    ),
                    profileId: data.profileId,
                    dueDate: data.dueDate,
                    graceDays: data.graceDays,
                    isRecurring: data.isRecurring ?? true,
                    isOneTime: data.isOneTime ?? false,
                    recurrenceType: data.recurrenceType ?? 'MONTHLY',
                    autoCharge: data.autoCharge ?? true,
                    paymentMethod: data.paymentMethod,
                    linkedCardId: data.linkedCardId,
                    accountId: data.accountId,
                    categoryId: data.categoryId,
                    createdAt: data.date ? new Date(data.date) : undefined,
                    isProjected,
                },
            });

            if (!isProjected && !esPlantillaRecurrente) {
                if (data.linkedCardId) {
                    await tx.creditCard.update({
                        where: { id: data.linkedCardId },
                        data: { balance: { increment: data.amount } },
                    });
                }

                if (data.accountId) {
                    await decrementAccountBalance(tx, data.accountId, data.amount);
                }
            }

            return created;
        });

        revalidatePath('/');
        return { ...expense, amount: toNum(expense.amount) };
    } catch (error) {
        reportError(error, { accion: 'crear gasto', profileId: data.profileId });
        throw error;
    }
}

export async function updateExpense(id: number, data: Partial<CreateExpenseInput>) {
    assertLargoMaximo(data.name, 'El nombre', LARGO.nombreDeGasto);
    assertLargoMaximo(data.category, 'La categoría', LARGO.nombre);
    const oldExpense = await prisma.expense.findUnique({ where: { id } });
    if (!oldExpense) throw new ErrorDeUsuario('Gasto no encontrado');
    await requireOwnership(oldExpense.profileId);
    if (data.amount !== undefined) assertMontoPositivo(data.amount);
    const errorDeFecha = errorDeFechaDeMovimiento(data.date);
    if (errorDeFecha) throw new ErrorDeUsuario(errorDeFecha);
    assertEnteroOpcionalEnRango(data.graceDays, 0, 60, 'Los días de gracia deben ser un número entero entre 0 y 60');

    const newAmount = data.amount !== undefined ? data.amount : Number(oldExpense.amount);
    const newAccountId = data.accountId !== undefined ? data.accountId : oldExpense.accountId;
    const newCardId = data.linkedCardId !== undefined ? data.linkedCardId : oldExpense.linkedCardId;
    const newIsRecurring = data.isRecurring !== undefined ? data.isRecurring : oldExpense.isRecurring;

    // Un gasto todavía proyectado nunca movió dinero real, así que editarlo
    // (monto, cuenta, etc.) tampoco debe mover ni validar fondos — eso pasa
    // recién al confirmarlo con confirmExpense(). Una plantilla recurrente
    // (suscripción) tampoco mueve dinero nunca por sí misma — ver
    // createExpense — así que editarla (monto, cuenta, etc.) no revierte ni
    // aplica ningún movimiento real; solo cambia la definición para el
    // próximo cobro de ciclo.
    const vieneDeMoverDinero = !oldExpense.isProjected && !oldExpense.isRecurring;
    const vaAMoverDinero = !oldExpense.isProjected && !newIsRecurring;

    if (data.accountId !== undefined && data.accountId !== null) {
        const account = await prisma.account.findUnique({ where: { id: data.accountId } });
        if (!account) throw new ErrorDeUsuario('Cuenta no encontrada');
        if (account.profileId !== oldExpense.profileId) throw new ErrorDeUsuario('La cuenta no pertenece a este perfil');
        if (vaAMoverDinero && account.lockDate && new Date(account.lockDate) > new Date()) {
            throw new ErrorDeUsuario(`Cuenta bloqueada hasta ${formatEnTimezonaDeNegocio(account.lockDate, { day: 'numeric', month: 'long', year: 'numeric' })}`);
        }
    }
    if (data.linkedCardId !== undefined && data.linkedCardId !== null) {
        const card = await prisma.creditCard.findUnique({ where: { id: data.linkedCardId } });
        if (!card) throw new ErrorDeUsuario('Tarjeta no encontrada');
        if (card.profileId !== oldExpense.profileId) throw new ErrorDeUsuario('La tarjeta no pertenece a este perfil');
    }

    if (vaAMoverDinero && newAccountId) {
        const targetAccount = await prisma.account.findUnique({ where: { id: newAccountId } });
        if (!targetAccount) throw new ErrorDeUsuario('Cuenta no encontrada');
        // Si es la misma cuenta que ya tenía Y el estado viejo ya había
        // tomado ese dinero, primero se revierte el monto viejo (igual que
        // hace la transacción de abajo) antes de aplicar el nuevo.
        const projectedBalance =
            Number(targetAccount.balance) +
            (vieneDeMoverDinero && oldExpense.accountId === newAccountId ? Number(oldExpense.amount) : 0) -
            newAmount;
        if (projectedBalance < 0) {
            throw new ErrorDeUsuario(mensajeSaldoInsuficiente(targetAccount.name, Number(targetAccount.balance)));
        }
    }

    const nuevoNombre = data.name ?? oldExpense.name;

    try {
        await prisma.$transaction(async (tx) => {
            // Mismo chequeo que createExpense, aquí porque una edición puede
            // convertir un gasto normal en recurrente, o renombrar una
            // plantilla ya recurrente, y terminar chocando con otra que ya
            // existe — el caso real reportado por el usuario.
            if (newIsRecurring) {
                await verificarSuscripcionDuplicada(tx, oldExpense.profileId, nuevoNombre, id);
            }

            if (vieneDeMoverDinero) {
                // Revertir impacto anterior
                if (oldExpense.accountId) {
                    await tx.account.update({
                        where: { id: oldExpense.accountId },
                        data: { balance: { increment: oldExpense.amount } },
                    });
                }
                if (oldExpense.linkedCardId) {
                    // Mismo motivo que en deleteExpense: revertir el cargo viejo
                    // no puede dejar la tarjeta en negativo.
                    await decrementCreditCardBalance(
                        tx,
                        oldExpense.linkedCardId,
                        Number(oldExpense.amount),
                        `No se puede editar "${oldExpense.name}": el cargo de ${formatMoney(Number(oldExpense.amount))} a la tarjeta ya fue pagado, así que no queda saldo que revertir.`,
                    );
                }
            }

            if (vaAMoverDinero) {
                if (newAccountId) {
                    await decrementAccountBalance(tx, newAccountId, newAmount);
                }
                if (newCardId) {
                    await tx.creditCard.update({
                        where: { id: newCardId },
                        data: { balance: { increment: newAmount } },
                    });
                }
            }

            // `undefined` en Prisma significa "no lo toques". Si la edición no
            // menciona la categoría, se queda la que hubiera; si la menciona, el
            // texto se rehace desde la relación para que no se separen.
            const nuevaCategoria = data.categoryId === undefined
                ? undefined
                : await resolverNombreCategoria(
                      tx, data.categoryId, oldExpense.profileId, data.category,
                  );

            await tx.expense.update({
                where: { id },
                data: {
                    name: data.name,
                    amount: newAmount,
                    category: nuevaCategoria,
                    dueDate: data.dueDate,
                    graceDays: data.graceDays,
                    isRecurring: data.isRecurring,
                    isOneTime: data.isOneTime,
                    recurrenceType: data.recurrenceType,
                    autoCharge: data.autoCharge,
                    paymentMethod: data.paymentMethod,
                    linkedCardId: newCardId,
                    accountId: newAccountId,
                    categoryId: data.categoryId,
                    createdAt: data.date ? new Date(data.date) : undefined,
                },
            });
        });

        revalidatePath('/');
    } catch (error) {
        reportError(error, { accion: 'actualizar gasto', profileId: oldExpense.profileId, targetId: id });
        throw error;
    }
}

export async function deleteExpense(id: number): Promise<void> {
    try {
        await prisma.$transaction(async (tx) => {
            const expense = await tx.expense.findUnique({ where: { id } });
            if (!expense) throw new ErrorDeUsuario('Gasto no encontrado');
            await requireOwnership(expense.profileId);

            // Si nunca se confirmó, nunca movió dinero real: no hay nada que revertir.
            // Tampoco si es una plantilla recurrente (suscripción): la plantilla en sí
            // nunca mueve dinero — ver createExpense —, solo lo hace el cobro real de
            // cada ciclo (ese sí queda como su propia fila, con isRecurring: false).
            if (!expense.isProjected && !expense.isRecurring) {
                if (expense.accountId) {
                    await tx.account.update({
                        where: { id: expense.accountId },
                        data: { balance: { increment: expense.amount } },
                    });
                }
                if (expense.linkedCardId) {
                    // Con guard, no con un decrement crudo: si el cargo ya se
                    // pago, el saldo de la tarjeta no alcanza para revertirlo y
                    // un decrement lo dejaria en negativo — deuda fantasma que
                    // el patrimonio neto resta y dinero que se pierde sin aviso.
                    await decrementCreditCardBalance(
                        tx,
                        expense.linkedCardId,
                        Number(expense.amount),
                        `No se puede borrar "${expense.name}": el cargo de ${formatMoney(Number(expense.amount))} a la tarjeta ya fue pagado, así que no queda saldo que revertir. Si el pago fue un error, corrigelo desde la tarjeta y vuelve a intentarlo.`,
                    );
                }
            }

            await tx.expense.delete({ where: { id } });
        });

        revalidatePath('/');
    } catch (error) {
        reportError(error, { accion: 'borrar gasto', targetId: id });
        throw error;
    }
}

/**
 * Convierte un gasto proyectado (planeado a futuro, sin impacto real en el saldo)
 * en un gasto real: valida fondos igual que createExpense y recién ahí descuenta
 * la cuenta/tarjeta vinculada. Es el único camino para "materializar" una proyección.
 */
export async function confirmExpense(id: number) {
    const expense = await prisma.expense.findUnique({ where: { id } });
    if (!expense) throw new ErrorDeUsuario('Gasto no encontrado');
    await requireOwnership(expense.profileId);
    if (!expense.isProjected) throw new ErrorDeUsuario('Este gasto ya está confirmado');

    if (expense.accountId) {
        const account = await prisma.account.findUnique({ where: { id: expense.accountId } });
        if (!account) throw new ErrorDeUsuario('Cuenta no encontrada');
        if (account.lockDate && new Date(account.lockDate) > new Date()) {
            throw new ErrorDeUsuario(`Cuenta bloqueada hasta ${formatEnTimezonaDeNegocio(account.lockDate, { day: 'numeric', month: 'long', year: 'numeric' })}`);
        }
    }

    try {
        await prisma.$transaction(async (tx) => {
            // Guardia atómica: si dos confirmaciones del mismo gasto llegan casi
            // simultáneas (doble clic), solo una logra pasar isProjected de true a
            // false — la otra ve count=0 y se detiene antes de mover dinero dos veces.
            const { count } = await tx.expense.updateMany({
                where: { id, isProjected: true },
                data: { isProjected: false, confirmedAt: new Date() },
            });
            if (count === 0) throw new ErrorDeUsuario('Este gasto ya fue confirmado');

            if (expense.linkedCardId) {
                await tx.creditCard.update({
                    where: { id: expense.linkedCardId },
                    data: { balance: { increment: expense.amount } },
                });
            }
            if (expense.accountId) {
                await decrementAccountBalance(tx, expense.accountId, Number(expense.amount));
            }
        });

        revalidatePath('/');
    } catch (error) {
        reportError(error, { accion: 'confirmar gasto proyectado', profileId: expense.profileId, targetId: id });
        throw error;
    }
}

// ─── RECURRING EXPENSES PROCESSING ──────────────────────────────────────────

export interface ProcessRecurringResult {
    processed: number;
    created: number;
    errors: string[];
}

/** Un ciclo se guarda a mediodia UTC, igual que el resto de fechas de negocio. */
function toStoredDate(cycle: Date): Date {
    const month = String(cycle.getMonth() + 1).padStart(2, '0');
    const day = String(cycle.getDate()).padStart(2, '0');
    return parseDateOnly(`${cycle.getFullYear()}-${month}-${day}`);
}

/**
 * Processes all recurring expenses that are due today.
 * This function should be called daily via a cron job or manually.
 *
 * Logic:
 * - Finds all expenses where isRecurring = true AND isOneTime = false
 *   AND autoCharge = true (el usuario eligio debito directo, no pago manual)
 * - For each expense with a dueDate, checks if today is the due date
 *   (dueDate se recorta al ultimo dia del mes si el mes es mas corto, ej. 31 en febrero)
 * - Si el usuario ya lo marco "Pagado" este mes (lastPaidAt), NO se cobra de nuevo:
 *   se asume que ya lo pago manualmente y el cron no debe duplicar el cargo.
 * - Si se procesa automaticamente, se marca lastPaidAt = hoy para que el estado
 *   Pagado/Pendiente en la UI quede sincronizado con el cobro real.
 */
export async function processRecurringExpenses(): Promise<ProcessRecurringResult> {
    // "Hoy" siempre en la timezone de negocio (Panamá), no en la del proceso
    // que ejecuta el cron (Vercel corre en UTC) — si no, cerca de la
    // medianoche el cron cobra con hasta ~1 día de adelanto/atraso respecto
    // al calendario real del usuario.
    const today = businessToday();

    const result: ProcessRecurringResult = {
        processed: 0,
        created: 0,
        errors: [],
    };

    try {
        // Find all recurring expenses that are not one-time
        const recurringExpenses = await prisma.expense.findMany({
            where: {
                isRecurring: true,
                isOneTime: false,
                dueDate: { not: null },
                isProjected: false,
                autoCharge: true,
            },
            include: {
                account: true,
            },
        });

        for (const expense of recurringExpenses) {
            result.processed++;

            // Se cobra el dia del ciclo. Si ese dia fallo (sin fondos o cuenta
            // bloqueada), se reintenta a diario hasta que llegue el ciclo siguiente.
            const cycle = getMostRecentDueDate(expense, today);
            const dueToday = cycle.getMonth() === today.getMonth()
                && cycle.getFullYear() === today.getFullYear()
                && cycle.getDate() === today.getDate();
            const retry = expense.failedCycle !== null
                && businessMonthKey(expense.failedCycle) === businessMonthKey(toStoredDate(cycle));

            if ((dueToday || retry) && !isCyclePaid(expense, cycle)) {
                const markFailed = () => prisma.expense.update({
                    where: { id: expense.id },
                    data: { failedCycle: toStoredDate(cycle) },
                });
                try {
                    // Check if account is locked
                    if (expense.account?.lockDate && new Date(expense.account.lockDate) > today) {
                        result.errors.push(`Cuenta bloqueada para gasto "${expense.name}"`);
                        await markFailed();
                        continue;
                    }

                    // No dejar la cuenta en negativo por un cobro automático
                    if (expense.account && Number(expense.account.balance) < Number(expense.amount)) {
                        result.errors.push(`Fondos insuficientes en "${expense.account.name}" para cobrar "${expense.name}"`);
                        await markFailed();
                        continue;
                    }

                    // Idempotency: check if already processed today
                    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
                    const todayEnd = new Date(todayStart.getTime() + 86400000);
                    const alreadyProcessed = await prisma.expense.findFirst({
                        where: {
                            profileId: expense.profileId,
                            name: expense.name,
                            amount: expense.amount,
                            isOneTime: true,
                            isRecurring: false,
                            createdAt: { gte: todayStart, lt: todayEnd },
                        },
                    });
                    if (alreadyProcessed) continue;

                    const cobrado = await prisma.$transaction(async (tx) => {
                        // Primero, marcar el ciclo como pagado con la condición en
                        // el WHERE (comprobar y marcar en una sola sentencia). Con
                        // leer y luego escribir, dos ejecuciones del cron a la vez
                        // veían las dos "sin pagar" y cobraban dos veces de la
                        // cuenta. Postgres bloquea la fila y la segunda ya no
                        // cumple la condición. Los ciclos se guardan a mediodía UTC,
                        // así que "pagado este ciclo" es "desde el día 1 del mes
                        // del ciclo a las 00:00 UTC".
                        const inicioDelCiclo = new Date(Date.UTC(cycle.getFullYear(), cycle.getMonth(), 1));
                        const marcado = await tx.expense.updateMany({
                            where: {
                                id: expense.id,
                                OR: [
                                    { lastPaidCycle: null },
                                    { lastPaidCycle: { lt: inicioDelCiclo } },
                                ],
                            },
                            data: { lastPaidAt: today, lastPaidCycle: toStoredDate(cycle), failedCycle: null },
                        });
                        if (marcado.count === 0) return false;

                        // Create new expense entry (copy of the recurring template)
                        await tx.expense.create({
                            data: {
                                name: expense.name,
                                amount: expense.amount,
                                category: expense.category,
                                profileId: expense.profileId,
                                dueDate: expense.dueDate,
                                isRecurring: false,
                                isOneTime: true,
                                paymentMethod: expense.paymentMethod,
                                linkedCardId: expense.linkedCardId,
                                accountId: expense.accountId,
                                categoryId: expense.categoryId,
                                createdAt: today,
                            },
                        });

                        // Resta condicionada (WHERE balance >= monto): la
                        // comprobación de fondos de arriba no cubre un gasto que
                        // el usuario haga mientras corre el cron. Si no alcanza,
                        // la transacción entera se deshace (también la marca de
                        // ciclo pagado) y el ciclo queda como fallido abajo.
                        if (expense.accountId) {
                            await decrementAccountBalance(tx, expense.accountId, Number(expense.amount), expense.account?.name);
                        }

                        // Add to credit card balance if linked
                        if (expense.linkedCardId) {
                            await tx.creditCard.update({
                                where: { id: expense.linkedCardId },
                                data: { balance: { increment: expense.amount } },
                            });
                        }

                        // El estado Pagado/Pendiente de la UI ya quedó sincronizado
                        // arriba, al marcar el ciclo.
                        return true;
                    });

                    if (cobrado) result.created++;
                } catch (error) {
                    result.errors.push(`Error procesando gasto "${expense.name}": ${error}`);
                    // Como cuando faltan fondos: queda pendiente y se reintenta
                    // a diario hasta el ciclo siguiente.
                    await markFailed().catch(() => undefined);
                }
            }
        }

        revalidatePath('/');
    } catch (error) {
        result.errors.push(`Error general: ${error}`);
    }

    return result;
}

// ─── SUBSCRIPTION STATUS ─────────────────────────────────────────────────────

/**
 * Marca una suscripción como pagada — y lo hace de verdad: descuenta la
 * cuenta/tarjeta vinculada y crea el gasto real, igual que hace
 * processRecurringExpenses cuando cobra sola una de débito directo.
 *
 * Antes esto solo tocaba lastPaidAt: la tarjeta mostraba "Pagado" y un monto
 * tachado como si hubiera salido dinero, pero no existía ningún gasto en
 * ningún lado —ni en Gastos, ni en Análisis, ni en el saldo de la cuenta—.
 * Es el camino que usa el pago manual (autoCharge: false): el usuario paga
 * aparte y esto registra esa salida de dinero real.
 *
 * Si ya se marcó pagada este ciclo, no se vuelve a cobrar (mismo criterio de
 * ciclo que usa el cron, isPaidThisCycle).
 */
export async function markSubscriptionPaid(expenseId: number): Promise<void> {
    const template = await prisma.expense.findUnique({ where: { id: expenseId } });
    if (!template) throw new ErrorDeUsuario('Gasto no encontrado');
    if (!template.isRecurring) throw new ErrorDeUsuario('Este gasto no es una suscripción');
    await requireOwnership(template.profileId);

    const today = businessToday();
    const cycle = getCurrentCycle(template, today);
    if (isCyclePaid(template, cycle)) {
        throw new ErrorDeUsuario('Esta suscripción ya está marcada como pagada este ciclo');
    }

    const amount = Number(template.amount);

    let account: Account | null = null;
    if (template.accountId) {
        account = await prisma.account.findUnique({ where: { id: template.accountId } });
        if (!account) throw new ErrorDeUsuario('Cuenta no encontrada');
        if (account.lockDate && new Date(account.lockDate) > today) {
            throw new ErrorDeUsuario(`Cuenta bloqueada hasta ${formatEnTimezonaDeNegocio(account.lockDate, { day: 'numeric', month: 'long', year: 'numeric' })}`);
        }
        if (Number(account.balance) < amount) {
            throw new ErrorDeUsuario(mensajeSaldoInsuficiente(account.name, Number(account.balance)));
        }
    }

    await prisma.$transaction(async (tx) => {
        if (template.accountId && account) {
            await decrementAccountBalance(tx, template.accountId, amount, account.name);
        }
        if (template.linkedCardId) {
            await tx.creditCard.update({
                where: { id: template.linkedCardId },
                data: { balance: { increment: amount } },
            });
        }

        await tx.expense.create({
            data: {
                name: template.name,
                amount,
                category: template.category,
                categoryId: template.categoryId,
                isRecurring: false,
                isOneTime: true,
                paymentMethod: template.paymentMethod,
                linkedCardId: template.linkedCardId,
                accountId: template.accountId,
                profileId: template.profileId,
                createdAt: today,
            },
        });

        await tx.expense.update({
            where: { id: expenseId },
            data: { lastPaidAt: today, lastPaidCycle: toStoredDate(cycle), failedCycle: null },
        });
    });

    revalidatePath('/');
}

/**
 * Deshace un pago marcado a mano: revierte la cuenta/tarjeta y borra el gasto
 * real que creó markSubscriptionPaid, no solo la fecha.
 *
 * El gasto a revertir se identifica por nombre + monto + mismo ciclo (mes de
 * negocio) — mismo criterio, con la misma limitación conocida, que ya usa el
 * cron (processRecurringExpenses) para no duplicar un cobro: si hay dos
 * suscripciones con nombre y monto idénticos cobradas el mismo mes, podría
 * elegir la que no es. No hay forma de distinguirlas sin una relación directa
 * en el esquema.
 */
export async function markSubscriptionUnpaid(expenseId: number): Promise<void> {
    const template = await prisma.expense.findUnique({ where: { id: expenseId } });
    if (!template) throw new ErrorDeUsuario('Gasto no encontrado');
    if (!template.isRecurring) throw new ErrorDeUsuario('Este gasto no es una suscripción');
    await requireOwnership(template.profileId);

    const cycle = getCurrentCycle(template, businessToday());
    if (!isCyclePaid(template, cycle) || !template.lastPaidAt) return;

    // Al deshacer, queda cubierto hasta el ciclo anterior al que se deshace.
    const beforeCycle = new Date(cycle.getFullYear(), cycle.getMonth(), cycle.getDate() - 1);
    const previousCycle = toStoredDate(getMostRecentDueDate(template, beforeCycle));
    const paidMonth = businessMonthKey(template.lastPaidAt);
    const candidatas = await prisma.expense.findMany({
        where: {
            profileId: template.profileId,
            name: template.name,
            amount: template.amount,
            isRecurring: false,
            isOneTime: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
    });
    const copiaReal = candidatas.find(e => businessMonthKey(e.createdAt) === paidMonth);

    await prisma.$transaction(async (tx) => {
        if (copiaReal) {
            if (copiaReal.accountId) {
                await tx.account.update({
                    where: { id: copiaReal.accountId },
                    data: { balance: { increment: copiaReal.amount } },
                });
            }
            if (copiaReal.linkedCardId) {
                await decrementCreditCardBalance(
                    tx, copiaReal.linkedCardId, Number(copiaReal.amount),
                    `No se puede revertir "${copiaReal.name}": el cargo a la tarjeta ya fue pagado, así que no queda saldo que revertir.`,
                );
            }
            await tx.expense.delete({ where: { id: copiaReal.id } });
        }

        await tx.expense.update({
            where: { id: expenseId },
            data: { lastPaidAt: null, lastPaidCycle: previousCycle },
        });
    });

    revalidatePath('/');
}
