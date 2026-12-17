'use client';

import { categoryChipClass } from '@/lib/category-colors';
import React, { useState } from 'react';
import SubscriptionCalendar from '@/components/budgets/SubscriptionCalendar';
import EmptyState from '@/components/shared/EmptyState';
import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { confirmDelete } from '@/components/shared/DeleteConfirmation';
import { deleteExpense, markSubscriptionPaid, markSubscriptionUnpaid } from '@/app/actions/budget';
import { getSubscriptionStatus, hasFailedCharge } from '@/lib/subscription-status';
import { costeAnualDeSuscripciones, montoPendienteEsteMes } from '@/lib/budgets';
import { formatMoney } from '@/lib/utils';
import { toast } from 'sonner';
import { PlusIcon, CalendarIcon, TrendingDownIcon, CreditCardIcon, PencilIcon, ClockIcon } from '@animateicons/react/lucide';
import { ProfileWithData } from '@/types';
import { mensajeDeError } from '@/lib/error-usuario';

type Expense = ProfileWithData['expenses'][number];

const RECURRENCE_LABELS: Record<string, string> = {
    MONTHLY: 'Mensual',
    ANNUAL: 'Anual',
};

function pagadaEsteMes(exp: Expense): boolean {
    return getSubscriptionStatus(exp) === 'PAID';
}

interface SubscriptionsPanelProps {
    /** Gastos recurrentes, ya ordenados por dia de cobro. */
    suscripciones: Expense[];
    totalIngresos: number;
    onNueva: () => void;
    onEditar: (exp: Expense) => void;
    onUpdate?: () => void;
}

/**
 * Las suscripciones: lo que se va solo cada mes.
 *
 * El estado de "esta suscripcion se esta procesando" se queda aqui, que es el
 * unico sitio que lo usa: en la pestaña estaba compartido con cosas que no
 * tienen nada que ver.
 */
export default function SubscriptionsPanel({ suscripciones, totalIngresos, onNueva, onEditar, onUpdate }: SubscriptionsPanelProps) {
    // Evita que un doble clic dispare dos veces marcar-pagado o cancelar.
    const [procesando, setProcesando] = useState<Set<number>>(new Set());

    const costeMensual = suscripciones.reduce((s, e) => s + Number(e.amount), 0);
    const proximoDia = suscripciones.length > 0 ? Math.min(...suscripciones.map(s => s.dueDate || 1)) : null;
    const porcentajeDeIngresos = totalIngresos > 0 ? (costeMensual / totalIngresos) * 100 : 0;
    const costeAnual = costeAnualDeSuscripciones(suscripciones);
    const pendienteEsteMes = montoPendienteEsteMes(suscripciones);
    const cantidadPendientes = suscripciones.filter(s => !pagadaEsteMes(s)).length;

    return (
    <div className="space-y-6">
        {suscripciones.length > 0 ? (
            <>
                {/* Resumen: 2×2 en móvil, 4 en escritorio */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
                    <div className="rounded-3xl bg-indigo-600 text-white p-4 md:p-5 shadow-sm">
                        <div className="flex items-center gap-2 mb-2 text-indigo-100">
                            <CreditCardIcon size={16} />
                            <p className="text-[11px] font-bold uppercase tracking-wider">Costo mensual</p>
                        </div>
                        <p className="text-2xl md:text-3xl font-black tabular-nums blur-sensitive">{formatMoney(costeMensual)}</p>
                        <p className="text-xs text-indigo-100 mt-1">{porcentajeDeIngresos.toFixed(0)}% de tus ingresos</p>
                    </div>

                    <div className="rounded-3xl bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 md:p-5 shadow-sm">
                        <div className="flex items-center gap-2 mb-2 text-zinc-600 dark:text-zinc-300">
                            <TrendingDownIcon size={16} className="text-red-700 dark:text-red-400" />
                            <p className="text-[11px] font-bold uppercase tracking-wider">Costo anual</p>
                        </div>
                        <p className="text-2xl md:text-3xl font-black tabular-nums text-zinc-900 dark:text-white blur-sensitive">{formatMoney(costeAnual)}</p>
                        <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1">{formatMoney(costeAnual / 12)}/mes × 12</p>
                    </div>

                    {proximoDia && (
                        <div className="rounded-3xl bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 md:p-5 shadow-sm">
                            <div className="flex items-center gap-2 mb-2 text-zinc-600 dark:text-zinc-300">
                                <CalendarIcon size={16} className="text-purple-500" />
                                <p className="text-[11px] font-bold uppercase tracking-wider">Próximo cobro</p>
                            </div>
                            <p className="text-2xl md:text-3xl font-black text-zinc-900 dark:text-white">Día {proximoDia}</p>
                            <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1">
                                {suscripciones.filter(s => s.dueDate === proximoDia).length} {suscripciones.filter(s => s.dueDate === proximoDia).length === 1 ? 'suscripción' : 'suscripciones'}
                            </p>
                        </div>
                    )}

                    <div className="rounded-3xl bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 md:p-5 shadow-sm">
                        <div className="flex items-center gap-2 mb-2 text-zinc-600 dark:text-zinc-300">
                            <ClockIcon size={16} className="text-amber-700 dark:text-amber-400" />
                            <p className="text-[11px] font-bold uppercase tracking-wider">Falta este mes</p>
                        </div>
                        <p className="text-2xl md:text-3xl font-black tabular-nums text-zinc-900 dark:text-white blur-sensitive">{formatMoney(pendienteEsteMes)}</p>
                        <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1">
                            {cantidadPendientes === 0
                                ? 'Ya pagaste todas este ciclo'
                                : `${cantidadPendientes} ${cantidadPendientes === 1 ? 'pendiente' : 'pendientes'} de cobro`}
                        </p>
                    </div>
                </div>

                {/* Calendar View */}
                <SubscriptionCalendar subscriptions={suscripciones} />

                {/* Subscription Cards — each one individually */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
                    {suscripciones.map((exp) => {
                        const catColor = exp.categoryRel?.color || 'bg-zinc-400';
                        const catIcon = exp.categoryRel?.icon || 'RefreshCw';
                        return (
                            <div key={exp.id} className="bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-3xl flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
                                <div className="absolute top-0 left-0 w-full h-1 bg-linear-to-r from-purple-500 to-indigo-500" />

                                <div className="p-4 md:p-5">
                                    <div className="flex justify-between items-start gap-3">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${categoryChipClass(catColor)}`}>
                                                <CategoryIcon iconName={catIcon} size={18} />
                                            </div>
                                            <div className="min-w-0">
                                                <h4 className="text-sm md:text-base font-bold text-zinc-900 dark:text-white truncate">{exp.name}</h4>
                                                <div className="flex items-center gap-1.5">
                                                    {exp.categoryRel && (
                                                        <p className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase truncate">{exp.categoryRel.name}</p>
                                                    )}
                                                    {exp.recurrenceType && exp.recurrenceType !== 'MONTHLY' && (
                                                        <span className="text-[11px] font-bold text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-500/20 px-1.5 py-0.5 rounded-full">
                                                            {RECURRENCE_LABELS[exp.recurrenceType] || 'Mensual'}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex flex-col items-end gap-1 shrink-0">
                                            {(() => {
                                                const status = getSubscriptionStatus(exp);
                                                // Solo dos estados visibles: Pagado o Pendiente. OVERDUE sigue
                                                // existiendo en getSubscriptionStatus (lo sigue usando
                                                // montoPendienteEsteMes para sumar lo que falta por cobrar),
                                                // pero aquí no se distingue de Pendiente — pedido explícito.
                                                if (status === 'PAID') {
                                                    return <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/20 px-2 py-0.5 rounded-full">Pagado</span>;
                                                }
                                                return <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-500/20 px-2 py-0.5 rounded-full">Pendiente</span>;
                                            })()}
                                            <div className="bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded-lg text-[11px] font-bold text-zinc-600 dark:text-zinc-300">
                                                Día {exp.dueDate || '1'}{exp.graceDays ? ` (+${exp.graceDays}d gracia)` : ''}
                                            </div>
                                            {exp.autoCharge === false && (
                                                <span className="text-[11px] font-bold text-sky-800 dark:text-sky-300 bg-sky-100 dark:bg-sky-500/20 px-2 py-0.5 rounded-full">
                                                    Pago manual
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex justify-between items-end mt-3">
                                        <div>
                                            <p className="text-2xl font-black tabular-nums text-zinc-900 dark:text-white blur-sensitive">-{formatMoney(Number(exp.amount))}</p>
                                            {exp.recurrenceType === 'ANNUAL' && (
                                                <p className="text-xs text-zinc-600 dark:text-zinc-300">{formatMoney(Number(exp.amount) / 12)}/mes equivalente</p>
                                            )}
                                        </div>
                                    </div>
                                    {hasFailedCharge(exp) && (
                                        <p role="alert" className="mt-2 text-xs font-bold text-red-700 dark:text-red-400">
                                            No se pudo cobrar. Revisa la cuenta: se reintenta cada día.
                                        </p>
                                    )}
                                </div>

                                {/* Action Buttons */}
                                <div className="px-4 md:px-5 pb-4 flex items-center justify-between gap-2">
                                        <button
                                            disabled={procesando.has(exp.id)}
                                            onClick={async () => {
                                                if (procesando.has(exp.id)) return;
                                                setProcesando(prev => new Set(prev).add(exp.id));
                                                try {
                                                    if (pagadaEsteMes(exp)) {
                                                        await markSubscriptionUnpaid(exp.id);
                                                        toast.success("Pago revertido: se devolvió el dinero a tu cuenta/tarjeta");
                                                    } else {
                                                        await markSubscriptionPaid(exp.id);
                                                        toast.success("Pago registrado: se descontó de tu cuenta/tarjeta");
                                                    }
                                                    onUpdate?.();
                                                } catch (error) {
                                                    toast.error(mensajeDeError(error, "Error al actualizar"));
                                                } finally {
                                                    setProcesando(prev => { const next = new Set(prev); next.delete(exp.id); return next; });
                                                }
                                            }}
                                            className={`min-h-11 px-4 rounded-2xl text-sm font-bold transition-colors disabled:opacity-50 disabled:pointer-events-none ${pagadaEsteMes(exp) ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-200 dark:hover:bg-emerald-500/30' : 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-500/30'}`}
                                        >
                                            {pagadaEsteMes(exp) ? 'Pagado ✓' : 'Marcar pagado'}
                                        </button>
                                        <div className="flex items-center gap-1">
                                            <button
                                                onClick={() => onEditar(exp)}
                                                className="inline-flex items-center justify-center size-11 text-zinc-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl transition-colors"
                                                title="Editar"
                                                aria-label={`Editar ${exp.name}`}
                                            >
                                                <PencilIcon size={16} />
                                            </button>
                                            <button
                                                disabled={procesando.has(exp.id)}
                                                onClick={() => {
                                                    confirmDelete(async () => {
                                                        if (procesando.has(exp.id)) return;
                                                        setProcesando(prev => new Set(prev).add(exp.id));
                                                        try {
                                                            await deleteExpense(exp.id);
                                                            toast.success("Suscripción cancelada");
                                                            onUpdate?.();
                                                        } catch (error) {
                                                            toast.error(mensajeDeError(error, "Error al cancelar la suscripción"));
                                                        } finally {
                                                            setProcesando(prev => { const next = new Set(prev); next.delete(exp.id); return next; });
                                                        }
                                                    });
                                                }}
                                                className="min-h-11 px-3 text-sm font-bold text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20 rounded-xl transition-colors disabled:opacity-50 disabled:pointer-events-none"
                                                aria-label={`Cancelar la suscripción ${exp.name}`}
                                            >
                                                Cancelar
                                            </button>
                                        </div>
                                    </div>
                            </div>
                        );
                    })}

                    {/* Add Subscription Button */}
                    <button
                        onClick={() => onNueva()}
                        className="border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-3xl flex flex-col items-center justify-center min-h-[140px] text-zinc-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:border-indigo-300 dark:hover:border-indigo-700 transition-all group"
                    >
                        <PlusIcon size={28} className="mb-2 group-hover:scale-110 transition-transform" />
                        <span className="text-sm font-bold">Nueva suscripción</span>
                    </button>
                </div>
            </>
        ) : (
            <EmptyState
                icon={<CreditCardIcon size={32} />}
                title="No tienes suscripciones"
                description="Registra tus gastos recurrentes (Netflix, internet, el gimnasio…) para ver tu costo de vida base y cuándo se cobra cada uno."
                actionLabel="Agregar suscripción"
                onAction={() => onNueva()}
            />
        )}
    </div>
    );
}
