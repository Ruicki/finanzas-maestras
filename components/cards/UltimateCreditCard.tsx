'use client';

import { calculateCreditHealth, calculateMinimumPayment, calculateMonthlyCharges, getDaysToCutoff } from '@/lib/financial-engine';
import { formatMoney } from '@/lib/utils';
import { formatEnTimezonaDeNegocio } from '@/lib/dates';
import { CreditCardIcon, WifiIcon, CalendarIcon, TrendingUpIcon, PencilIcon, Trash2Icon, TriangleAlertIcon, CheckCheckIcon, HistoryIcon } from '@animateicons/react/lucide';
import React from 'react';
import { btnOutline } from '@/components/ui/styles';
import { ProfileWithData } from '@/types';

type CreditCard = ProfileWithData['creditCards'][number];

/**
 * Clases por estado de uso del límite, escritas completas a propósito.
 * Antes se fabricaban con `health.color.replace('text-', 'bg-')…`, y Tailwind
 * solo genera las clases que aparecen literalmente en el código: la barra de
 * uso y la etiqueta salían sin color (p. ej. bg-yellow-400 no existía). Solo
 * usa los colores semánticos ya definidos (emerald/amber/red).
 */
const ESTILO_SALUD = {
    Excellent: { etiqueta: 'Saludable', badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300', barra: 'bg-emerald-500' },
    Good: { etiqueta: 'Bien', badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300', barra: 'bg-emerald-500' },
    Fair: { etiqueta: 'Atención', badge: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300', barra: 'bg-amber-500' },
    Critical: { etiqueta: 'Crítico', badge: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300', barra: 'bg-red-500' },
} as const;

interface UltimateCreditCardProps {
    card: CreditCard;
    onPay: (card: CreditCard) => void;
    onDelete: (id: number) => void;
    cardholderName?: string;
    onEdit?: (card: CreditCard) => void;
    onHistory?: (card: CreditCard) => void;
}

export default function UltimateCreditCard({ card, onPay, onDelete, cardholderName = 'USUARIO', onEdit, onHistory }: UltimateCreditCardProps) {
    // Panama credit cards include desgravamen (insurance) in the bank's balance
    const hasRate = Number(card.interestRate) > 0;
    const effectiveRate = hasRate ? Number(card.interestRate) : 2.0;
    const insuranceRate = Number(card.insuranceRate) || 0.25;

    // Available = Limit - Balance - Desgravamen (matches bank's calculation)
    const utilization = (Number(card.balance) / Number(card.limit)) * 100;
    const available = Number(card.limit) - Number(card.balance);
    const health = calculateCreditHealth(utilization);
    const estiloSalud = ESTILO_SALUD[health.status];

    // Smart Estimates (Panama real-world calculations)

    const charges = calculateMonthlyCharges(
        Number(card.balance),
        effectiveRate,
        insuranceRate
    );
    const minPayment = calculateMinimumPayment(
        Number(card.balance),
        effectiveRate,
        insuranceRate,
        Number(card.minPaymentPercentage) || 3.0,
        Number(card.itbmsRate) || 0.07,
        Number(card.minPaymentFloor) || 0
    );

    // Cutoff alert
    const cutoffInfo = getDaysToCutoff(card.cutoffDay);

    const renderCutoffAlert = () => {
        if (cutoffInfo.status === 'normal') return null;
        if (Number(card.balance) <= 0) return null;

        const bgColor = cutoffInfo.status === 'warning'
            ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800'
            : cutoffInfo.status === 'urgent'
            ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
            : 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800';

        const textColor = cutoffInfo.status === 'warning'
            ? 'text-amber-700 dark:text-amber-400'
            : cutoffInfo.status === 'urgent'
            ? 'text-red-700 dark:text-red-400'
            : 'text-emerald-700 dark:text-emerald-400';

        const Icon = cutoffInfo.status === 'passed' ? CheckCheckIcon : TriangleAlertIcon;

        const message = cutoffInfo.status === 'passed'
            ? `Corte completado (${formatEnTimezonaDeNegocio(cutoffInfo.date, { day: 'numeric', month: 'short' })})`
            : cutoffInfo.days === 0
            ? '¡Corte es hoy!'
            : cutoffInfo.days === 1
            ? 'Corte mañana'
            : `Corte en ${cutoffInfo.days} días (${formatEnTimezonaDeNegocio(cutoffInfo.date, { day: 'numeric', month: 'short' })})`;

        const submessage = cutoffInfo.status !== 'passed'
            ? 'Paga antes del corte para evitar intereses'
            : 'Nuevo ciclo inicia';

        return (
            <div className={`${bgColor} border rounded-xl p-3 mb-4 flex items-start gap-3`}>
                <Icon className={`w-5 h-5 ${textColor} shrink-0 mt-0.5`} />
                <div>
                    <p className={`font-bold text-sm ${textColor}`}>{message}</p>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300">{submessage}</p>
                </div>
            </div>
        );
    };

    return (
        <div className="bg-surface dark:bg-zinc-900 rounded-3xl p-1.5 border border-zinc-200/80 dark:border-zinc-800 shadow-sm hover:shadow-md transition-shadow duration-200 flex flex-col group h-full">

            {/* 1. VISUAL CARD (Top) */}
            <div aria-hidden="true" className="relative w-full aspect-[2.1/1] sm:aspect-[1.586/1] shrink-0 rounded-[1.3rem] overflow-hidden bg-zinc-950 text-white shadow-md flex flex-col justify-between p-5 sm:p-6">
                <div className="absolute inset-0 bg-linear-to-br from-zinc-800 to-zinc-950" />
                <div className="absolute inset-0 opacity-10 mix-blend-overlay" style={{backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.7' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E\")"}} />

                <div className="relative z-10 flex justify-between items-start">
                    <span className="font-bold text-lg tracking-tight text-zinc-100 truncate pr-4">{card.name}</span>
                    <WifiIcon className="rotate-90 opacity-40 shrink-0" size={20} />
                </div>

                <div className="relative z-10 w-11 h-8 rounded bg-linear-to-tr from-amber-200 to-amber-100 shadow-sm opacity-90 border border-amber-300/20" />

                <div className="relative z-10">
                    <div className="flex justify-between items-end">
                        <div className="flex flex-col">
                            <span className="text-[9px] uppercase tracking-widest text-zinc-500 mb-0.5">Titular</span>
                            <span className="font-mono text-sm tracking-widest text-zinc-300 uppercase">{cardholderName}</span>
                        </div>
                        <CreditCardIcon size={28} className="opacity-50" />
                    </div>
                </div>
            </div>

            {/* 2. SUMMARY DASHBOARD */}
            <div className="flex-1 p-5 flex flex-col">
                {/* Cutoff Alert */}
                {renderCutoffAlert()}

                {/* Balance */}
                <div className="flex justify-between items-end mb-4">
                    <div>
                        <span className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1">Saldo total</span>
                        <span className="block text-3xl font-black text-zinc-900 dark:text-white tracking-tight leading-none tabular-nums blur-sensitive">
                            {formatMoney(Number(card.balance))}
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold px-2 py-1 rounded-lg ${estiloSalud.badge}`}>
                            {estiloSalud.etiqueta}
                        </span>
                    </div>
                </div>

                {/* Utilization Bar */}
                <div className="mb-5">
                    <div
                        role="progressbar"
                        aria-label="Uso del límite"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(Math.min(utilization, 100))}
                        className="h-2.5 w-full bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden flex border border-zinc-200 dark:border-zinc-800/50"
                    >
                        <div
                            className={`h-full rounded-full transition-[width] duration-500 ${estiloSalud.barra}`}
                            style={{ width: `${Math.min(utilization, 100)}%` }}
                        />
                    </div>
                    <div className="flex justify-between mt-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        <span>Límite: {formatMoney(Number(card.limit))}</span>
                        <span className="text-zinc-600 dark:text-zinc-300">Disponible {formatMoney(available)}</span>
                    </div>
                </div>

                {/* Info Grid */}
                <div className="grid grid-cols-2 gap-3 mb-5 p-4 bg-zinc-50 dark:bg-zinc-800/30 rounded-xl border border-zinc-100 dark:border-zinc-800">
                    <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                            <TrendingUpIcon size={12} /> Interés ({effectiveRate}%)
                        </span>
                        <span className="text-sm font-bold text-zinc-700 dark:text-zinc-300">
                            +{formatMoney(charges.interest)}
                        </span>
                    </div>
                    <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                            <TriangleAlertIcon size={12} /> Pago Mínimo
                        </span>
                        <span className="text-sm font-bold text-zinc-700 dark:text-zinc-300">
                            ~{formatMoney(minPayment)}
                        </span>
                    </div>
                    <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                            <CalendarIcon size={12} /> Corte
                        </span>
                        <span className="text-sm font-bold text-zinc-700 dark:text-zinc-300">
                            Día {card.cutoffDay}
                            {cutoffInfo.days > 0 && cutoffInfo.status !== 'passed' && (
                                <span className="text-zinc-600 dark:text-zinc-300 ml-1">({cutoffInfo.days}d)</span>
                            )}
                        </span>
                    </div>
                    <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                            <CalendarIcon size={12} /> Pago
                        </span>
                        <span className="text-sm font-bold text-zinc-700 dark:text-zinc-300">
                            Día {card.paymentDay}
                        </span>
                    </div>
                </div>

                {/* Acciones: pagar a lo ancho + iconos de 44 px con nombre accesible */}
                <div className="flex gap-2 mt-auto">
                    <button
                        onClick={() => onPay(card)}
                        aria-label={`Pagar ${card.name}`}
                        className="flex-1 inline-flex items-center justify-center min-h-11 rounded-2xl text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200 shadow-sm transition-colors"
                    >
                        Pagar
                    </button>
                    {onEdit && (
                        <button onClick={() => onEdit(card)} className={`${btnOutline} w-11 px-0`} aria-label={`Editar ${card.name}`} title="Editar">
                            <PencilIcon size={18} />
                        </button>
                    )}
                    {onHistory && (
                        <button onClick={() => onHistory(card)} className={`${btnOutline} w-11 px-0`} aria-label={`Historial de pagos de ${card.name}`} title="Ver historial de pagos">
                            <HistoryIcon size={18} />
                        </button>
                    )}
                    <button
                        onClick={() => onDelete(card.id)}
                        className={`${btnOutline} w-11 px-0 hover:text-red-600 dark:hover:text-red-400`}
                        aria-label={`Eliminar ${card.name}`}
                        title="Eliminar"
                    >
                        <Trash2Icon size={18} />
                    </button>
                </div>
            </div>
        </div>
    );
}
