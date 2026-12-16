import { prisma } from '@/lib/prisma';
import { reportError } from '@/lib/logger';
import { getSession } from '@/lib/auth-utils';

/** Largo máximo de la acción y del detalle de una entrada de auditoría. */
export const MAX_ACCION = 64;
export const MAX_DETALLE = 1000;

/** Recorta un texto de auditoría a `max` caracteres. */
export function recortarTexto(texto: string | undefined, max: number): string | undefined {
    if (texto == null) return undefined;
    return texto.length > max ? texto.slice(0, max - 1) + '…' : texto;
}

/**
 * Escribe una entrada en el registro de auditoría con el usuario REAL de la
 * sesión como actor (si hay impersonación, el admin). Nunca lanza: auditar no
 * debe interrumpir la operación que se está auditando.
 *
 * Vive fuera de `app/actions` a propósito: lo que se exporta desde un archivo
 * 'use server' es una acción que el navegador puede invocar, y el registro de
 * auditoría no debe poder escribirlo cualquiera con sesión.
 */
export async function registrarAuditoria(action: string, details?: string, targetId?: number): Promise<void> {
    try {
        const actorId = await getSession();
        if (!actorId) return; // Anomalía: acción sin sesión

        await prisma.auditLog.create({
            data: {
                action: recortarTexto(action, MAX_ACCION) ?? '',
                details: recortarTexto(details, MAX_DETALLE),
                actorId,
                targetId,
            },
        });
    } catch (error) {
        reportError(error, { accion: 'escribir en el registro de auditoria' });
    }
}
