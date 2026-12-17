'use server';

import { getSession } from "@/lib/auth-utils";
import { prisma } from "@/lib/prisma";
import { registrarAuditoria } from '@/lib/auditoria';
import { ErrorDeUsuario } from '@/lib/error-usuario';

/**
 * Exports the entire database to a JSON object.
 * Restricted to ADMIN only.
 */
export async function exportDatabase() {
    const session = await getSession();
    if (!session) throw new ErrorDeUsuario("No autorizado");

    const profile = await prisma.profile.findUnique({ where: { id: session } });
    if (profile?.role !== 'ADMIN') throw new ErrorDeUsuario("Forbidden");

    // Fetch all data in parallel
    const [profiles, salaries, incomes, expenses, accounts, cards, loans, goals, logs] = await Promise.all([
        prisma.profile.findMany({
            select: {
                id: true, name: true, createdAt: true, role: true,
                customDeductions: true, email: true, onboardingSeenAt: true,
                // password y accessCode excluidos a propósito: no hace falta
                // exponer hashes de contraseña ni códigos de invitación en el backup
            },
        }),
        prisma.salary.findMany(),
        prisma.additionalIncome.findMany(),
        prisma.expense.findMany(),
        prisma.account.findMany(),
        prisma.creditCard.findMany(),
        prisma.loan.findMany(),
        prisma.goal.findMany(),
        prisma.auditLog.findMany()
    ]);

    const data = {
        timestamp: new Date().toISOString(),
        version: "1.0",
        stats: {
            profiles: profiles.length,
            records: salaries.length + expenses.length + accounts.length
        },
        data: {
            profiles,
            salaries,
            incomes,
            expenses,
            accounts,
            creditCards: cards,
            loans,
            goals,
            auditLogs: logs
        }
    };

    await registrarAuditoria('SYSTEM_BACKUP', 'Compilación completa de base de datos exportada', session);

    return JSON.stringify(data, null, 2);
}

/**
 * Toggles global maintenance mode.
 * (For now, this implies updating a config in DB or just a mock if Config model doesn't exist)
 * NOTE: Since we don't have a 'Config' model yet, we will create one or use a file.
 * Implementation pending Config model. For now, returns mock success.
 */
export async function toggleMaintenanceMode(enabled: boolean) {
    const session = await getSession();
    if (!session) throw new ErrorDeUsuario("No autorizado");

    const profile = await prisma.profile.findUnique({ where: { id: session } });
    if (profile?.role !== 'ADMIN') throw new ErrorDeUsuario("Forbidden");

    // NOTA: esta funcion todavia NO bloquea el acceso de verdad. No existe un modelo
    // Config ni un chequeo en el middleware que lea este estado -- solo se guarda en el
    // AuditLog. El boton "Modo Mantenimiento" del panel admin hoy es cosmetico.
    await registrarAuditoria('SYSTEM_MAINTENANCE', `Modo mantenimiento ${enabled ? 'ACTIVADO' : 'DESACTIVADO'} (no aplicado aun, ver TODO)`, session);
    return { success: true, mode: enabled };
}
