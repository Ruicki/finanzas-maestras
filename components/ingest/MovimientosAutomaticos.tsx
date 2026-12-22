'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChevronRight, Inbox, Link2 } from 'lucide-react';
import { getEstadoDeConexion, type EstadoDeConexion } from '@/app/actions/ingest';
import ModalShell from '@/components/ui/ModalShell';
import { btnSecondary, cardInteractive, skeleton } from '@/components/ui/styles';
import type { ProfileWithData } from '@/types';
import ConectarBancosModal from './ConectarBancosModal';
import PorRevisarItem from './PorRevisarItem';

interface MovimientosAutomaticosProps {
    profile: ProfileWithData;
    onUpdate: () => Promise<void>;
    /** Fuera del inicio solo aparece si hay algo que revisar. */
    soloPendientes: boolean;
}

/** Franja del inicio: lo que falta por revisar y el acceso a la conexión. */
export default function MovimientosAutomaticos({ profile, onUpdate, soloPendientes }: MovimientosAutomaticosProps) {
    const [estado, setEstado] = useState<EstadoDeConexion | null>(null);
    const [abierto, setAbierto] = useState<'revisar' | 'conectar' | null>(null);
    const [fallo, setFallo] = useState(false);
    const profileId = profile.id;

    const cargar = useCallback(async () => {
        try {
            setEstado(await getEstadoDeConexion(profileId));
        } catch (error) {
            // Es un añadido del inicio: si falla, el resto del panel sigue.
            console.error('No se pudo cargar la conexión con los bancos:', error);
            setFallo(true);
        }
    }, [profileId]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- carga de datos del servidor al montar
        void cargar();
    }, [cargar]);

    const refrescar = async () => {
        await Promise.all([cargar(), onUpdate()]);
    };

    if (!estado) {
        // Reserva el sitio para que la página no salte al llegar los datos.
        return soloPendientes || fallo ? null : <div role="status" aria-label="Cargando movimientos del banco" className={`${skeleton} h-[78px]`} />;
    }
    if (soloPendientes && estado.pendientes.length === 0 && abierto === null) return null;

    const cuentas = { accounts: profile.accounts ?? [], creditCards: profile.creditCards ?? [] };
    const n = estado.pendientes.length;
    const conectado = estado.llaves.length > 0;
    const Icono = n > 0 ? Inbox : Link2;

    return (
        <>
            <button type="button" onClick={() => setAbierto(n > 0 ? 'revisar' : 'conectar')}
                className={`${cardInteractive} w-full flex items-center gap-3 p-4 text-left`}>
                <span className={`inline-flex items-center justify-center size-11 shrink-0 rounded-2xl ${n > 0 ? 'bg-indigo-600 text-white dark:bg-zinc-50 dark:text-zinc-900' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'}`}>
                    <Icono className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="flex-1 min-w-0">
                    <span className="block font-bold text-zinc-900 dark:text-white">
                        {n > 0 ? `${n} ${n === 1 ? 'movimiento' : 'movimientos'} por revisar` : conectado ? 'Bancos conectados' : 'Conecta tus bancos'}
                    </span>
                    <span className="block text-sm text-zinc-600 dark:text-zinc-300">
                        {n > 0 ? 'Confírmalos para que entren en tus cuentas.' : conectado ? 'Todo al día. Toca para ver la conexión.' : 'Tus compras y Yappys se anotan solos, sin dar tus claves.'}
                    </span>
                </span>
                <ChevronRight className="w-5 h-5 shrink-0 text-zinc-600 dark:text-zinc-300" aria-hidden="true" />
            </button>

            {abierto === 'revisar' && (
                <ModalShell
                    onClose={() => setAbierto(null)}
                    title="Por revisar"
                    subtitle={n > 0 ? 'Ninguno de estos ha cambiado tus saldos todavía.' : undefined}
                    footer={<button type="button" onClick={() => setAbierto('conectar')} className={`${btnSecondary} w-full`}>Cuentas y conexión</button>}
                >
                    {n > 0 ? (
                        <ul className="space-y-3">
                            {estado.pendientes.map((m) => (
                                <PorRevisarItem key={m.id} movimiento={m} cuentas={cuentas} categorias={profile.categories ?? []} onResuelto={refrescar} />
                            ))}
                        </ul>
                    ) : (
                        <p className="py-8 text-center text-zinc-600 dark:text-zinc-300">Todo al día. No queda nada por revisar.</p>
                    )}
                </ModalShell>
            )}
            {abierto === 'conectar' && (
                <ConectarBancosModal profileId={profileId} estado={estado} cuentas={cuentas} onClose={() => setAbierto(null)} onCambio={refrescar} />
            )}
        </>
    );
}
