import { createHash, randomBytes } from 'crypto';
import { prisma } from '@/lib/prisma';

const PREFIJO = 'fmi_';

/** 256 bits al azar: no se puede adivinar, así que basta un hash sin sal. */
function hashDeLlave(llave: string): string {
    return createHash('sha256').update(llave).digest('hex');
}

/** Crea la llave y la devuelve en claro. Es la única vez que se puede ver. */
export async function crearLlave(profileId: number, kind: 'SCRIPT' | 'DEVICE', name: string): Promise<string> {
    const llave = PREFIJO + randomBytes(32).toString('base64url');
    await prisma.ingestToken.create({ data: { profileId, kind, name: name.slice(0, 100), tokenHash: hashDeLlave(llave) } });
    return llave;
}

export interface LlaveValida {
    profileId: number;
    createdAt: Date;
}

/** Perfil dueño de la llave que viene en `Authorization`, o null si no vale. */
export async function perfilDeLaLlave(request: Request): Promise<LlaveValida | null> {
    const cabecera = request.headers.get('authorization');
    if (!cabecera?.startsWith(`Bearer ${PREFIJO}`)) return null;

    const registro = await prisma.ingestToken.findUnique({
        where: { tokenHash: hashDeLlave(cabecera.slice('Bearer '.length)) },
    });
    if (!registro || registro.revokedAt) return null;

    await prisma.ingestToken.update({ where: { id: registro.id }, data: { lastUsedAt: new Date() } });
    return { profileId: registro.profileId, createdAt: registro.createdAt };
}
