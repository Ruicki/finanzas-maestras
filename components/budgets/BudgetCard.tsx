import React, { useState, useEffect } from 'react';
import { categoryChipClass } from '@/lib/category-colors';
import { esDeCategoria } from '@/lib/expense-category';
import { formatMoney } from '@/lib/utils';
import { setCategoryBudget } from '@/app/actions/budget';
import { toast } from 'sonner';
import { CheckIcon, XIcon } from '@animateicons/react/lucide';
import { PencilIcon } from '@animateicons/react/lucide';
import { useRouter } from 'next/navigation';
import { SmartMoneyInput } from '@/components/shared/SmartMoneyInput';
import { CategoryIcon } from '@/components/shared/CategoryIcon';

interface BudgetCategory {
    id: number;
    name: string;
    color?: string | null;
    icon?: string | null;
    monthlyLimit?: number | null;
    budgets?: { year: number; month: number; limit: number }[];
}

interface BudgetExpense {
    id: number;
    categoryId?: number | null;
    category: string;
    amount: number;
    isProjected?: boolean;
}

interface BudgetCardProps {
    category: BudgetCategory;
    expenses: BudgetExpense[];
    year: number;
    month: number; // 1-12
    rollover?: number;
    onUpdate?: () => void;
}

export default function BudgetCard({ category, expenses, year, month, rollover = 0, onUpdate }: BudgetCardProps) {
    const router = useRouter();
    const [isEditing, setIsEditing] = useState(false);

    // Calculate stats
    const catExpenses = expenses.filter(e => !e.isProjected && esDeCategoria(e, category));
    const total = catExpenses.reduce((sum, e) => sum + Number(e.amount), 0);

    // Límite del mes seleccionado: presupuesto específico del mes, o fallback al límite global
    const monthBudget = category.budgets?.find((b) => b.year === year && b.month === month);
    const limit = monthBudget
        ? Number(monthBudget.limit)
        : category.monthlyLimit ? Number(category.monthlyLimit) : 0;
    const [limitInput, setLimitInput] = useState(limit > 0 ? limit.toString() : '');

    const effectiveLimit = limit + rollover;

    const percentage = effectiveLimit > 0 ? Math.min((total / effectiveLimit) * 100, 100) : 0;
    const isOverLimit = effectiveLimit > 0 && total > effectiveLimit;
    const remaining = Math.max(0, effectiveLimit - total);

    useEffect(() => {
        const mb = category.budgets?.find((b) => b.year === year && b.month === month);
        const lim = mb ? Number(mb.limit) : category.monthlyLimit ? Number(category.monthlyLimit) : 0;
        // eslint-disable-next-line react-hooks/set-state-in-effect -- resincroniza el input al cambiar de categoría/mes seleccionado
        setLimitInput(lim > 0 ? lim.toString() : '');
    }, [category, year, month]);

    async function handleSaveLimit() {
        const val = parseFloat(limitInput);
        if (isNaN(val)) {
            // Antes volvía sin más: el botón parecía no hacer nada.
            toast.error('Escribe un monto. Para quitar el presupuesto de este mes, escribe 0.');
            return;
        }

        if (val === limit) {
            setIsEditing(false);
            return;
        }

        let res: Awaited<ReturnType<typeof setCategoryBudget>>;
        try {
            res = await setCategoryBudget({ categoryId: category.id, year, month, limit: val });
        } catch {
            // Sin esto, un fallo de red dejaba el campo abierto sin ninguna señal.
            toast.error('No se pudo guardar el límite. Revisa tu conexión e inténtalo de nuevo.');
            return;
        }
        if (res.success) {
            toast.success(monthBudget ? "Presupuesto del mes actualizado" : "Presupuesto del mes guardado");
            setIsEditing(false);
            if (onUpdate) {
                onUpdate();
            } else {
                router.refresh();
            }
        } else {
            toast.error(res.error ?? "Error al actualizar límite");
        }
    }

    return (
        <div className="bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 md:p-5 rounded-3xl shadow-sm hover:shadow-md transition-shadow group flex flex-col justify-between relative overflow-hidden">
            {/* Header */}
            <div>
                <div className="flex justify-between items-start gap-3 mb-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <div aria-hidden="true" className={`w-11 h-11 shrink-0 rounded-2xl flex items-center justify-center text-lg font-bold ${categoryChipClass(category.color)}`}>
                            {/* Antes solo la inicial: la categoría ya tiene su icono. */}
                            {category.icon ? <CategoryIcon iconName={category.icon} size={20} /> : category.name.charAt(0)}
                        </div>
                        <div className="min-w-0">
                            <h4 className="font-title font-semibold text-lg text-zinc-900 dark:text-white wrap-break-word leading-tight">{category.name}</h4>
                            <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300">{catExpenses.length} {catExpenses.length === 1 ? 'gasto' : 'gastos'}</p>
                        </div>
                    </div>
                    {/* Edit Trigger - Only show when not editing */}
                    {!isEditing && (
                        <button
                            onClick={() => setIsEditing(true)}
                            className="inline-flex items-center justify-center size-11 shrink-0 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl transition-colors"
                            title="Editar presupuesto"
                            aria-label={`Editar presupuesto de ${category.name}`}
                        >
                            <PencilIcon size={16} />
                        </button>
                    )}
                </div>

                <p className="font-accent text-3xl md:text-4xl tabular-nums text-zinc-900 dark:text-white mb-3 blur-sensitive">{formatMoney(total)}</p>

                {/* Barra de Presupuesto */}
                <div className={`bg-zinc-50 dark:bg-zinc-800/50 p-3.5 rounded-2xl transition-all ${isEditing ? 'ring-2 ring-indigo-500/20 bg-indigo-50/50 dark:bg-indigo-900/10' : ''}`}>
                    <div className="flex justify-between items-end mb-3">
                        <div className="w-full">
                            <p className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1">Presupuesto</p>

                            {isEditing ? (
                                <div className="flex items-center gap-2 animate-in zoom-in-95">
                                    <div className="relative flex-1">
                                        <span aria-hidden="true" className="absolute left-2 top-1/2 -translate-y-1/2 text-zinc-500 font-bold">$</span>
                                        <SmartMoneyInput
                                            value={limitInput}
                                            onMoneyChange={setLimitInput}
                                            aria-label={`Presupuesto mensual de ${category.name}`}
                                            className="w-full min-h-11 pl-6 pr-2 bg-surface dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-lg text-sm font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                                            autoFocus
                                            onKeyDown={(e) => e.key === 'Enter' && handleSaveLimit()}
                                        />
                                    </div>
                                    <button onClick={handleSaveLimit} aria-label="Guardar presupuesto" className="inline-flex items-center justify-center size-11 shrink-0 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-colors">
                                        <CheckIcon size={16} />
                                    </button>
                                    <button onClick={() => setIsEditing(false)} aria-label="Cancelar" className="inline-flex items-center justify-center size-11 shrink-0 bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300 rounded-xl hover:bg-zinc-300 dark:hover:bg-zinc-600 transition-colors">
                                        <XIcon size={16} />
                                    </button>
                                </div>
                            ) : (
                                <div className="flex flex-col">
                                    <p className="text-sm font-bold text-zinc-700 dark:text-zinc-300">
                                        {limit > 0 ? formatMoney(effectiveLimit) : 'Sin límite'}
                                    </p>
                                    {rollover > 0 && (
                                        <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                                            +{formatMoney(rollover)} del mes anterior
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>

                        {!isEditing && (
                            <div className="text-right shrink-0 ml-2">
                                {effectiveLimit > 0 && (
                                    <p className={`text-xs font-bold ${isOverLimit ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                                        {isOverLimit ? `Excedido ${formatMoney(total - effectiveLimit)}` : `Quedan ${formatMoney(remaining)}`}
                                    </p>
                                )}
                            </div>
                        )}
                    </div>

                    {!isEditing && (
                        <div className="h-2.5 bg-zinc-200 dark:bg-zinc-700 rounded-full overflow-hidden" role="progressbar" aria-label={`Gastado de ${category.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percentage)}>
                            {effectiveLimit > 0 ? (
                                <div className={`h-full rounded-full transition-all duration-1000 ${isOverLimit ? 'bg-linear-to-r from-orange-400 to-red-500' : 'bg-linear-to-r from-emerald-400 to-emerald-500'}`} style={{ width: `${percentage}%` }} />
                            ) : (
                                <div className="w-full h-full opacity-20 bg-zinc-300 dark:bg-zinc-600" style={{ backgroundImage: 'linear-gradient(45deg,rgba(255,255,255,.15) 25%,transparent 25%,transparent 50%,rgba(255,255,255,.15) 50%,rgba(255,255,255,.15) 75%,transparent 75%,transparent)', backgroundSize: '1rem 1rem' }} />
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
