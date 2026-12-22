import type { ImportedTransaction, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { decrementAccountBalance } from '@/lib/ledger';
import { ErrorDeUsuario } from '@/lib/error-usuario';
import { parseDateOnly, formatDateOnly } from '@/lib/dates';
import { getCurrentCycle, isCyclePaid } from '@/lib/subscription-status';
import { claveDeComercio, interpretarAviso, pareceElMismoNombre, type Aviso, type TipoMovimiento } from './parser';

/**
 * Registra los movimientos que llegan del banco o del celular.
 *
 * Regla de fondo: o el movimiento se entiende entero y se guarda con su efecto
 * en el saldo, o queda en "Por revisar" con el motivo. Aquí no hay sesión: la
 * identidad ya la estableció la llave (lib/ingest/token.ts) o, desde la web,
 * `requireOwnership` en app/actions/ingest.ts.
 */

type Tx = Prisma.TransactionClient;

export type Motivo = 'SIN_CUENTA' | 'SIN_SALDO' | 'CUENTA_BLOQUEADA' | 'POSIBLE_DUPLICADO' | 'SUSCRIPCION' | 'FORMATO_NUEVO';
type Estado = 'PENDING' | 'POSTED' | 'IGNORED' | 'DUPLICATE';

export interface Resultado {
    externalId: string;
    status: Estado;
    reason: string | null;
}

export interface EntradaManual {
    clientId: string;
    tipo: TipoMovimiento;
    monto: number;
    nombre?: string;
    accountId?: number;
    categoryId?: number;
    ocurrio: Date;
}

export interface EntradaAviso extends Aviso {
    externalId: string;
    ocurrio: Date;
}

const DIA_MS = 86_400_000;
/** Las dos copias que manda Banco General salen en el mismo segundo. */
const VENTANA_COPIA_MS = 60_000;

/** Serializa las altas de un mismo perfil: dos envíos a la vez no se duplican. */
async function bloquearPerfil(tx: Tx, profileId: number): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(32001, ${profileId}::int)`;
}

interface Destino {
    accountId: number | null;
    creditCardId: number | null;
}

async function cuentaDelBanco(tx: Tx, profileId: number, bank: string, last4: string): Promise<Destino | null> {
    const fuente = await tx.bankSource.findUnique({ where: { profileId_bank_last4: { profileId, bank, last4 } } });
    return fuente && (fuente.accountId || fuente.creditCardId) ? fuente : null;
}

/** Cuenta propia que recibe una transferencia, si está enlazada. */
async function cuentaPropiaDestino(tx: Tx, profileId: number, destLast4: string | null): Promise<number | null> {
    if (!destLast4) return null;
    const fuente = await tx.bankSource.findFirst({ where: { profileId, last4: destLast4, accountId: { not: null } } });
    return fuente?.accountId ?? null;
}

/** Gasto o ingreso ya guardado que parece ser este mismo movimiento. */
async function buscarYaAnotado(tx: Tx, imp: ImportedTransaction): Promise<{ expenseId?: number } | null> {
    const esManual = imp.bank === 'MANUAL';
    const cerca = {
        gte: new Date(imp.occurredAt.getTime() - 2 * DIA_MS),
        lte: new Date(imp.occurredAt.getTime() + 2 * DIA_MS),
    };
    // Un aviso del banco puede repetir algo anotado a mano, y al revés. Dos
    // avisos del banco (o dos altas a mano) iguales son dos movimientos: dos
    // cafés de $2 son dos cafés.
    const vinculo = esManual
        ? { some: { bank: { not: 'MANUAL' } } }
        : { none: { bank: { not: 'MANUAL' } } };

    if (imp.kind === 'INGRESO') {
        const ingreso = await tx.additionalIncome.findFirst({
            where: { profileId: imp.profileId, amount: imp.amount, date: cerca, imports: vinculo },
        });
        if (ingreso) return {};
        // La entrada de una transferencia entre cuentas propias ya registrada.
        const transferencia = await tx.transfer.findFirst({
            where: { amount: imp.amount, date: cerca, destinationAccount: { profileId: imp.profileId } },
        });
        return transferencia ? {} : null;
    }

    const gasto = await tx.expense.findFirst({
        where: {
            profileId: imp.profileId, amount: imp.amount, isRecurring: false, isProjected: false,
            createdAt: cerca, imports: vinculo,
        },
        orderBy: { createdAt: 'desc' },
    });
    return gasto ? { expenseId: gasto.id } : null;
}

/** Suscripción sin pagar este ciclo a la que parece corresponder el cargo. */
async function buscarSuscripcion(tx: Tx, imp: ImportedTransaction): Promise<number | null> {
    if (imp.kind !== 'GASTO') return null;
    const plantillas = await tx.expense.findMany({
        where: { profileId: imp.profileId, isRecurring: true, isProjected: false },
    });
    const dia = parseDateOnly(formatDateOnly(imp.occurredAt));
    const encontrada = plantillas.find((p) => {
        const ciclo = getCurrentCycle(p, dia);
        if (isCyclePaid(p, ciclo)) return false;
        if (pareceElMismoNombre(p.name, imp.counterparty)) return true;
        const dias = Math.abs(ciclo.getTime() - dia.getTime()) / DIA_MS;
        return Number(p.amount) === Number(imp.amount) && dias <= 3;
    });
    return encontrada?.id ?? null;
}

/** La categoría elegida, o la última que se usó con este mismo comercio. */
async function categoriaPara(tx: Tx, imp: ImportedTransaction): Promise<number | null> {
    if (imp.categoryId) return imp.categoryId;
    if (!imp.merchantKey) return null;
    const anterior = await tx.importedTransaction.findFirst({
        where: {
            profileId: imp.profileId, merchantKey: imp.merchantKey, kind: 'GASTO',
            expense: { categoryId: { not: null } },
        },
        orderBy: { id: 'desc' },
        select: { expense: { select: { categoryId: true } } },
    });
    return anterior?.expense?.categoryId ?? null;
}

/**
 * Crea el movimiento y mueve el saldo. Si no se puede devuelve el motivo sin
 * haber tocado nada: el descuento condicionado va antes que cualquier alta.
 */
async function aplicar(tx: Tx, imp: ImportedTransaction, destino: Destino): Promise<Motivo | null> {
    const monto = Number(imp.amount);
    const cuenta = destino.accountId
        ? await tx.account.findFirst({ where: { id: destino.accountId, profileId: imp.profileId } })
        : null;
    const tarjeta = !cuenta && destino.creditCardId
        ? await tx.creditCard.findFirst({ where: { id: destino.creditCardId, profileId: imp.profileId } })
        : null;
    if (!cuenta && !tarjeta) return 'SIN_CUENTA';

    const registrado = (data: { expenseId?: number; incomeId?: number; transferId?: number }) =>
        tx.importedTransaction.update({ where: { id: imp.id }, data: { status: 'POSTED', reason: null, ...data } });

    if (imp.kind === 'INGRESO') {
        if (!cuenta) return 'SIN_CUENTA';
        await tx.account.update({ where: { id: cuenta.id }, data: { balance: { increment: monto } } });
        const ingreso = await tx.additionalIncome.create({
            data: {
                name: imp.counterparty, amount: monto, type: 'ONE_TIME',
                profileId: imp.profileId, accountId: cuenta.id, date: imp.occurredAt,
            },
        });
        await registrado({ incomeId: ingreso.id });
        return null;
    }

    if (cuenta) {
        if (cuenta.lockDate && cuenta.lockDate > new Date()) return 'CUENTA_BLOQUEADA';
        try {
            await decrementAccountBalance(tx, cuenta.id, monto, cuenta.name);
        } catch (error) {
            if (error instanceof ErrorDeUsuario) return 'SIN_SALDO';
            throw error;
        }

        const propia = await cuentaPropiaDestino(tx, imp.profileId, imp.destLast4);
        if (propia && propia !== cuenta.id) {
            await tx.account.update({ where: { id: propia }, data: { balance: { increment: monto } } });
            const transferencia = await tx.transfer.create({
                data: {
                    amount: monto, sourceAccountId: cuenta.id, destinationAccountId: propia,
                    description: imp.counterparty, date: imp.occurredAt,
                },
            });
            await registrado({ transferId: transferencia.id });
            return null;
        }
    }

    if (tarjeta) await tx.creditCard.update({ where: { id: tarjeta.id }, data: { balance: { increment: monto } } });

    const categoryId = await categoriaPara(tx, imp);
    const categoria = categoryId
        ? await tx.category.findFirst({ where: { id: categoryId, profileId: imp.profileId } })
        : null;
    const gasto = await tx.expense.create({
        data: {
            name: imp.counterparty, amount: monto,
            category: categoria?.name ?? 'Sin categoría', categoryId: categoria?.id,
            profileId: imp.profileId, accountId: cuenta?.id, linkedCardId: tarjeta?.id,
            isRecurring: false, isOneTime: true, createdAt: imp.occurredAt,
        },
    });
    await registrado({ expenseId: gasto.id });
    return null;
}

/** Decide qué hacer con un movimiento recién guardado como pendiente. */
async function resolver(tx: Tx, imp: ImportedTransaction, destinoFijo?: Destino): Promise<Motivo | null> {
    const dejar = async (reason: Motivo, suggestedExpenseId?: number) => {
        await tx.importedTransaction.update({
            where: { id: imp.id },
            data: { reason, suggestedExpenseId: suggestedExpenseId ?? null },
        });
        return reason;
    };

    const anotado = await buscarYaAnotado(tx, imp);
    if (anotado) return dejar('POSIBLE_DUPLICADO', anotado.expenseId);

    const suscripcion = await buscarSuscripcion(tx, imp);
    if (suscripcion) return dejar('SUSCRIPCION', suscripcion);

    const destino = destinoFijo ?? await cuentaDelBanco(tx, imp.profileId, imp.bank, imp.last4);
    if (!destino) return dejar('SIN_CUENTA');

    const motivo = await aplicar(tx, imp, destino);
    return motivo ? dejar(motivo) : null;
}

async function yaRecibido(tx: Tx, profileId: number, externalId: string): Promise<Resultado | null> {
    const previo = await tx.importedTransaction.findUnique({ where: { profileId_externalId: { profileId, externalId } } });
    return previo ? { externalId, status: previo.status as Estado, reason: previo.reason } : null;
}

export async function registrarAviso(profileId: number, entrada: EntradaAviso): Promise<Resultado> {
    const { externalId, ocurrio } = entrada;
    const leido = interpretarAviso(entrada);
    if (leido.resultado === 'IGNORAR') return { externalId, status: 'IGNORED', reason: leido.motivo };

    return prisma.$transaction(async (tx): Promise<Resultado> => {
        await bloquearPerfil(tx, profileId);
        const previo = await yaRecibido(tx, profileId, externalId);
        if (previo) return previo;

        const conocido = leido.resultado === 'MOVIMIENTO';
        const contraparte = conocido ? leido.contraparte : leido.texto;
        const base = {
            profileId, externalId, bank: leido.banco, kind: leido.tipo, amount: leido.monto,
            counterparty: contraparte, last4: leido.terminacion, occurredAt: ocurrio,
            merchantKey: conocido ? claveDeComercio(contraparte) : '',
            reference: conocido ? leido.referencia : null,
            destLast4: conocido ? leido.destino?.terminacion || null : null,
        };

        if (!conocido) {
            await tx.importedTransaction.create({ data: { ...base, status: 'PENDING', reason: 'FORMATO_NUEVO' } });
            return { externalId, status: 'PENDING', reason: 'FORMATO_NUEVO' };
        }

        let repetido = false;
        if (base.reference) {
            repetido = await tx.importedTransaction.count({
                where: { profileId, bank: base.bank, reference: base.reference },
            }) > 0;
        } else if (leido.llegaDoble) {
            // Llegan de a dos: con una cantidad impar ya guardada, esta es la
            // pareja de la última. Con cantidad par, es otra operación igual.
            const iguales = await tx.importedTransaction.count({
                where: {
                    profileId, bank: base.bank, amount: base.amount, counterparty: base.counterparty, last4: base.last4,
                    occurredAt: {
                        gte: new Date(ocurrio.getTime() - VENTANA_COPIA_MS),
                        lte: new Date(ocurrio.getTime() + VENTANA_COPIA_MS),
                    },
                },
            });
            repetido = iguales % 2 === 1;
        }
        if (repetido) {
            await tx.importedTransaction.create({ data: { ...base, status: 'DUPLICATE' } });
            return { externalId, status: 'DUPLICATE', reason: null };
        }

        const imp = await tx.importedTransaction.create({ data: { ...base, status: 'PENDING' } });
        const motivo = await resolver(tx, imp);
        return { externalId, status: motivo ? 'PENDING' : 'POSTED', reason: motivo };
    });
}

export async function registrarManual(profileId: number, e: EntradaManual): Promise<Resultado> {
    const externalId = `manual:${e.clientId}`;
    const nombre = e.nombre?.trim() || (e.tipo === 'GASTO' ? 'Gasto rápido' : 'Ingreso rápido');

    return prisma.$transaction(async (tx): Promise<Resultado> => {
        await bloquearPerfil(tx, profileId);
        const previo = await yaRecibido(tx, profileId, externalId);
        if (previo) return previo;

        const cuenta = await tx.account.findFirst({
            where: e.accountId ? { id: e.accountId, profileId } : { profileId, isDefault: true },
        });
        const categoria = e.categoryId
            ? await tx.category.findFirst({ where: { id: e.categoryId, profileId } })
            : null;

        const imp = await tx.importedTransaction.create({
            data: {
                profileId, externalId, bank: 'MANUAL', kind: e.tipo, amount: e.monto, counterparty: nombre,
                merchantKey: e.nombre?.trim() ? claveDeComercio(nombre) : '', occurredAt: e.ocurrio,
                categoryId: categoria?.id, status: 'PENDING',
            },
        });
        const motivo = await resolver(tx, imp, { accountId: cuenta?.id ?? null, creditCardId: null });
        return { externalId, status: motivo ? 'PENDING' : 'POSTED', reason: motivo };
    });
}

// ─── Decisiones de la persona desde "Por revisar" ───────────────────────────

export interface Decision {
    accion: 'REGISTRAR' | 'ENLAZAR' | 'SUSCRIPCION' | 'IGNORAR';
    tipo?: TipoMovimiento;
    accountId?: number;
    creditCardId?: number;
    categoryId?: number;
    nombre?: string;
}

const MENSAJES: Partial<Record<Motivo, string>> = {
    SIN_CUENTA: 'Elige una de tus cuentas o tarjetas (un ingreso necesita una cuenta)',
    SIN_SALDO: 'El saldo de esa cuenta en la app no alcanza. Corrígelo desde Cuentas y vuelve a intentarlo.',
    CUENTA_BLOQUEADA: 'Esa cuenta está bloqueada',
};

/** Aplica la decisión. Devuelve cuántos pendientes más se registraron solos. */
export async function decidir(profileId: number, importId: number, d: Decision): Promise<number> {
    const enlazada = await prisma.$transaction(async (tx) => {
        await bloquearPerfil(tx, profileId);
        let imp = await tx.importedTransaction.findFirst({ where: { id: importId, profileId } });
        if (!imp) throw new ErrorDeUsuario('Movimiento no encontrado');
        if (imp.status !== 'PENDING') throw new ErrorDeUsuario('Este movimiento ya se resolvió');

        if (d.accion === 'IGNORAR') {
            await tx.importedTransaction.update({ where: { id: imp.id }, data: { status: 'IGNORED' } });
            return null;
        }

        const sugerido = imp.suggestedExpenseId
            ? await tx.expense.findFirst({ where: { id: imp.suggestedExpenseId, profileId } })
            : null;

        if (d.accion === 'ENLAZAR') {
            // Ya estaba anotado: el saldo ya se movió, solo queda el vínculo.
            await tx.importedTransaction.update({
                where: { id: imp.id },
                data: { status: 'POSTED', reason: null, expenseId: sugerido && !sugerido.isRecurring ? sugerido.id : null },
            });
            return null;
        }

        const plantilla = d.accion === 'SUSCRIPCION' ? sugerido : null;
        if (d.accion === 'SUSCRIPCION' && !plantilla?.isRecurring) throw new ErrorDeUsuario('Suscripción no encontrada');

        if (d.categoryId && !await tx.category.findFirst({ where: { id: d.categoryId, profileId } })) {
            throw new ErrorDeUsuario('La categoría no pertenece a este perfil');
        }
        const nombre = plantilla?.name ?? d.nombre?.trim();
        imp = await tx.importedTransaction.update({
            where: { id: imp.id },
            data: {
                kind: d.tipo ?? imp.kind,
                categoryId: d.categoryId ?? plantilla?.categoryId ?? imp.categoryId,
                ...(nombre ? { counterparty: nombre } : {}),
            },
        });

        const elegido: Destino | null = d.accountId || d.creditCardId
            ? { accountId: d.accountId ?? null, creditCardId: d.accountId ? null : d.creditCardId ?? null }
            : null;
        const yaEnlazada = await cuentaDelBanco(tx, profileId, imp.bank, imp.last4);
        const destino = elegido
            ?? yaEnlazada
            ?? (plantilla ? { accountId: plantilla.accountId, creditCardId: plantilla.linkedCardId } : null);
        if (!destino) throw new ErrorDeUsuario(MENSAJES.SIN_CUENTA!);

        const motivo = await aplicar(tx, imp, destino);
        // Lanzar deshace la transacción entera, incluidos los cambios de arriba.
        if (motivo) throw new ErrorDeUsuario(MENSAJES[motivo] ?? 'No se pudo registrar');

        if (plantilla) {
            const dia = parseDateOnly(formatDateOnly(imp.occurredAt));
            const ciclo = getCurrentCycle(plantilla, dia);
            await tx.expense.update({
                where: { id: plantilla.id },
                data: {
                    lastPaidAt: dia, failedCycle: null,
                    lastPaidCycle: new Date(Date.UTC(ciclo.getFullYear(), ciclo.getMonth(), ciclo.getDate(), 12)),
                },
            });
        }

        // Se recuerda la cuenta para los próximos avisos, sin pisar un enlace
        // que ya exista por una excepción puntual.
        if (!elegido || yaEnlazada || imp.bank === 'MANUAL') return null;
        const clave = { profileId, bank: imp.bank, last4: imp.last4 };
        await tx.bankSource.create({ data: { ...clave, ...elegido } });
        return clave;
    });

    return enlazada ? reintentarSinCuenta(profileId, enlazada.bank, enlazada.last4) : 0;
}

/** Al enlazar una cuenta, registra lo que estaba esperando por ella. */
export async function reintentarSinCuenta(profileId: number, bank: string, last4: string): Promise<number> {
    const espera = await prisma.importedTransaction.findMany({
        where: { profileId, bank, last4, status: 'PENDING', reason: 'SIN_CUENTA' },
        orderBy: { occurredAt: 'asc' },
        select: { id: true },
    });
    let registrados = 0;
    for (const { id } of espera) {
        const motivo = await prisma.$transaction(async (tx) => {
            await bloquearPerfil(tx, profileId);
            const imp = await tx.importedTransaction.findFirst({ where: { id, status: 'PENDING' } });
            return imp ? resolver(tx, imp) : 'SIN_CUENTA';
        });
        if (!motivo) registrados++;
    }
    return registrados;
}
