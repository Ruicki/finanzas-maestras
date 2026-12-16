'use client';
import ModalShell from '@/components/ui/ModalShell';

import React from 'react';
import { HistoryIcon } from '@animateicons/react/lucide';
import { formatEnTimezonaDeNegocio } from '@/lib/dates';
import { formatMoney } from '@/lib/utils';

export interface GoalTransactionRow {
    id: number;
    type: string;
    amount: number;
    createdAt: string | Date;
}

interface GoalHistoryModalProps {
    nombreMeta: string;
    movimientos: GoalTransactionRow[];
    cargando: boolean;
    onClose: () => void;
}

/** Lo que ha entrado y salido de una meta. */
export default function GoalHistoryModal({ nombreMeta, movimientos, cargando, onClose }: GoalHistoryModalProps) {
    return (
        <ModalShell
            onClose={onClose}
            title="Historial"
            subtitle={nombreMeta}
            maxWidthClass="sm:max-w-md"
            zIndexClass="z-60"
        >
            <div className="-mx-5 sm:-mx-7 -my-4 sm:-my-5">
                <div className="p-6 overflow-y-auto flex-1 min-h-0">
                    {cargando ? (
                        <div className="text-center py-8 text-zinc-600 dark:text-zinc-300">Cargando...</div>
                    ) : movimientos.length === 0 ? (
                        <div className="text-center py-8 text-zinc-600 dark:text-zinc-300">
                            <HistoryIcon size={32} className="mx-auto mb-2 opacity-30" />
                            <p className="text-sm">Sin transacciones aún</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {movimientos.map(tx => (
                                <div key={tx.id} className="flex items-center justify-between p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black ${tx.type === 'DEPOSIT' ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400' : 'bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400'}`}>
                                            {tx.type === 'DEPOSIT' ? '+' : '-'}
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-zinc-900 dark:text-white">
                                                {tx.type === 'DEPOSIT' ? 'Depósito' : 'Retiro'}
                                            </p>
                                            <p className="text-[10px] text-zinc-600 dark:text-zinc-300">
                                                {formatEnTimezonaDeNegocio(tx.createdAt, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                            </p>
                                        </div>
                                    </div>
                                    <span className={`font-black text-sm ${tx.type === 'DEPOSIT' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
                                        {tx.type === 'DEPOSIT' ? '+' : '-'}{formatMoney(tx.amount)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </ModalShell>
    );
}
