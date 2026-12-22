import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { checkRateLimit } from '@/lib/rate-limit';
import { reportError } from '@/lib/logger';
import { validate, ingestSchema } from '@/lib/validators/schemas';
import { perfilDeLaLlave } from '@/lib/ingest/token';
import { registrarAviso, registrarManual, type Resultado } from '@/lib/ingest/registrar';

/** Margen para el reloj del teléfono y para un aviso que se adelantó a la conexión. */
const MARGEN_MS = 15 * 60_000;

/**
 * Entrada de movimientos automáticos (script de Gmail, notificaciones del
 * celular) y de altas rápidas hechas sin conexión. Reenviar lo mismo no
 * duplica: cada elemento trae su `externalId` o `clientId`.
 */
export async function POST(request: Request) {
    try {
        const llave = await perfilDeLaLlave(request);
        if (!llave) {
            // Solo se cuentan los intentos fallidos: el script llama cada 5 minutos.
            const limite = await checkRateLimit('ingest');
            return NextResponse.json(
                { error: 'Llave inválida o revocada' },
                { status: limite.allowed ? 401 : 429 },
            );
        }

        const body: unknown = await request.json().catch(() => null);
        const validacion = validate(ingestSchema, body);
        if (!validacion.success) return NextResponse.json({ error: validacion.error }, { status: 400 });

        const ahora = Date.now();
        const items = [...validacion.data.items].sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));
        const results: Resultado[] = [];

        for (const item of items) {
            const instante = Date.parse(item.occurredAt);
            const ocurrio = new Date(instante > ahora + MARGEN_MS ? ahora : instante);

            if (item.type === 'manual') {
                results.push(await registrarManual(llave.profileId, {
                    clientId: item.clientId, tipo: item.kind, monto: item.amount, nombre: item.name,
                    accountId: item.accountId, categoryId: item.categoryId, ocurrio,
                }));
            } else if (instante < llave.createdAt.getTime() - MARGEN_MS) {
                // El saldo de la app ya incluye lo anterior a la conexión.
                results.push({ externalId: item.externalId, status: 'IGNORED', reason: 'Anterior a la conexión' });
            } else {
                results.push(await registrarAviso(llave.profileId, {
                    externalId: item.externalId, canal: item.channel, remitente: item.sender,
                    titulo: item.title, texto: item.text, ocurrio,
                }));
            }
        }

        revalidatePath('/');
        return NextResponse.json({ results });
    } catch (error) {
        reportError(error, { accion: 'recibir movimientos' });
        return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
    }
}
