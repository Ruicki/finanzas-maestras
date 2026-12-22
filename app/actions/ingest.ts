'use server'

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { requireOwnership } from '@/lib/auth-utils';
import { ErrorDeUsuario } from '@/lib/error-usuario';
import { validate, decisionSchema, enlaceSchema } from '@/lib/validators/schemas';
import { crearLlave } from '@/lib/ingest/token';
import { decidir, reintentarSinCuenta, type Decision, type Motivo } from '@/lib/ingest/registrar';

export interface MovimientoPorRevisar {
    id: number;
    bank: string;
    last4: string;
    kind: 'GASTO' | 'INGRESO';
    amount: number;
    counterparty: string;
    occurredAt: Date;
    reason: Motivo | null;
    sugerido: { nombre: string; fecha: Date } | null;
    /** Ya se sabe a qué cuenta va: no hace falta preguntarlo. */
    enlazada: boolean;
}

export interface EstadoDeConexion {
    pendientes: MovimientoPorRevisar[];
    fuentes: { id: number; bank: string; last4: string; accountId: number | null; creditCardId: number | null }[];
    llaves: { id: number; name: string; kind: string; createdAt: Date; lastUsedAt: Date | null }[];
}

export async function getEstadoDeConexion(profileId: number): Promise<EstadoDeConexion> {
    await requireOwnership(profileId);

    const [pendientes, fuentes, llaves] = await Promise.all([
        prisma.importedTransaction.findMany({
            where: { profileId, status: 'PENDING' }, orderBy: { occurredAt: 'desc' }, take: 100,
        }),
        prisma.bankSource.findMany({
            where: { profileId }, orderBy: [{ bank: 'asc' }, { last4: 'asc' }],
            select: { id: true, bank: true, last4: true, accountId: true, creditCardId: true },
        }),
        prisma.ingestToken.findMany({
            where: { profileId, revokedAt: null }, orderBy: { createdAt: 'desc' },
            select: { id: true, name: true, kind: true, createdAt: true, lastUsedAt: true },
        }),
    ]);

    const ids = pendientes.flatMap((p) => p.suggestedExpenseId ?? []);
    const sugeridos = ids.length
        ? await prisma.expense.findMany({ where: { id: { in: ids }, profileId }, select: { id: true, name: true, createdAt: true } })
        : [];

    return {
        fuentes, llaves,
        pendientes: pendientes.map((p) => {
            const s = sugeridos.find((g) => g.id === p.suggestedExpenseId);
            return {
                id: p.id, bank: p.bank, last4: p.last4, amount: Number(p.amount), counterparty: p.counterparty,
                kind: p.kind === 'INGRESO' ? 'INGRESO' : 'GASTO',
                occurredAt: p.occurredAt, reason: p.reason as Motivo | null,
                sugerido: s ? { nombre: s.name, fecha: s.createdAt } : null,
                enlazada: fuentes.some((f) => f.bank === p.bank && f.last4 === p.last4),
            };
        }),
    };
}

/** Crea la llave del script de Gmail. Reemplaza a la anterior: solo hay una activa. */
export async function crearLlaveDeGmail(profileId: number): Promise<string> {
    await requireOwnership(profileId);
    await prisma.ingestToken.updateMany({
        where: { profileId, kind: 'SCRIPT', revokedAt: null }, data: { revokedAt: new Date() },
    });
    return crearLlave(profileId, 'SCRIPT', 'Script de Gmail');
}

export async function revocarLlave(id: number): Promise<void> {
    const llave = await prisma.ingestToken.findUnique({ where: { id } });
    if (!llave) throw new ErrorDeUsuario('Conexión no encontrada');
    await requireOwnership(llave.profileId);
    await prisma.ingestToken.update({ where: { id }, data: { revokedAt: new Date() } });
}

/** Devuelve cuántos pendientes más se registraron solos gracias a la decisión. */
export async function decidirMovimiento(id: number, decision: Decision): Promise<number> {
    const v = validate(decisionSchema, decision);
    if (!v.success) throw new ErrorDeUsuario(v.error);
    const imp = await prisma.importedTransaction.findUnique({ where: { id }, select: { profileId: true } });
    if (!imp) throw new ErrorDeUsuario('Movimiento no encontrado');
    await requireOwnership(imp.profileId);

    const extra = await decidir(imp.profileId, id, v.data);
    revalidatePath('/');
    return extra;
}

/** Enlaza una terminación del banco con una cuenta o tarjeta de la app. */
export async function enlazarCuenta(
    profileId: number,
    datos: { bank: string; last4: string; accountId?: number; creditCardId?: number },
): Promise<number> {
    await requireOwnership(profileId);
    const v = validate(enlaceSchema, datos);
    if (!v.success) throw new ErrorDeUsuario(v.error);
    const { bank, last4, accountId, creditCardId } = v.data;

    const propia = accountId
        ? await prisma.account.findFirst({ where: { id: accountId, profileId } })
        : await prisma.creditCard.findFirst({ where: { id: creditCardId, profileId } });
    if (!propia) throw new ErrorDeUsuario('La cuenta o tarjeta no pertenece a este perfil');

    const destino = { accountId: accountId ?? null, creditCardId: accountId ? null : creditCardId ?? null };
    await prisma.bankSource.upsert({
        where: { profileId_bank_last4: { profileId, bank, last4 } },
        create: { profileId, bank, last4, ...destino },
        update: destino,
    });
    const registrados = await reintentarSinCuenta(profileId, bank, last4);
    revalidatePath('/');
    return registrados;
}

export async function desenlazarCuenta(id: number): Promise<void> {
    const fuente = await prisma.bankSource.findUnique({ where: { id } });
    if (!fuente) throw new ErrorDeUsuario('Enlace no encontrado');
    await requireOwnership(fuente.profileId);
    await prisma.bankSource.delete({ where: { id } });
}
