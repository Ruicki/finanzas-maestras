'use client';

import EmptyState from '@/components/shared/EmptyState';
import { btnPrimary, btnSecondary, sectionTitle } from '@/components/ui/styles';
import { categoryChipClass } from '@/lib/category-colors';
import { useState } from 'react';
// import { Expense as PrismaExpense, CreditCard as PrismaCreditCard, Account as PrismaAccount, Category as PrismaCategory } from '@prisma/client'; 
import { ProfileWithData } from '@/types';

type ExpenseWithCategory = ProfileWithData['expenses'][number];
type CreditCard = ProfileWithData['creditCards'][number];
type Account = ProfileWithData['accounts'][number];
type Category = ProfileWithData['categories'][number];

import { deleteExpense, confirmExpense } from '@/app/actions/budget';
import { toast } from 'sonner';
import { nombreCategoria, esDeCategoria } from '@/lib/expense-category';
import { formatEnTimezonaDeNegocio } from '@/lib/dates';
import { formatMoney } from '@/lib/utils';
import { tipoDeGasto } from '@/lib/financial-rules';
import { confirmDelete } from '@/components/shared/DeleteConfirmation';
import ExpenseWizard from '@/components/expenses/ExpenseWizard';
import CategoryManager from '@/components/shared/CategoryManager';
import SubscriptionsPanel from '@/components/budgets/SubscriptionsPanel';
import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { PencilIcon, SearchIcon, PlusIcon, Trash2Icon, CreditCardIcon as CardIcon, DollarSignIcon, WalletIcon, ArrowUpDownIcon, FilterIcon, CheckIcon, ClockIcon, RepeatIcon } from '@animateicons/react/lucide';
import { mensajeDeError } from '@/lib/error-usuario';

interface ExpensesTabProps {
    expenses: ExpenseWithCategory[];
    /** Todos los meses, sin filtrar — Suscripciones necesita ver más allá del mes visible. */
    allExpenses?: ExpenseWithCategory[];
    totalIncome?: number;
    creditCards: CreditCard[];
    accounts: Account[];
    categories: Category[];
    profileId: number;
    profileName: string;
    onUpdate: () => void;
}

type SubTab = 'gastos' | 'suscripciones';

export default function ExpensesTab({ expenses, allExpenses = [], totalIncome = 0, creditCards, accounts, categories, profileId, onUpdate }: ExpensesTabProps) {
    const [subTab, setSubTab] = useState<SubTab>('gastos');
    const [showWizard, setShowWizard] = useState(false);
    const [showCategoryManager, setShowCategoryManager] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [expenseToEdit, setExpenseToEdit] = useState<ExpenseWithCategory | null>(null);
    const [sortBy, setSortBy] = useState<'date' | 'amount' | 'name'>('date');
    // Guarda el id, no el nombre: filtrar por texto dejaba fuera los gastos de
    // una categoría renombrada, que es justo lo que se está corrigiendo.
    const [filterCategory, setFilterCategory] = useState<string>('ALL');
    // Fijo/Variable/Lujo — independiente de la categoría: varias categorías
    // pueden ser del mismo tipo (ej. Internet y Alquiler son FIXED).
    const [filterType, setFilterType] = useState<string>('ALL');
    // Evita doble clic disparando dos veces confirmar/eliminar sobre el mismo gasto.
    const [processingIds, setProcessingIds] = useState<Set<number>>(new Set());

    // Filtrar deudas, categoría y aplicar búsqueda
    const categoriaFiltrada = filterCategory === 'ALL'
        ? null
        : categories.find(c => String(c.id) === filterCategory) ?? null;

    const expensesList = expenses.filter(e => {
        const busqueda = searchQuery.toLowerCase();
        const matchesSearch = e.name.toLowerCase().includes(busqueda) ||
            nombreCategoria(e).toLowerCase().includes(busqueda) ||
            (e.amount.toString().includes(searchQuery));
        const matchesCategory = !categoriaFiltrada || esDeCategoria(e, categoriaFiltrada);
        const matchesType = filterType === 'ALL' || tipoDeGasto(e) === filterType;
        return matchesSearch && matchesCategory && matchesType;
    });

    // Suscripciones ordenadas por dia de cobro — de `allExpenses` (todos los
    // meses), no de `expenses` (solo el mes visible): la plantilla recurrente
    // solo aparece en `expenses` en su mes de creación (ver
    // lib/dashboard-expenses.ts), así que filtrarla por el mes visible la hacía
    // desaparecer de aquí en todos los meses siguientes.
    const subscriptions = allExpenses
        .filter(e => e.isRecurring)
        .sort((a, b) => (a.dueDate || 1) - (b.dueDate || 1));

    // Los gastos proyectados aún no descontaron saldo real: no cuentan en el total gastado.
    const confirmedExpenses = expensesList.filter(e => !e.isProjected);
    const projectedExpenses = expensesList.filter(e => e.isProjected);
    const totalExpenses = confirmedExpenses.reduce((sum, exp) => sum + exp.amount, 0);
    const totalProjected = projectedExpenses.reduce((sum, exp) => sum + exp.amount, 0);

    async function handleDelete(id: number) {
        confirmDelete(async () => {
            if (processingIds.has(id)) return;
            setProcessingIds(prev => new Set(prev).add(id));
            try {
                await deleteExpense(id);
                onUpdate();
                toast.success("Gasto eliminado");
            } catch (error) {
                toast.error(mensajeDeError(error, "Error eliminando gasto"));
            } finally {
                setProcessingIds(prev => { const next = new Set(prev); next.delete(id); return next; });
            }
        });
    }

    async function handleConfirm(id: number) {
        if (processingIds.has(id)) return;
        setProcessingIds(prev => new Set(prev).add(id));
        try {
            await confirmExpense(id);
            onUpdate();
            toast.success("Gasto confirmado: se descontó de tu cuenta");
        } catch (error) {
            toast.error(mensajeDeError(error, "Error al confirmar el gasto"));
        } finally {
            setProcessingIds(prev => { const next = new Set(prev); next.delete(id); return next; });
        }
    }

    const getCategoryColor = (catName: string) => {
        const cat = categories.find(c => c.name === catName);
        return cat?.color || 'text-zinc-500';
    };

    return (
        <div className="space-y-5 md:space-y-8 animate-in fade-in duration-500 pb-12 md:pt-2">

            {/* --- ENCABEZADO Y ACCIONES --- */}
            <div className="flex flex-col md:flex-row gap-4 justify-between md:items-end">
                <div>
                    <h2 className={sectionTitle}>Mis gastos</h2>
                    <p className="text-sm text-zinc-600 dark:text-zinc-300 mt-1 max-w-md">
                        Tus salidas del mes, suscripciones y categorías.
                    </p>
                </div>

                <div className="grid grid-cols-2 md:flex gap-2">
                    <button onClick={() => setShowCategoryManager(true)} className={btnSecondary}>
                        Categorías
                    </button>
                    <button onClick={() => { setExpenseToEdit(null); setShowWizard(true); }} className={btnPrimary}>
                        <PlusIcon className="w-5 h-5" /> Nuevo gasto
                    </button>
                </div>
            </div>

            {/* SUB-TABS */}
            <div role="tablist" aria-label="Vista de gastos" className="flex gap-1 bg-zinc-100 dark:bg-zinc-800/50 p-1 rounded-2xl border border-zinc-200 dark:border-zinc-700/50">
                {([
                    { id: 'gastos' as const, label: 'Gastos', icon: <WalletIcon size={16} /> },
                    { id: 'suscripciones' as const, label: 'Suscripciones', icon: <RepeatIcon size={16} /> },
                ]).map(tab => (
                    <button
                        key={tab.id}
                        role="tab"
                        aria-selected={subTab === tab.id}
                        onClick={() => setSubTab(tab.id)}
                        className={`flex items-center gap-2 min-h-11 px-4 rounded-xl text-sm font-bold transition-colors flex-1 justify-center ${
                            subTab === tab.id
                                ? 'bg-surface dark:bg-zinc-900 text-zinc-900 dark:text-white shadow-sm'
                                : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-800 dark:hover:text-zinc-200'
                        }`}
                    >
                        {tab.icon}
                        <span>{tab.label}</span>
                    </button>
                ))}
            </div>

            {subTab === 'suscripciones' && (
                <SubscriptionsPanel
                    suscripciones={subscriptions}
                    totalIngresos={totalIncome}
                    onNueva={() => { setExpenseToEdit(null); setShowWizard(true); }}
                    onEditar={(exp) => { setExpenseToEdit(exp); setShowWizard(true); }}
                    onUpdate={onUpdate}
                />
            )}

            {subTab === 'gastos' && (
            <>
            {/* --- RESUMEN DEL MES --- una sola tarjeta: antes eran dos tarjetas
                grandes (y un emoji de 128 px) para dos cifras. */}
            <section aria-label="Resumen del mes" className="bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-3xl p-5 md:p-7 shadow-sm flex items-end justify-between gap-4">
                <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 flex items-center gap-2">
                        <DollarSignIcon className="w-4 h-4" /> Total este mes
                    </div>
                    <p className="font-accent text-4xl md:text-6xl tabular-nums leading-none mt-2 text-zinc-900 dark:text-white blur-sensitive">
                        {formatMoney(totalExpenses)}
                    </p>
                </div>
                <div className="text-right shrink-0">
                    <p className="text-2xl md:text-3xl font-black tabular-nums text-zinc-900 dark:text-white">{expensesList.length}</p>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">{expensesList.length === 1 ? 'Movimiento' : 'Movimientos'}</p>
                </div>
            </section>

            {projectedExpenses.length > 0 && (
                <div className="flex items-center gap-3 md:gap-4 rounded-3xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 px-4 md:px-6 py-4">
                    <ClockIcon className="w-6 h-6 text-amber-700 dark:text-amber-400 shrink-0" />
                    <div className="flex-1">
                        <p className="font-bold text-sm text-amber-800 dark:text-amber-300">
                            Tienes {projectedExpenses.length} gasto{projectedExpenses.length === 1 ? '' : 's'} proyectado{projectedExpenses.length === 1 ? '' : 's'} (aún no confirmado{projectedExpenses.length === 1 ? '' : 's'})
                        </p>
                        <p className="text-xs text-amber-800/80 dark:text-amber-300/80">No descuentan tu saldo hasta que los confirmes.</p>
                    </div>
                    <p className="font-black text-lg text-amber-700 dark:text-amber-400 shrink-0">
                        {formatMoney(totalProjected)}
                    </p>
                </div>
            )}


            {/* --- CONTROLES: BÚSQUEDA, ORDENAMIENTO, FILTRO --- */}
            <div className="md:sticky md:top-24 z-20 bg-surface/95 dark:bg-zinc-900/95 backdrop-blur-xl p-2 rounded-3xl border border-zinc-200/80 dark:border-zinc-800 shadow-sm md:shadow-lg flex flex-col md:flex-row gap-2 md:items-center justify-between">
                {/* Barra de Búsqueda */}
                <div className="relative flex-1 group">
                    <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500 group-focus-within:text-indigo-500 transition-colors" />
                    <input
                        type="text"
                        placeholder="Buscar gastos…"
                        aria-label="Buscar gastos"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-zinc-100 dark:bg-zinc-800/60 border-none rounded-2xl h-12 pl-12 pr-4 text-base md:text-sm font-semibold text-zinc-700 dark:text-zinc-200 outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
                    />
                </div>

                {/* En movil los dos selectores comparten una fila en vez de
                    apilarse: apilados dejaban medio ancho de pantalla vacio a su
                    derecha. md:contents deja el envoltorio transparente para que
                    en escritorio el flex de arriba siga colocandolos igual. */}
                <div className="grid grid-cols-3 gap-2 md:contents">
                {/* Filtro categoría */}
                <div className="relative flex-1 md:flex-none">
                    <span aria-hidden="true" className="hidden md:flex absolute left-3 inset-y-0 items-center text-zinc-500 pointer-events-none"><FilterIcon className="w-4 h-4" /></span>
                    <select
                        value={filterCategory}
                        aria-label="Filtrar por categoría"
                        onChange={(e) => setFilterCategory(e.target.value)}
                        className="w-full h-11 pl-3 md:pl-9 pr-2 md:pr-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800/60 border-none font-bold text-[13px] md:text-sm text-zinc-700 dark:text-zinc-200 outline-none cursor-pointer truncate"
                    >
                        <option value="ALL">Categorías</option>
                        {categories.map(cat => (
                            <option key={cat.id} value={String(cat.id)}>{cat.name}</option>
                        ))}
                    </select>
                </div>

                {/* Filtro por tipo de gasto (Fijo/Variable/Lujo) — independiente
                    de la categoría: varias categorías pueden ser del mismo tipo. */}
                <div className="relative flex-1 md:flex-none">
                    <span aria-hidden="true" className="hidden md:flex absolute left-3 inset-y-0 items-center text-zinc-500 pointer-events-none"><FilterIcon className="w-4 h-4" /></span>
                    <select
                        value={filterType}
                        aria-label="Filtrar por tipo de gasto"
                        onChange={(e) => setFilterType(e.target.value)}
                        className="w-full h-11 pl-3 md:pl-9 pr-2 md:pr-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800/60 border-none font-bold text-[13px] md:text-sm text-zinc-700 dark:text-zinc-200 outline-none cursor-pointer truncate"
                    >
                        <option value="ALL">Tipos</option>
                        <option value="FIXED">Fijo</option>
                        <option value="VARIABLE">Variable</option>
                        <option value="LUXURY">Lujo</option>
                        <option value="SAVING">Ahorro</option>
                    </select>
                </div>

                {/* Ordenamiento */}
                <div className="relative flex-1 md:flex-none">
                    <span aria-hidden="true" className="hidden md:flex absolute left-3 inset-y-0 items-center text-zinc-500 pointer-events-none"><ArrowUpDownIcon className="w-4 h-4" /></span>
                    <select
                        value={sortBy}
                        aria-label="Ordenar gastos"
                        onChange={(e) => setSortBy(e.target.value as 'date' | 'amount' | 'name')}
                        className="w-full h-11 pl-3 md:pl-9 pr-2 md:pr-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800/60 border-none font-bold text-[13px] md:text-sm text-zinc-700 dark:text-zinc-200 outline-none cursor-pointer truncate"
                    >
                        <option value="date">Recientes</option>
                        <option value="amount">Mayor monto</option>
                        <option value="name">Nombre</option>
                    </select>
                </div>
                </div>
            </div>

            {/* --- LISTA DE GASTOS --- */}
            <div className="space-y-6 pb-20 w-full max-w-full overflow-x-hidden">
                {(() => {
                    // Sort expenses first
                    const sorted = [...expensesList].sort((a, b) => {
                        if (sortBy === 'date') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
                        if (sortBy === 'amount') return b.amount - a.amount;
                        return a.name.localeCompare(b.name);
                    });

                    const grouped = sorted.reduce<Record<string, ExpenseWithCategory[]>>((groups, exp) => {
                        const date = formatEnTimezonaDeNegocio(exp.createdAt, { weekday: 'long', day: 'numeric', month: 'long' });
                        if (!groups[date]) groups[date] = [];
                        groups[date].push(exp);
                        return groups;
                    }, {});

                    if (Object.keys(grouped).length === 0) {
                        return (
                            <EmptyState
                                icon={<WalletIcon className="w-8 h-8" />}
                                title={searchQuery || filterCategory !== 'ALL' || filterType !== 'ALL' ? 'Ningún gasto coincide' : 'Sin gastos registrados'}
                                description={searchQuery || filterCategory !== 'ALL' || filterType !== 'ALL'
                                    ? 'Prueba con otra búsqueda o quita los filtros.'
                                    : 'Aún no hay gastos este mes (¡o no los has anotado!).'}
                                actionLabel="Registrar gasto"
                                onAction={() => { setExpenseToEdit(null); setShowWizard(true); }}
                            />
                        );
                    }

                    return Object.entries(grouped)
                        .sort(([, aItems], [, bItems]) => {
                            const dateA = new Date(aItems[0].createdAt).getTime();
                            const dateB = new Date(bItems[0].createdAt).getTime();
                            if (dateA !== dateB) return dateB - dateA;
                            return bItems[0].id - aItems[0].id;
                        })
                        .map(([date, items]: [string, ExpenseWithCategory[]]) => (
                            <div key={date} className="animate-in fade-in slide-in-from-bottom-2 duration-500">
                                <div className="flex items-center gap-3 mb-3">
                                    <div className="h-px bg-zinc-200 dark:bg-zinc-800 flex-1" />
                                    <h4 className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider px-3 py-1 rounded-full bg-surface dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 first-letter:uppercase">{date}</h4>
                                    <div className="h-px bg-zinc-200 dark:bg-zinc-800 flex-1" />
                                </div>

                                <div className="grid gap-3">
                                    {items.map((exp) => (
                                        <div key={exp.id} className={`group relative bg-surface dark:bg-zinc-900 border rounded-3xl p-4 md:p-5 flex flex-wrap md:flex-nowrap items-center gap-x-3 gap-y-1 md:gap-5 transition-shadow hover:shadow-md ${exp.isProjected ? 'border-dashed border-amber-300 dark:border-amber-500/30 hover:border-amber-400 hover:shadow-amber-500/5' : 'border-zinc-200/80 dark:border-zinc-800 hover:border-indigo-500/30 dark:hover:border-indigo-500/30 hover:shadow-indigo-500/5'}`}>

                                            {/* Caja de Icono */}
                                            <div className={`w-12 h-12 md:w-14 md:h-14 rounded-2xl flex items-center justify-center shrink-0 shadow-inner ${categoryChipClass(getCategoryColor(nombreCategoria(exp)))} wrap-break-word`}>
                                                <CategoryIcon iconName={exp.categoryRel?.icon || categories.find(c => c.name === nombreCategoria(exp))?.icon || 'HelpCircle'} size={20} />
                                            </div>

                                            <div className="flex-1 min-w-0 text-sm md:text-base">
                                                <div className="flex justify-between items-start gap-2 md:gap-3">
                                                    <div className="flex-1 min-w-0">
                                                        <h4 className="font-bold text-zinc-900 dark:text-white wrap-break-word leading-tight">{exp.name}</h4>
                                                        <div className="flex flex-wrap items-center gap-2 mt-1">
                                                            <span className="text-[11px] md:text-xs font-bold text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded-md truncate max-w-[100px]">{nombreCategoria(exp)}</span>
                                                            {exp.isRecurring && <span className="text-[10px] font-black bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 px-1.5 py-0.5 rounded-md uppercase tracking-wider">Suscripción</span>}
                                                            {exp.isProjected && <span className="flex items-center gap-1 text-[10px] font-black bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 px-1.5 py-0.5 rounded-md uppercase tracking-wider"><ClockIcon size={10} /> Proyectado</span>}
                                                        </div>
                                                    </div>
                                                    <div className="text-right shrink-0">
                                                        <p className={`font-black tabular-nums blur-sensitive ${exp.isProjected ? 'text-amber-700 dark:text-amber-400' : 'text-zinc-900 dark:text-white'}`}>-{formatMoney(exp.amount)}</p>
                                                        <div className="flex items-center justify-end gap-1 text-[11px] md:text-xs font-medium text-zinc-600 dark:text-zinc-300 mt-1">
                                                            {exp.linkedCardId ? <CardIcon size={10} /> : <WalletIcon size={10} />}
                                                            <span className="truncate max-w-[80px]">
                                                                {exp.linkedCardId
                                                                    ? (creditCards.find(c => c.id === exp.linkedCardId)?.name || 'Tarjeta')
                                                                    : (accounts.find(a => a.id === exp.accountId)?.name || 'Efectivo/Otro')}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Acción: Botones (Confirmar/Edit/Delete)
                                                En movil ocupan su propia linea alineados a la derecha, en vez
                                                de apilarse en columna dentro de la fila: apilados estiraban la
                                                tarjeta a mas del doble de alto y le robaban ancho al nombre y
                                                al monto, que quedaban partidos en dos lineas cada uno. */}
                                            <div className="flex flex-row items-center gap-1 w-full justify-end md:w-auto">
                                                {exp.isProjected && (
                                                    <button
                                                        onClick={() => handleConfirm(exp.id)}
                                                        disabled={processingIds.has(exp.id)}
                                                        className="shrink-0 inline-flex items-center justify-center size-11 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 rounded-xl hover:bg-emerald-600 hover:text-white transition-colors disabled:opacity-50 disabled:pointer-events-none"
                                                        title="Confirmar como pagado"
                                                        aria-label={`Confirmar ${exp.name} como pagado`}
                                                    >
                                                        <CheckIcon size={18} />
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => { setExpenseToEdit(exp); setShowWizard(true); }}
                                                    disabled={processingIds.has(exp.id)}
                                                    className="shrink-0 inline-flex items-center justify-center size-11 bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 rounded-xl hover:bg-indigo-600 hover:text-white transition-colors md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 disabled:opacity-50 disabled:pointer-events-none"
                                                    title="Editar"
                                                    aria-label={`Editar ${exp.name}`}
                                                >
                                                    <PencilIcon size={18} />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(exp.id)}
                                                    disabled={processingIds.has(exp.id)}
                                                    className="shrink-0 inline-flex items-center justify-center size-11 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 rounded-xl hover:bg-red-600 hover:text-white transition-colors md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 disabled:opacity-50 disabled:pointer-events-none"
                                                    title="Eliminar"
                                                    aria-label={`Eliminar ${exp.name}`}
                                                >
                                                    <Trash2Icon size={18} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ));
                })()}
            </div>
            </>
            )}

            {/* MODAL DE GESTOR DE CATEGORÍAS */}
            {
                showCategoryManager && (
                    <CategoryManager
                        categories={categories}
                        profileId={profileId}
                        onClose={() => setShowCategoryManager(false)}
                        onUpdate={() => {
                            onUpdate();
                        }}
                    />
                )
            }

            {/* MODAL DE ASISTENTE */}
            {
                showWizard && (
                    <ExpenseWizard
                        accounts={accounts}
                        creditCards={creditCards}
                        categories={categories}
                        profileId={profileId}
                        initialData={expenseToEdit}
                        isEditing={!!expenseToEdit}
                        recentNames={[...new Set(expenses.map(e => e.name))]}
                        onClose={() => { setShowWizard(false); setExpenseToEdit(null); }}
                        onInit={() => onUpdate()}
                        onSuccess={() => {
                            setShowWizard(false);
                            setExpenseToEdit(null);
                            onUpdate();
                        }}
                    />
                )
            }
        </div >
    );
}
