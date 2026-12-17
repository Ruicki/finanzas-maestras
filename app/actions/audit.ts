'use server';

import { prisma } from '@/lib/prisma';
import { reportError } from '@/lib/logger';
import { getSession } from '@/lib/auth-utils';
import { registrarAuditoria } from '@/lib/auditoria';

/**
 * Se conserva por compatibilidad, pero el servidor ya usa `registrarAuditoria`
 * (lib/auditoria.ts). Al ser una acción exportada desde 'use server', el
 * navegador podía invocarla: cualquier usuario con sesión escribía entradas
 * falsas, de cualquier largo, en el registro de auditoría. Ahora solo un
 * administrador puede, y los textos se recortan.
 */
export async function logAction(action: string, details?: string, targetId?: number) {
    try {
        const actorId = await getSession();
        if (!actorId) return;
        const actor = await prisma.profile.findUnique({ where: { id: actorId }, select: { role: true } });
        if (actor?.role !== 'ADMIN') return;
    } catch (error) {
        reportError(error, { accion: 'comprobar permisos de auditoria' });
        return;
    }
    await registrarAuditoria(action, details, targetId);
}

/** Máximo de entradas que devuelve `getAuditLogs`. */
const MAX_ENTRADAS_AUDITORIA = 200;

export async function getAuditLogs(limit = 50) {
    const session = await getSession();
    if (!session) return [];

    // Verificar Admin (esto asume que ya verificaste sesión, pero doble check es bueno)
    const actor = await prisma.profile.findUnique({ where: { id: session } });
    if (actor?.role !== 'ADMIN') return [];

    const logs = await prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: Math.min(Math.max(1, Math.trunc(Number(limit)) || 50), MAX_ENTRADAS_AUDITORIA),
    });

    // Serializar fechas
    return logs.map(log => ({
        ...log,
        createdAt: log.createdAt.toISOString()
    }));
}
