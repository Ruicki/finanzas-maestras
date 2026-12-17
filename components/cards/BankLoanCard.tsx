'use client';

import { useState } from 'react';
import { calculateNextPaymentSplit, calculatePayoffImpact } from '@/lib/financial-engine';
import { formatMoney } from '@/lib/utils';
import { ZapIcon, TrendingDownIcon, CalendarIcon, PencilIcon, HistoryIcon } from '@animateicons/react/lucide';
import { Trash2 } from 'lucide-react';
import { btnOutline } from '@/components/ui/styles';
import { Landmark } from 'lucide-react';
import { ProfileWithData } from '@/types';

type Loan = ProfileWithData['loans'][number];

interface BankLoanCardProps {
    loan: Loan;
    onPay: (loan: Loan) => void;
    onDelete: (id: number) => void;
    onEdit?: (loan: Loan) => void;
    onHistory?: (loan: Loan) => void;
}

export default function BankLoanCard({ loan, onPay, onDelete, onEdit, onHistory }: BankLoanCardProps) {
    const [simulating, setSimulating] = useState(false);

    // Financials
    const currentBalance = Number(loan.currentBalance);
    const monthlyPayment = Number(loan.monthlyPayment) || 0;
    const interestRate = Number(loan.interestRate) || 0;
    const totalAmount = Number(loan.totalAmount);

    // Progress logic
    const paidAmount = totalAmount - currentBalance;
    const progress = totalAmount > 0 ? (paidAmount / totalAmount) * 100 : 0;

    // Split for visual bar (Capital vs Interest part of the NEXT payment)
    const split = calculateNextPaymentSplit(currentBalance, interestRate, monthlyPayment);
    // Simulation
    const impact = calculatePayoffImpact(currentBalance, interestRate, monthlyPayment, 50);

    return (
        <div className="bg-surface dark:bg-zinc-900 rounded-3xl border border-zinc-200/80 dark:border-zinc-800 shadow-sm hover:shadow-md transition-shadow duration-200 overflow-hidden flex flex-col">

            {/* Top Decoration */}
            <div className="h-1.5 w-full bg-linear-to-r from-indigo-500 via-purple-500 to-indigo-500" />

            <div className="p-5 md:p-6 flex-1 flex flex-col">
                {/* Header */}
                <div className="flex justify-between items-start mb-5">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 flex items-center justify-center shadow-inner">
                            <Landmark className="lucide-animated" size={24} />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-zinc-900 dark:text-white leading-tight">{loan.name}</h3>
                            <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">{loan.lender || 'Banco'}</span>
                                <span className="w-1 h-1 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/10 px-1.5 py-0.5 rounded text-[10px]">{interestRate}% APR</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main Stats */}
                <div className="flex flex-col mb-5 p-4 bg-zinc-50 dark:bg-zinc-800/40 rounded-xl border border-zinc-100 dark:border-zinc-800">
                    <div className="flex justify-between items-end mb-2">
                        <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase">Saldo Pendiente</span>
                        <span className="text-3xl font-black text-zinc-900 dark:text-white tracking-tight">{formatMoney(currentBalance)}</span>
                    </div>

                    {/* Rich Progress Bar */}
                    <div className="relative h-2.5 w-full bg-zinc-200 dark:bg-zinc-700 rounded-full overflow-hidden">
                        <div
                            className="absolute top-0 left-0 h-full bg-indigo-500 rounded-full transition-all duration-700 ease-out"
                            style={{ width: `${Math.min(progress, 100)}%` }}
                        />
                    </div>
                    <div className="flex justify-between mt-2 text-[10px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                        <span>Inicio: {formatMoney(totalAmount)}</span>
                        <span>{progress.toFixed(0)}% Pagado</span>
                    </div>
                </div>

                {/* Next Payment Breakdown */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                    <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                            <CalendarIcon size={12} /> Cuota Mensual
                        </span>
                        <span className="text-sm font-bold text-zinc-700 dark:text-zinc-300">
                            {formatMoney(monthlyPayment)}
                        </span>
                    </div>
                    <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                            <TrendingDownIcon size={12} /> Interés / Mes
                        </span>
                        <span className="text-sm font-bold text-red-700 dark:text-red-400">
                            ~{formatMoney(split.interest)}
                        </span>
                    </div>
                </div>

                {/* Acciones — fila 1: pagar (lo frecuente, a todo lo ancho);
                    fila 2: acciones secundarias de 44 px con nombre accesible. */}
                <div className="mt-auto space-y-2">
                    <div className="flex gap-2">
                        <button
                            onClick={() => onPay(loan)}
                            aria-label={`Pagar cuota de ${loan.name}`}
                            className="flex-1 inline-flex items-center justify-center min-h-11 rounded-2xl text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200 shadow-sm transition-colors"
                        >
                            Pagar cuota
                        </button>
                    </div>
                    <div className="flex gap-2">
                        {onEdit && (
                            <button onClick={() => onEdit(loan)} className={`${btnOutline} flex-1`} aria-label={`Editar ${loan.name}`} title="Editar">
                                <PencilIcon size={18} />
                            </button>
                        )}
                        {onHistory && (
                            <button onClick={() => onHistory(loan)} className={`${btnOutline} flex-1`} aria-label={`Ver historial de pagos de ${loan.name}`} title="Ver historial de pagos">
                                <HistoryIcon size={18} />
                            </button>
                        )}
                        <button
                            onClick={() => setSimulating(!simulating)}
                            aria-pressed={simulating}
                            aria-label={`Simular pagar $50 más al mes en ${loan.name}`}
                            title="Simular +$50/mes"
                            className={`${btnOutline} flex-1 ${simulating ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-900/30 dark:border-indigo-800 dark:text-indigo-300' : ''}`}
                        >
                            <ZapIcon size={18} className={simulating ? "fill-current" : ""} />
                            <span className="hidden min-[400px]:inline">Simular</span>
                        </button>
                        {/* Antes este botón borraba pero mostraba una burbuja de
                            chat sin texto: parecía "más opciones". */}
                        <button
                            onClick={() => onDelete(loan.id)}
                            className={`${btnOutline} flex-1 hover:text-red-600 dark:hover:text-red-400`}
                            aria-label={`Eliminar ${loan.name}`}
                            title="Eliminar"
                        >
                            <Trash2 size={18} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Simulator Panel (Expanded) */}
            {simulating && (
                <div className="bg-indigo-50/80 dark:bg-indigo-950/20 border-t border-indigo-100 dark:border-indigo-900/30 p-6 animate-in slide-in-from-bottom-2 backdrop-blur-sm">
                    <div className="flex gap-4 items-center">
                        <div className="p-2 bg-white dark:bg-indigo-900/50 rounded-full text-indigo-500 shadow-sm">
                            <ZapIcon size={18} className="text-indigo-500 fill-indigo-500" />
                        </div>
                        <div className="flex-1">
                            <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase">Impacto de +$50/mes</p>
                            {impact ? (
                                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                                    <span className="text-sm font-bold text-indigo-700 dark:text-indigo-300">{impact.monthsSaved} {impact.monthsSaved === 1 ? "mes" : "meses"} antes</span>
                                    <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">{formatMoney(impact.interestSaved)} menos de interés</span>
                                </div>
                            ) : (
                                <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300 mt-1">Con esta cuota el saldo no se termina de pagar: revisa la cuota o la tasa.</p>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
