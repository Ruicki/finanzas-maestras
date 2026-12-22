'use client';

import { useState } from 'react';
import { card } from '@/components/ui/styles';
import { formatEnTimezonaDeNegocio } from '@/lib/dates';
import { nombreCategoria } from '@/lib/expense-category';
import { formatMoney } from '@/lib/utils';
import type { ProfileWithData } from '@/types';
import FilaDeGasto from './FilaDeGasto';

type Gasto = ProfileWithData['expenses'][number];
export type OrdenDeGastos = 'date' | 'amount' | 'name';

interface ListaDeGastosProps {
    gastos: Gasto[];
    orden: OrdenDeGastos;
    accounts: ProfileWithData['accounts'];
    creditCards: ProfileWithData['creditCards'];
    categories: ProfileWithData['categories'];
    procesando: Set<number>;
    onConfirmar: (id: number) => void;
    onEditar: (gasto: Gasto) => void;
    onEliminar: (id: number) => void;
}

const COMPARAR: Record<OrdenDeGastos, (a: Gasto, b: Gasto) => number> = {
    date: (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() || b.id - a.id,
    amount: (a, b) => b.amount - a.amount,
    name: (a, b) => a.name.localeCompare(b.name, 'es'),
};

/** Por fecha, un bloque por día con su total. Por monto o nombre, una sola lista. */
function agrupar(gastos: Gasto[], orden: OrdenDeGastos): { titulo: string; gastos: Gasto[] }[] {
    const ordenados = [...gastos].sort(COMPARAR[orden]);
    if (orden !== 'date') return [{ titulo: '', gastos: ordenados }];
    const dias = new Map<string, Gasto[]>();
    for (const g of ordenados) {
        const dia = formatEnTimezonaDeNegocio(g.createdAt, { weekday: 'long', day: 'numeric', month: 'long' });
        dias.set(dia, [...(dias.get(dia) ?? []), g]);
    }
    return [...dias].map(([titulo, delDia]) => ({ titulo, gastos: delDia }));
}

export default function ListaDeGastos({
    gastos, orden, accounts, creditCards, categories, procesando, onConfirmar, onEditar, onEliminar,
}: ListaDeGastosProps) {
    const [abierto, setAbierto] = useState<number | null>(null);

    const origenDe = (g: Gasto) => g.linkedCardId
        ? creditCards.find((c) => c.id === g.linkedCardId)?.name ?? 'Tarjeta'
        : accounts.find((a) => a.id === g.accountId)?.name ?? 'Efectivo/Otro';
    const totalDe = (lista: Gasto[]) => lista.filter((g) => !g.isProjected).reduce((suma, g) => suma + Math.round(g.amount * 100), 0) / 100;

    return (
        <div className="space-y-5">
            {agrupar(gastos, orden).map(({ titulo, gastos: delGrupo }) => (
                <section key={titulo} aria-label={titulo || 'Gastos'}>
                    {titulo && (
                        <div className="flex items-baseline justify-between gap-3 px-1 mb-2 text-sm">
                            <h3 className="font-bold text-zinc-900 dark:text-white first-letter:uppercase">{titulo}</h3>
                            <p className="font-semibold tabular-nums text-zinc-600 dark:text-zinc-300 blur-sensitive">{formatMoney(totalDe(delGrupo))}</p>
                        </div>
                    )}
                    <ul className={`${card} overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-800`}>
                        {delGrupo.map((g) => {
                            const categoria = g.categoryRel ?? categories.find((c) => c.name === nombreCategoria(g));
                            return (
                                <FilaDeGasto
                                    key={g.id}
                                    gasto={g}
                                    icono={categoria?.icon ?? 'HelpCircle'}
                                    color={categoria?.color ?? 'text-zinc-500'}
                                    origen={origenDe(g)}
                                    fecha={orden === 'date' ? undefined : formatEnTimezonaDeNegocio(g.createdAt, { day: 'numeric', month: 'short' })}
                                    abierta={abierto === g.id}
                                    ocupada={procesando.has(g.id)}
                                    onAlternar={() => setAbierto(abierto === g.id ? null : g.id)}
                                    onConfirmar={() => onConfirmar(g.id)}
                                    onEditar={() => onEditar(g)}
                                    onEliminar={() => onEliminar(g.id)}
                                />
                            );
                        })}
                    </ul>
                </section>
            ))}
        </div>
    );
}
