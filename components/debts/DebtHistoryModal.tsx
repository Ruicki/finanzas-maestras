'use client';
import ModalShell from '@/components/ui/ModalShell';

import React, { useState } from 'react';
import { HistoryIcon, WalletIcon, Trash2Icon } from '@animateicons/react/lucide';
import { formatMoney } from '@/lib/utils';
import { formatEnTimezonaDeNegocio } from '@/lib/dates';
import { confirmDelete } from '@/components/shared/DeleteConfirmation';

export interface PagoDeDeudaRow {
    id: number;
    amount: number;
    createdAt: string | Date;
    accountName: string | null;
}

interface DebtHistoryModalProps {
    /** Nombre del préstamo o tarjeta, para el encabezado. */
    nombre: string;
    pagos: PagoDeDeudaRow[];
    cargando: boolean;
    onClose: () => void;
    /**
     * Si se pasa, cada pago muestra un botón para corregirlo: lo borra y
     * devuelve el monto al saldo de la deuda y a la cuenta de origen. Antes
     * un pago registrado por error no se podía corregir de ninguna forma.
     */
    onEliminarPago?: (pagoId: number) => Promise<void>;
}

/**
 * Los pagos reales ya registrados de un préstamo o tarjeta.
 *
 * Antes no existía ninguna vista de esto — el usuario no tenía forma de
 * comprobar si ya había pagado una cuota antes de volver a pagarla, y llegó
 * a pagar la misma deuda dos veces por eso mismo.
 */
export default function DebtHistoryModal({ nombre, pagos, cargando, onClose, onEliminarPago }: DebtHistoryModalProps) {
    const total = pagos.reduce((suma, p) => suma + p.amount, 0);
    const [eliminandoId, setEliminandoId] = useState<number | null>(null);

    function handleEliminar(pagoId: number) {
        if (!onEliminarPago || eliminandoId !== null) return;
        confirmDelete(
            async () => {
                setEliminandoId(pagoId);
                try {
                    await onEliminarPago(pagoId);
                } finally {
                    setEliminandoId(null);
                }
            },
            '¿Corregir este pago?',
            'Se borra y el monto vuelve al saldo de la deuda y a la cuenta de origen.',
        );
    }

    return (
        <ModalShell
            onClose={onClose}
            title="Historial de pagos"
            subtitle={nombre}
            maxWidthClass="sm:max-w-md"
            zIndexClass="z-60"
        >
            <div className="-mx-5 sm:-mx-7 -my-4 sm:-my-5">

                {!cargando && pagos.length > 0 && (
                    <div className="px-6 py-3 bg-zinc-50 dark:bg-zinc-800/40 border-b border-zinc-100 dark:border-zinc-800 flex justify-between items-center shrink-0">
                        <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">Total pagado</span>
                        <span className="text-sm font-black text-emerald-700 dark:text-emerald-400">{formatMoney(total)}</span>
                    </div>
                )}

                <div className="p-6 overflow-y-auto flex-1 min-h-0">
                    {cargando ? (
                        <div className="text-center py-8 text-zinc-600 dark:text-zinc-300">Cargando...</div>
                    ) : pagos.length === 0 ? (
                        <div className="text-center py-8 text-zinc-600 dark:text-zinc-300">
                            <HistoryIcon size={32} className="mx-auto mb-2 opacity-30" />
                            <p className="text-sm">Todavía no hay pagos registrados</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {pagos.map(pago => (
                                <div key={pago.id} className="flex items-center justify-between p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-8 h-8 rounded-full flex items-center justify-center text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-500/20 shrink-0">
                                            <WalletIcon size={14} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-zinc-900 dark:text-white">
                                                {formatEnTimezonaDeNegocio(pago.createdAt, { day: 'numeric', month: 'long', year: 'numeric' })}
                                            </p>
                                            <p className="text-[10px] text-zinc-600 dark:text-zinc-300 truncate">
                                                {pago.accountName || 'Pago externo (efectivo / sin cuenta)'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0 ml-2">
                                        <span className="font-black text-sm text-emerald-700 dark:text-emerald-400">
                                            {formatMoney(pago.amount)}
                                        </span>
                                        {onEliminarPago && (
                                            <button
                                                onClick={() => handleEliminar(pago.id)}
                                                disabled={eliminandoId !== null}
                                                className="inline-flex items-center justify-center size-11 -my-2 text-zinc-600 dark:text-zinc-300 hover:text-red-500 rounded-lg transition-colors disabled:opacity-50"
                                                title="Corregir (eliminar este pago)"
                                                aria-label="Corregir: eliminar este pago"
                                            >
                                                <Trash2Icon size={14} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </ModalShell>
    );
}
