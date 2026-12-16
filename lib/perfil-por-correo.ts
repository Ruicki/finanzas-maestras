import { prisma } from '@/lib/prisma';
import { normalizarCorreo } from '@/lib/email';

/**
 * Busca el perfil de un correo sin distinguir mayúsculas.
 *
 * Los perfiles nuevos se guardan en minúsculas, pero los ya registrados
 * pueden tener mayúsculas: primero se prueba la coincidencia exacta (así, si
 * hubiera dos perfiles que solo difieren en mayúsculas, cada uno sigue
 * entrando con lo que escribió al registrarse) y después sin distinguir.
 */
export async function buscarPerfilPorCorreo(correo: string) {
    const exacto = correo.trim();
    const porExacto = await prisma.profile.findUnique({ where: { email: exacto } });
    if (porExacto) return porExacto;
    return prisma.profile.findFirst({
        where: { email: { equals: normalizarCorreo(correo), mode: 'insensitive' } },
        orderBy: { id: 'asc' },
    });
}

/** ¿Hay otro perfil (distinto de `exceptoId`) con este correo, sin distinguir mayúsculas? */
export async function correoEnUso(correo: string, exceptoId?: number): Promise<boolean> {
    const otro = await prisma.profile.findFirst({
        where: {
            email: { equals: normalizarCorreo(correo), mode: 'insensitive' },
            ...(exceptoId !== undefined ? { id: { not: exceptoId } } : {}),
        },
        select: { id: true },
    });
    return otro !== null;
}
