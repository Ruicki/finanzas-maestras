'use client';

import { etiquetaFrecuencia } from '@/lib/frecuencia';
import { deleteSalaryById } from "@/app/actions/salary";
import { deleteIncome } from "@/app/actions/budget";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useState } from "react";
import { Pencil, ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { ProfileWithData } from "@/types";

import { confirmDelete } from "@/components/shared/DeleteConfirmation";
import { CategoryIcon } from "@/components/shared/CategoryIcon";
import { formatEnTimezonaDeNegocio } from "@/lib/dates";
import { formatMoney } from "@/lib/utils";
import { mensajeDeError } from '@/lib/error-usuario';

type Salary = ProfileWithData['salaries'][number];
type AdditionalIncome = ProfileWithData['incomes'][number];
type HistoryItem = (Salary & { type: 'SALARY' }) | (AdditionalIncome & { type: 'INCOME' });

interface IncomeHistoryProps {
    salaries: Salary[];
    incomes: AdditionalIncome[];
    onDataChange?: () => void;
    onEdit?: (item: HistoryItem) => void;
}

export default function IncomeHistory({ salaries, incomes, onDataChange, onEdit }: IncomeHistoryProps) {
    const router = useRouter();
    const [currentPage, setCurrentPage] = useState(1);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const ITEMS_PER_PAGE = 5;

    const allItems: HistoryItem[] = [
        ...salaries.map(s => ({ ...s, type: 'SALARY' as const })),
        ...incomes.map(i => ({ ...i, type: 'INCOME' as const }))
    ].sort((a, b) => {
        const dateA = a.type === 'INCOME' ? (a.date || a.createdAt) : (a.paymentDate || a.createdAt);
        const dateB = b.type === 'INCOME' ? (b.date || b.createdAt) : (b.paymentDate || b.createdAt);
        return new Date(dateB).getTime() - new Date(dateA).getTime();
    });

    const totalPages = Math.ceil(allItems.length / ITEMS_PER_PAGE);
    const currentItems = allItems.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

    const nextPage = () => setCurrentPage(prev => Math.min(prev + 1, totalPages));
    const prevPage = () => setCurrentPage(prev => Math.max(prev - 1, 1));

    const toggleExpand = (key: string) => {
        setExpandedId(prev => prev === key ? null : key);
    };

    async function handleDeleteSalary(id: number) {
        confirmDelete(async () => {
            try {
                await deleteSalaryById(id);
                toast.success("Salario eliminado");
                if (onDataChange) onDataChange();
                router.refresh();
            } catch (error) {
                toast.error(mensajeDeError(error, "No se pudo eliminar el salario"));
            }
        });
    }

    async function handleDeleteIncome(id: number) {
        confirmDelete(async () => {
            try {
                await deleteIncome(id);
                toast.success("Ingreso eliminado");
                if (onDataChange) onDataChange();
                router.refresh();
            } catch (error) {
                toast.error(mensajeDeError(error, "No se pudo eliminar el salario"));
            }
        });
    }

    return (
        <div className="w-full animate-in fade-in slide-in-from-bottom-8 duration-700">
            <div className="space-y-4">
                {currentItems.map((item) => {
                    const itemKey = `${item.type}-${item.id}`;
                    const isExpanded = expandedId === itemKey;
                    const isSalary = item.type === 'SALARY';

                    return (
                        <div key={itemKey} className="animate-in fade-in slide-in-from-bottom-2">
                            {/* Main Row */}
                            <div
                                onClick={() => isSalary && toggleExpand(itemKey)}
                                // Solo los salarios se despliegan (desglose de deducciones):
                                // entonces la fila es un botón también para el teclado.
                                role={isSalary ? 'button' : undefined}
                                tabIndex={isSalary ? 0 : undefined}
                                aria-expanded={isSalary ? isExpanded : undefined}
                                onKeyDown={(e) => {
                                    if (isSalary && (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
                                        e.preventDefault();
                                        toggleExpand(itemKey);
                                    }
                                }}
                                className={`flex flex-col md:flex-row items-start md:items-center justify-between p-4 rounded-3xl border transition-colors group gap-3 md:gap-0 shadow-sm dark:shadow-none ${isSalary ? 'cursor-pointer' : ''} ${
                                    isExpanded
                                        ? 'bg-emerald-50 dark:bg-emerald-500/5 border-emerald-200 dark:border-emerald-500/20'
                                        : 'bg-surface dark:bg-zinc-900/40 border-zinc-200/80 dark:border-zinc-800 hover:border-emerald-500/30'
                                }`}
                            >
                                <div className="flex items-center gap-4 w-full md:w-auto">
                                    <div aria-hidden="true" className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl font-bold shrink-0 ${isSalary ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400'}`}>
                                        <CategoryIcon iconName={item.type === 'SALARY' ? 'Building' : item.icon || 'Wallet'} size={24} />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="font-bold text-zinc-900 dark:text-zinc-100 text-base truncate">
                                            {isSalary ? (item.company || 'Salario Base') : item.name}
                                        </p>
                                        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300 font-medium mt-1">
                                            <span>{formatEnTimezonaDeNegocio(isSalary ? (item.paymentDate || item.createdAt) : (item.date || item.createdAt), { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
                                            <span className="hidden md:inline">•</span>
                                            <span className="bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded-lg text-xs whitespace-nowrap">
                                                {isSalary ? (item.company || 'Personal') : etiquetaFrecuencia(item.frequency)}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-end w-full md:w-auto gap-2 md:gap-4">
                                    <span className={`block text-xl font-black tabular-nums blur-sensitive ${isSalary ? 'text-emerald-700 dark:text-emerald-400' : 'text-cyan-700 dark:text-cyan-400'}`}>
                                        {isSalary ? formatMoney(Number(item.netVal)) : formatMoney(Number(item.amount))}
                                    </span>

                                    {isSalary && (
                                        <span className="text-zinc-600 dark:text-zinc-500">
                                            {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                                        </span>
                                    )}

                                    <div className="flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity">
                                        {onEdit && (
                                            <button
                                                onClick={(e) => { e.stopPropagation(); onEdit(item); }}
                                                className="inline-flex items-center justify-center size-11 text-zinc-600 dark:text-zinc-300 hover:text-blue-600 hover:bg-blue-500/10 rounded-xl transition-colors"
                                                title="Editar"
                                                aria-label={`Editar ${isSalary ? (item.company || 'salario') : item.name}`}
                                            >
                                                <Pencil size={18} />
                                            </button>
                                        )}
                                        <button
                                            onClick={(e) => { e.stopPropagation(); if (isSalary) { handleDeleteSalary(item.id); } else { handleDeleteIncome(item.id); } }}
                                            className="inline-flex items-center justify-center size-11 text-zinc-600 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-colors"
                                            title="Eliminar"
                                            aria-label={`Eliminar ${isSalary ? (item.company || 'salario') : item.name}`}
                                        >
                                            {/* Antes un SVG a mano con el trazo mal cerrado. */}
                                            <Trash2 size={18} />
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Expanded Breakdown for Salaries */}
                            {isSalary && isExpanded && (
                                <div className="mx-2 mb-2 p-5 bg-zinc-50 dark:bg-black/20 rounded-2xl border border-zinc-200 dark:border-white/10 font-mono text-sm space-y-2.5 animate-in fade-in slide-in-from-top-2 duration-300">
                                    {/* Bruto */}
                                    <div className="flex justify-between text-zinc-900 dark:text-zinc-100 font-semibold">
                                        <span>Salario Bruto</span>
                                        <span>{formatMoney(Number(item.grossVal))}</span>
                                    </div>

                                    {/* Ausencias */}
                                    {item.absentDays > 0 && (
                                        <div className="flex justify-between text-red-700 dark:text-red-400 pl-4">
                                            <span>- Ausencias ({item.absentDays} día{item.absentDays > 1 ? 's' : ''})</span>
                                            <span>-{formatMoney(Number(item.grossVal) - (Number(item.netVal) - Number(item.bonus) + Number(item.taxes)))}</span>
                                        </div>
                                    )}

                                    <div className="h-px bg-zinc-200 dark:bg-white/10 my-2"></div>

                                    {/* Seguro Social */}
                                    <div className="flex justify-between text-red-700 dark:text-red-400">
                                        <span>Seguro Social (9.75%)</span>
                                        <span>-{formatMoney(Number(item.socialSec))}</span>
                                    </div>

                                    {/* Seguro Educativo */}
                                    <div className="flex justify-between text-red-700 dark:text-red-400">
                                        <span>Seguro Educativo (1.25%)</span>
                                        <span>-{formatMoney(Number(item.eduIns))}</span>
                                    </div>

                                    {/* ISR */}
                                    <div className="flex justify-between text-red-700 dark:text-red-300 font-bold">
                                        <span>ISR</span>
                                        <span>-{formatMoney(Number(item.incomeTax))}</span>
                                    </div>

                                    <div className="h-px bg-zinc-200 dark:bg-white/10 my-2"></div>

                                    {/* Total Deducciones */}
                                    <div className="flex justify-between text-red-800 dark:text-red-300 font-bold">
                                        <span>TOTAL DEDUCCIONES</span>
                                        <span>-{formatMoney(Number(item.taxes))}</span>
                                    </div>

                                    {/* Bonos */}
                                    {Number(item.bonus) > 0 && (
                                        <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                                            <span>+ Bonos</span>
                                            <span>+{formatMoney(Number(item.bonus))}</span>
                                        </div>
                                    )}

                                    <div className="h-px bg-zinc-200 dark:bg-white/10 my-2"></div>

                                    {/* Neto */}
                                    <div className="flex justify-between text-lg font-black text-emerald-700 dark:text-emerald-400">
                                        <span>= NETO RECIBIDO</span>
                                        <span>{formatMoney(Number(item.netVal))}</span>
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Controles de Paginación */}
            {totalPages > 1 && (
                <div className="flex items-center justify-center gap-4 mt-6 pt-4 border-t border-zinc-100 dark:border-zinc-800">
                    <button
                        onClick={prevPage}
                        disabled={currentPage === 1}
                        className="min-h-11 px-3 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 font-bold disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                    >
                        &larr; Anterior
                    </button>
                    <span className="text-sm font-bold text-zinc-600 dark:text-zinc-400">
                        Página {currentPage} de {totalPages}
                    </span>
                    <button
                        onClick={nextPage}
                        disabled={currentPage === totalPages}
                        className="min-h-11 px-3 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 font-bold disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                    >
                        Siguiente &rarr;
                    </button>
                </div>
            )}
        </div>
    );
}
