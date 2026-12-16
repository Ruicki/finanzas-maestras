'use client';

import { formatMoney } from '@/lib/utils';
import { montoDeAbonoRapido } from '@/lib/debts';
import { ArrowUpRightIcon, UserIcon, TrendingDownIcon, PiggyBankIcon, PencilIcon, HistoryIcon } from '@animateicons/react/lucide';
import { Trash2 } from 'lucide-react';
import { btnOutline } from '@/components/ui/styles';
import { ProfileWithData } from '@/types';

type Loan = ProfileWithData['loans'][number];

interface FriendLoanCardProps {
    loan: Loan;
    onPay: (loan: Loan) => void;
    onDelete: (id: number) => void;
    onQuickPay: (loan: Loan, amount: number) => void;
    onEdit?: (loan: Loan) => void;
    onHistory?: (loan: Loan) => void;
}

export default function FriendLoanCard({ loan, onPay, onDelete, onQuickPay, onEdit, onHistory }: FriendLoanCardProps) {
    // Financials
    const currentBalance = Number(loan.currentBalance);
    const totalAmount = Number(loan.totalAmount);

    // Progress logic
    const paidAmount = totalAmount - currentBalance;
    const progress = totalAmount > 0 ? (paidAmount / totalAmount) * 100 : 0;

    // Antes era un monto fijo de $20: insignificante en un préstamo grande, y
    // en uno casi pagado podía superar el saldo y hacer fallar el pago. Ver
    // lib/debts.ts para la regla completa.
    const abonoSugerido = montoDeAbonoRapido(currentBalance);

    return (
        <div className="bg-surface dark:bg-zinc-900 rounded-3xl border border-zinc-200/80 dark:border-zinc-800 shadow-sm hover:shadow-md transition-shadow duration-200 overflow-hidden flex flex-col">

            {/* Top Decoration (Amber for Personal to distinguish from Indigo Bank) */}
            <div className="h-1.5 w-full bg-linear-to-r from-amber-400 via-orange-400 to-amber-400" />

            <div className="p-5 md:p-6 flex-1 flex flex-col">
                {/* Header (Identical structure to BankLoanCard) */}
                <div className="flex justify-between items-start mb-5">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 flex items-center justify-center shadow-inner">
                            <UserIcon size={24} />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-zinc-900 dark:text-white leading-tight">{loan.name}</h3>
                            <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">{loan.lender || 'Conocido'}</span>
                                <span className="w-1 h-1 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                                <span className="text-xs font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/10 px-1.5 py-0.5 rounded text-[10px]">Personal</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main Stats (Identical structure) */}
                <div className="flex flex-col mb-5 p-4 bg-zinc-50 dark:bg-zinc-800/40 rounded-xl border border-zinc-100 dark:border-zinc-800">
                    <div className="flex justify-between items-end mb-2">
                        <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase">Saldo Pendiente</span>
                        <span className="text-3xl font-black text-zinc-900 dark:text-white tracking-tight">{formatMoney(currentBalance)}</span>
                    </div>

                    {/* Rich Progress Bar */}
                    <div className="relative h-2.5 w-full bg-zinc-200 dark:bg-zinc-700 rounded-full overflow-hidden">
                        <div
                            className="absolute top-0 left-0 h-full bg-amber-500 rounded-full transition-all duration-700 ease-out"
                            style={{ width: `${Math.min(progress, 100)}%` }}
                        />
                    </div>
                    <div className="flex justify-between mt-2 text-[10px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                        <span>Inicio: {formatMoney(totalAmount)}</span>
                        <span>{progress.toFixed(0)}% Pagado</span>
                    </div>
                </div>

                {/* Info Grid (Adapted fields for Personal Loan) */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                    <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                            <PiggyBankIcon size={12} /> Total Pagado
                        </span>
                        <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                            {formatMoney(paidAmount)}
                        </span>
                    </div>
                    <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                            <TrendingDownIcon size={12} /> Estado
                        </span>
                        <span className="text-sm font-bold text-zinc-700 dark:text-zinc-300">
                            {progress >= 100 ? 'Completado' : 'En Progreso'}
                        </span>
                    </div>
                </div>

                {/* Acciones — fila 1: pagar (lo frecuente, a todo lo ancho);
                    fila 2: acciones secundarias de 44 px con nombre accesible. */}
                <div className="mt-auto space-y-2">
                    <div className="flex gap-2">
                        {abonoSugerido > 0 && (
                            <button
                                onClick={() => onQuickPay(loan, abonoSugerido)}
                                aria-label={`Abonar ${formatMoney(abonoSugerido)} a ${loan.name}`}
                                className="flex-1 inline-flex items-center justify-center gap-2 min-h-11 rounded-2xl text-sm font-bold bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/50 hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-colors"
                            >
                                <ArrowUpRightIcon size={16} />
                                Abonar {formatMoney(abonoSugerido)}
                            </button>
                        )}
                        <button
                            onClick={() => onPay(loan)}
                            aria-label={`Pagar ${loan.name}`}
                            className="flex-1 inline-flex items-center justify-center min-h-11 rounded-2xl text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200 shadow-sm transition-colors"
                        >
                            Pagar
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
        </div>
    );
}
