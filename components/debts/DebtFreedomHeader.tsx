'use client';

import React from 'react';
import { PlusIcon, FlagIcon } from '@animateicons/react/lucide';
import { formatMoney } from '@/lib/utils';
import { formatEnTimezonaDeNegocio } from '@/lib/dates';

interface DebtFreedomHeaderProps {
    deudaTotal: number;
    /** `null`: alguna cuota no cubre su interés y la deuda crece. */
    fechaLibertad: Date | null;
    onNuevaTarjeta: () => void;
    onNuevoPrestamo: () => void;
}

/**
 * La cabecera de Deudas: cuándo sales y cuánto debes.
 *
 * No decide nada —la fecha se la dan hecha desde `lib/debts.ts`—, solo la pinta.
 */
export default function DebtFreedomHeader({
    deudaTotal,
    fechaLibertad,
    onNuevaTarjeta,
    onNuevoPrestamo,
}: DebtFreedomHeaderProps) {
    const sinDeudas = deudaTotal === 0;

    return (
        <div className="flex flex-col xl:flex-row gap-3 md:gap-5">
            <section
                aria-label="Tu libertad financiera"
                className="flex-1 bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-3xl p-5 md:p-7 shadow-sm relative overflow-hidden"
            >
                <div aria-hidden="true" className="absolute -top-16 -right-16 w-56 h-56 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

                <div className="relative flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 mb-1">Tu libertad financiera</p>
                        <h2 className="font-title text-2xl md:text-3xl font-semibold text-zinc-900 dark:text-white first-letter:uppercase">
                            {sinDeudas ? "¡Eres libre!" : !fechaLibertad ? "Sin fecha por ahora" : (isNaN(fechaLibertad.getTime()) ? "Calculando…" : formatEnTimezonaDeNegocio(fechaLibertad, { month: 'long', year: 'numeric' }))}
                        </h2>
                        <p className="text-sm text-zinc-600 dark:text-zinc-300 mt-1 max-w-md">
                            {sinDeudas
                                ? "¡Felicidades! No tienes deudas registradas."
                                : !fechaLibertad
                                  ? "Alguna cuota no cubre el interés de su deuda, así que esa deuda crece. Sube la cuota para tener una fecha."
                                  : "Fecha estimada en la que terminas de pagar todo, con tus pagos actuales."}
                        </p>
                    </div>
                    <span aria-hidden="true" className="inline-flex items-center justify-center size-11 shrink-0 rounded-2xl bg-zinc-100 dark:bg-zinc-800">
                        <FlagIcon className={sinDeudas ? "text-emerald-700 dark:text-emerald-400" : "text-purple-600 dark:text-purple-400"} />
                    </span>
                </div>

                {!sinDeudas && (
                    <div className="relative mt-4 pt-4 border-t border-zinc-200/80 dark:border-zinc-800">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">Deuda total</p>
                        <p className="text-2xl font-black tabular-nums text-red-700 dark:text-red-400 blur-sensitive">{formatMoney(deudaTotal)}</p>
                    </div>
                )}
            </section>

            <div className="grid grid-cols-2 xl:grid-cols-1 xl:w-56 gap-3 xl:content-center">
                <button onClick={onNuevaTarjeta} className="inline-flex items-center justify-center gap-2 min-h-12 px-4 rounded-2xl text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200 shadow-sm transition-colors">
                    <PlusIcon size={18} />
                    Nueva tarjeta
                </button>
                <button onClick={onNuevoPrestamo} className="inline-flex items-center justify-center gap-2 min-h-12 px-4 rounded-2xl text-sm font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors">
                    <PlusIcon size={18} />
                    Nuevo préstamo
                </button>
            </div>
        </div>
    );
}
