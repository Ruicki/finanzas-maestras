'use client';

import { sectionSubtitle, sectionTitle } from '@/components/ui/styles';
import React, { useState } from 'react';
import BudgetCard from '@/components/budgets/BudgetCard';
import EmptyState from '@/components/shared/EmptyState';
import FinancialRules from '@/components/dashboard/widgets/FinancialRules';
import InsightsTab from '@/components/dashboard/tabs/InsightsTab';
import { formatMoney } from '@/lib/utils';
import { WalletIcon } from '@animateicons/react/lucide';
import { PieChart, LineChart } from 'lucide-react';
import { estadoDeCategorias, resumenDePresupuesto, sobranteDelMesAnterior } from '@/lib/budgets';
import { ProfileWithData } from '@/types';

import ExpenseWizard from '@/components/expenses/ExpenseWizard';

type Category = ProfileWithData['categories'][number];
type Expense = ProfileWithData['expenses'][number];
type CreditCard = ProfileWithData['creditCards'][number];
type Account = ProfileWithData['accounts'][number];
type AdditionalIncome = ProfileWithData['incomes'][number];
type Salary = ProfileWithData['salaries'][number];

interface BudgetsTabProps {
    categories: Category[];
    expenses: Expense[];
    allExpenses?: Expense[];
    creditCards?: CreditCard[];
    accounts?: Account[];
    incomes?: AdditionalIncome[];
    salaries?: Salary[];
    profileId?: number;
    currency?: string;
    totalIncome: number;
    totalDebtPayments: number;
    totalSavings: number;
    totalCash: number;
    currentMonth: number;
    currentYear: number;
    onUpdate?: () => void;
}

// Fusiona lo que antes eran dos pestañas separadas (Presupuesto y Análisis,
// percibidas como redundantes — pedido explícito del usuario) en una sola,
// como tercera sub-pestaña junto a las que ya existían.
type SubTab = 'resumen' | 'categorias' | 'analisis';


export default function BudgetsTab({ categories, expenses, allExpenses = [], creditCards = [], accounts = [], incomes = [], salaries = [], profileId, totalIncome, totalDebtPayments, totalSavings, totalCash, currentMonth, currentYear, onUpdate }: BudgetsTabProps) {
    const [subTab, setSubTab] = useState<SubTab>('resumen');
    const [showWizard, setShowWizard] = useState(false);

    // Suscripciones ordenadas por dia de cobro — solo para el cálculo del
    // Fondo de Emergencia/regla 50/30/20 de FinancialRules (ver más abajo). La
    // pestaña que las muestra y las gestiona vive en Gastos ahora.
    //
    // De `allExpenses` (todos los meses), no de `expenses` (solo el mes
    // visible): una suscripción mensual es una plantilla (`isRecurring: true`)
    // que el cron solo copia a un gasto real el día de cobro — la plantilla
    // misma solo aparece en `expenses` en su mes de creación
    // (`gastosVisiblesEnElMes`, lib/dashboard-expenses.ts).
    const subscriptions = allExpenses
        .filter(e => e.isRecurring)
        .sort((a, b) => (a.dueDate || 1) - (b.dueDate || 1));

    // Las cuentas de las categorias viven en lib/budgets.ts. Estaban escritas
    // dos veces —una para el resumen y otra dentro del bucle de las tarjetas—,
    // que es como el total acaba sin cuadrar con lo que tiene debajo.
    const estados = estadoDeCategorias(categories, expenses, allExpenses, currentMonth, currentYear);
    const resumen = resumenDePresupuesto(estados);

    // `corto` se ve en móvil: antes en 360 px solo quedaban tres iconos sin texto.
    const subTabs: { id: SubTab; label: string; corto: string; icon: React.ReactNode }[] = [
        { id: 'resumen', label: 'Regla de presupuesto', corto: 'Resumen', icon: <WalletIcon size={16} /> },
        { id: 'categorias', label: 'Categorías', corto: 'Categorías', icon: <PieChart className="lucide-animated" size={16} /> },
        { id: 'analisis', label: 'Análisis', corto: 'Análisis', icon: <LineChart size={16} /> },
    ];

    return (
        <div className="space-y-5 md:space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-12 md:pt-2">

            {/* HEADER */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className={sectionTitle}>Tu panorama financiero</h2>
                    <p className={sectionSubtitle}>Reglas de presupuesto, categorías y análisis de tus gastos, todo en un solo lugar.</p>
                </div>
            </div>

            {/* SUB-TABS */}
            <div role="tablist" aria-label="Secciones del panorama" className="flex gap-1 bg-zinc-100 dark:bg-zinc-800/50 p-1 rounded-2xl border border-zinc-200 dark:border-zinc-700/50">
                {subTabs.map(tab => (
                    <button
                        key={tab.id}
                        role="tab"
                        aria-selected={subTab === tab.id}
                        onClick={() => setSubTab(tab.id)}
                        className={`flex items-center gap-2 min-h-11 px-2 sm:px-4 rounded-xl text-sm font-bold transition-colors flex-1 justify-center ${
                            subTab === tab.id
                                ? 'bg-surface dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-sm'
                                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                        }`}
                    >
                        <span className="hidden min-[400px]:inline-flex">{tab.icon}</span>
                        <span className="sm:hidden">{tab.corto}</span>
                        <span className="hidden sm:inline">{tab.label}</span>
                    </button>
                ))}
            </div>

            {/* SUB-TAB CONTENT */}
            {subTab === 'resumen' && (
                <FinancialRules
                    income={totalIncome}
                    expenses={expenses}
                    recurringExpenses={subscriptions}
                    debtsPayment={totalDebtPayments}
                    totalSavings={totalSavings}
                    totalCash={totalCash}
                />
            )}
            {subTab === 'categorias' && (
                <div className="space-y-4 md:space-y-6">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
                        <div className="bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 rounded-3xl shadow-sm">
                            <p className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1">Total Gastado</p>
                            <p className="text-xl md:text-2xl font-black tabular-nums text-zinc-900 dark:text-white blur-sensitive">{formatMoney(resumen.gastado)}</p>
                            <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1">este mes</p>
                        </div>
                        <div className="bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 rounded-3xl shadow-sm">
                            <p className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1">Presupuesto</p>
                            <p className="text-xl md:text-2xl font-black tabular-nums text-zinc-900 dark:text-white blur-sensitive">{formatMoney(resumen.asignado)}</p>
                            <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1">
                                {resumen.arrastre > 0
                                    ? `${formatMoney(resumen.arrastre)} del mes anterior`
                                    : `${categories.length} categorías`
                                }
                            </p>
                        </div>
                        <div className="bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 rounded-3xl shadow-sm">
                            <p className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1">Restante</p>
                            <p className={`text-xl md:text-2xl font-black tabular-nums blur-sensitive ${resumen.asignado - resumen.gastado >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
                                {formatMoney(resumen.asignado - resumen.gastado)}
                            </p>
                            <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1">{resumen.asignado > 0 ? `${((resumen.gastado / resumen.asignado) * 100).toFixed(0)}% usado` : 'sin límite'}</p>
                        </div>
                        <div className="bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 rounded-3xl shadow-sm">
                            <p className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1">Alertas</p>
                            <p className={`text-xl md:text-2xl font-black ${resumen.excedidas > 0 ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                                {resumen.excedidas}
                            </p>
                            <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1">{resumen.excedidas === 0 ? 'todo en orden' : (resumen.excedidas === 1 ? 'categoría excedida' : 'categorías excedidas')}</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-5">
                        {categories.length === 0 && (
                            <EmptyState
                                icon={<PieChart size={36} />}
                                title="Aún no hay categorías"
                                description="Las categorías agrupan tus gastos (vivienda, transporte, comida…) y te dejan ponerle un límite mensual a cada grupo. Normalmente se crean solas al entrar por primera vez; si esta pantalla sigue vacía, registra un gasto y elige su categoría."
                                actionLabel="Registrar un gasto"
                                onAction={() => setShowWizard(true)}
                            />
                        )}
                        {[...categories].sort((a, b) => a.name.localeCompare(b.name)).map((categoryObj) => (
                            <BudgetCard
                                key={categoryObj.id}
                                category={categoryObj}
                                expenses={expenses}
                                year={currentYear}
                                month={currentMonth + 1}
                                rollover={sobranteDelMesAnterior(categoryObj, allExpenses, currentMonth, currentYear)}
                                onUpdate={onUpdate}
                            />
                        ))}
                    </div>
                </div>
            )}
            {subTab === 'analisis' && (
                <InsightsTab
                    expenses={expenses}
                    allExpenses={allExpenses}
                    categories={categories}
                    incomes={incomes}
                    salaries={salaries}
                    accounts={accounts}
                    creditCards={creditCards}
                    selectedMonth={currentMonth}
                    selectedYear={currentYear}
                />
            )}

            {showWizard && profileId && (
                <ExpenseWizard
                    profileId={profileId}
                    categories={categories}
                    creditCards={creditCards}
                    accounts={accounts}
                    recentNames={[...new Set(expenses.map(e => e.name))]}
                    onSuccess={() => { setShowWizard(false); onUpdate?.(); }}
                    onClose={() => setShowWizard(false)}
                />
            )}
        </div>
    );
}