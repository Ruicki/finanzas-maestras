'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { getProfileById } from '@/app/actions/budget';
import { logout, stopImpersonation } from '@/app/actions/auth';
import { ensureProfileIntegrity } from '@/app/actions/onboarding';
import MonthSelector from '@/components/dashboard/MonthSelector';
import ExportMenu from '@/components/dashboard/ExportMenu';
import KpiCard from '@/components/dashboard/KpiCard';
import { skeleton } from '@/components/ui/styles';
import { ProfileWithData } from '@/types';
import { SettingsIcon, LogOutIcon, EyeIcon, EyeOffIcon, WalletIcon, TrendingUpIcon, DollarSignIcon, CreditCardIcon as CardIcon } from '@animateicons/react/lucide';
import { Briefcase, Landmark, Target, Receipt, PieChart } from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { toast } from 'sonner';
import { formatMoney } from '@/lib/utils';
import { esPagoDeDeuda } from '@/lib/expense-category';
import { gastosVisiblesEnElMes, totalGastadoDelMes } from '@/lib/dashboard-expenses';
import { businessMonthKey } from '@/lib/dates';

// Tabs
import IncomesTab from '@/components/dashboard/tabs/IncomesTab';
import ExpensesTab from '@/components/dashboard/tabs/ExpensesTab';
import GoalsTab from '@/components/dashboard/tabs/GoalsTab';
import DebtsTab from '@/components/dashboard/tabs/DebtsTab';
import BudgetsTab from '@/components/dashboard/tabs/BudgetsTab';
import AccountsTab from '@/components/dashboard/tabs/AccountsTab';
import UserSettingsModal from '@/components/dashboard/modals/UserSettingsModal';
import ProfileManagerModal from '@/components/dashboard/modals/ProfileManagerModal';
import OnboardingIntro, { type OnboardingIntent } from '@/components/shared/OnboardingIntro';

interface BudgetDashboardProps {
    initialProfile: ProfileWithData;
    isImpersonating?: boolean;
    /**
     * Al perfil le falta la cuenta de Efectivo o las categorías: se creó antes
     * de que la siembra formara parte del alta. Lo decide el servidor mirando
     * datos que ya tenía cargados, y la reparación se pide desde aquí para que
     * el render de la página no escriba en la base de datos.
     */
    reparacionPendiente?: boolean;
}

// Únicos valores válidos de ?tab= — cualquier otro (link viejo, typo, un tab
// renombrado en el futuro) debe caer de vuelta a "accounts" en vez de dejar el
// dashboard en blanco sin ningún tab marcado como activo.
const VALID_TABS = ['accounts', 'incomes', 'expenses', 'goals', 'debts', 'budgets'] as const;
type ValidTab = typeof VALID_TABS[number];

function toValidTab(tab: string | null): ValidTab {
    // "insights" era su propia pestaña (Análisis) antes de fusionarse con
    // Presupuesto como una tercera sub-pestaña — un link o marcador viejo con
    // ?tab=insights cae en "budgets" (ahí sigue, en la sub-pestaña Análisis)
    // en vez de resetear al usuario a "accounts".
    if (tab === 'insights') return 'budgets';
    return (VALID_TABS as readonly string[]).includes(tab ?? '') ? (tab as ValidTab) : 'accounts';
}

// Pestañas del dashboard, en orden. "budgets" se muestra como "Panorama"
// (Presupuesto + Análisis fusionados, pedido del usuario).
const DASHBOARD_TABS: { id: ValidTab; label: string; Icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
    { id: 'accounts', label: 'Cuentas', Icon: Landmark },
    { id: 'incomes', label: 'Ingresos', Icon: DollarSignIcon },
    { id: 'expenses', label: 'Gastos', Icon: Receipt },
    { id: 'goals', label: 'Metas', Icon: Target },
    { id: 'debts', label: 'Deudas', Icon: CardIcon },
    { id: 'budgets', label: 'Panorama', Icon: PieChart },
];

export default function BudgetDashboard({ initialProfile, isImpersonating = false, reparacionPendiente = false }: BudgetDashboardProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const pathname = usePathname();

    const currentTab = toValidTab(searchParams.get('tab'));
    const [activeTab, setActiveTab] = useState<string>(currentTab);
    const [activeProfile, setActiveProfile] = useState<ProfileWithData>(initialProfile);
    const [showUserSettings, setShowUserSettings] = useState(false);
    const [showProfileManager, setShowProfileManager] = useState(false);
    const [showOnboarding, setShowOnboarding] = useState(!initialProfile.onboardingSeenAt);
    // Lo que el usuario eligio en la bienvenida. La pestaña de destino lo consume
    // para abrir su asistente y lo limpia, para que no se reabra al volver.
    const [onboardingIntent, setOnboardingIntent] = useState<OnboardingIntent | null>(null);
    const [isPrivateMode, setIsPrivateMode] = useState(false);

    // Date State (New)
    const [selectedDate, setSelectedDate] = useState<Date | null>(null);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- valor solo conocido en cliente, evita mismatch de hidratación SSR
        setSelectedDate(new Date());
    }, []);

    // Reparar un perfil viejo al que le falta lo del primer día. Corre una sola
    // vez y solo si de verdad falta algo: el caso normal no hace nada. El guard
    // del ref evita que el Strict Mode de desarrollo lo dispare dos veces.
    const reparando = useRef(false);
    useEffect(() => {
        if (!reparacionPendiente || reparando.current) return;
        reparando.current = true;
        ensureProfileIntegrity(initialProfile.id)
            .then(() => router.refresh())
            .catch((error) => {
                // Antes esto se tragaba en el servidor y el usuario se quedaba
                // con un perfil incompleto sin saberlo.
                console.error('No se pudo completar el perfil:', error);
                toast.error('No se pudieron crear tus categorías iniciales. Recarga la página.');
            });
    }, [reparacionPendiente, initialProfile.id, router]);

    useEffect(() => {
        const params = new URLSearchParams(searchParams.toString());
        if (params.get('tab') !== activeTab) {
            params.set('tab', activeTab);
            router.push(`${pathname}?${params.toString()}`, { scroll: false });
        }
    }, [activeTab, searchParams, pathname, router]);

    // Sync state with props (Server Actions + router.refresh())
    useEffect(() => {
        if (initialProfile) {
            // eslint-disable-next-line react-hooks/set-state-in-effect -- resincroniza el estado local editable cuando cambia el prop del servidor
            setActiveProfile(initialProfile);
        }
    }, [initialProfile]);

    const refreshData = async () => {
        try {
            const updated = await getProfileById(activeProfile.id);
            if (updated) setActiveProfile(updated);
        } catch (error) {
            console.error("Error refreshing data:", error);
            toast.error("Error al actualizar datos");
        }
    };

    const handleLogout = async () => {
        try {
            await logout(); // Server Action
        } catch (error) {
            console.error("Logout failed", error);
            // Respaldo: ?salir=1 hace que proxy.ts borre las cookies él mismo.
            // Antes iba a /login a secas y, con la sesión todavía válida, el
            // proxy lo devolvía a /: el usuario creía haber salido y no.
            window.location.href = '/login?salir=1';
        }
    };

    // Cambiar de pestaña consume la intencion de la bienvenida: asi el asistente
    // se abre una sola vez y no vuelve a saltar si el usuario regresa despues.
    const updateTab = (tab: string) => {
        setActiveTab(tab);
        setOnboardingIntent(null);
    };

    // --- CÁLCULOS GLOBALES (Filtrados por FECHA) ---
    const currentDate = selectedDate ?? new Date(2000, 0, 1);
    const selectedMonth = currentDate.getMonth();
    const selectedYear = currentDate.getFullYear();

    // Helper: Filter by selected month, siempre en la timezone de negocio
    // (Panamá) para que el mes de un dato no dependa de dónde corra el
    // navegador ni de si el string es UTC — un solo criterio para toda la app.
    const targetMonthKey = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
    const isInSelectedMonth = (dateStr: Date | string | null | undefined) => {
        if (!dateStr) return false;
        return businessMonthKey(dateStr) === targetMonthKey;
    };

    // Qué gastos se ven este mes, y cuánto suman de verdad: en lib/dashboard-expenses.ts,
    // con pruebas (usa businessMonthKey internamente, misma timezone de negocio
    // que el resto de este archivo). Las proyecciones se ven siempre, sin importar
    // el mes —antes se filtraban igual que un gasto real, así que una proyección
    // con fecha futura (el caso normal: "la renta del mes que viene") desaparecía
    // de la pantalla justo después de crearla, sin fila ni botón para confirmarla
    // o borrarla. El total del KPI, en cambio, SÍ las excluye —si no, ahora que
    // se ven todos los meses, este numero pasaria a sumar proyecciones de
    // cualquier mes en vez de solo el actual.
    const expensesList = gastosVisiblesEnElMes(activeProfile?.expenses || [], selectedMonth, selectedYear);
    const totalExpenses = totalGastadoDelMes(expensesList);

    // Debt Payments: use actual credit card minimums + loan payments (not expense category)
    const totalCCPayments = (activeProfile?.creditCards || []).reduce((sum, cc) => {
        const balance = Number(cc.balance);
        if (balance <= 0) return sum;
        const rate = Number(cc.interestRate || 0);
        const insurance = Number(cc.insuranceRate || 0.25);
        const minPct = Number(cc.minPaymentPercentage || 3);
        const interest = balance * (rate / 100);
        const ins = balance * (insurance / 100);
        const capital = balance * (minPct / 100);
        return sum + interest + ins + capital;
    }, 0);
    const totalLoanPayments = (activeProfile?.loans || []).reduce((sum, loan) => sum + Number(loan.monthlyPayment || 0), 0);
    const totalDebtPayments = totalCCPayments + totalLoanPayments;

    // Goals: only count goals WITHOUT destination account (money already in accounts with destination is counted in totalAssets)
    const goalsWithoutDestination = activeProfile?.goals?.filter(g => !g.destinationAccountId) || [];
    const totalGoalsSaved = goalsWithoutDestination.reduce((sum, g) => sum + Number(g.currentAmount), 0) || 0;

    // Income Calculation (Filtered)
    const allSalaries = activeProfile?.salaries || [];
    const currentMonthSalaries = allSalaries.filter((s) => isInSelectedMonth(s.paymentDate || s.createdAt));
    const baseIncome = currentMonthSalaries.reduce((sum, s) => sum + Number(s.netVal), 0);

    const additionalIncomes = activeProfile?.incomes || [];
    const monthlyAdditionalIncome = additionalIncomes.reduce((acc, inc) => {
        // ONE_TIME -> Only the month of the income date (fallback a createdAt)
        if (inc.type === 'ONE_TIME') {
            return isInSelectedMonth(inc.date || inc.createdAt) ? acc + Number(inc.amount) : acc;
        }
        // Recurring -> Always count (Assume active)
        if (inc.frequency === 'MONTHLY') return acc + Number(inc.amount);
        if (inc.frequency === 'BIWEEKLY') return acc + (Number(inc.amount) * 2);
        if (inc.frequency === 'WEEKLY') return acc + (Number(inc.amount) * 4);
        return acc;
    }, 0);

    const totalMonthlyIncome = baseIncome + monthlyAdditionalIncome;

    // --- GLOBAL SNAPSHOTS (All Time) ---
    // Balance: only SPENDING accounts (operational money)
    const spendingAccounts = activeProfile?.accounts?.filter(acc => acc.purpose !== 'SAVINGS') || [];
    const balance = spendingAccounts.reduce((sum, acc) => sum + Number(acc.balance), 0);
    // Total assets: all accounts (for net worth)
    const totalAssets = activeProfile?.accounts?.reduce((sum, acc) => sum + Number(acc.balance), 0) || 0;

    // Spending breakdown by type
    const bankBalance = spendingAccounts.filter(a => a.type === 'BANK').reduce((s, a) => s + Number(a.balance), 0);
    const cashBalance = spendingAccounts.filter(a => a.type === 'CASH').reduce((s, a) => s + Number(a.balance), 0);
    const walletBalance = spendingAccounts.filter(a => a.type === 'WALLET').reduce((s, a) => s + Number(a.balance), 0);

    // Net Worth Calc
    const totalLoans = activeProfile?.loans?.reduce((sum, loan) => sum + Number(loan.currentBalance), 0) || 0;
    const totalCreditDebt = (activeProfile?.creditCards?.reduce((sum, card) => sum + Number(card.balance), 0) || 0) + totalLoans;
    // Net Worth = Assets (All accounts + Goals) - Liabilities (Debt)
    const netWorth = totalAssets + totalGoalsSaved - totalCreditDebt;

    return (
        <div className={`w-full max-w-[1400px] mx-auto space-y-6 md:space-y-10 px-4 py-5 sm:px-6 md:p-10 lg:p-12 pb-32 ${isPrivateMode ? 'private-mode' : ''}`}>
            {/* IMPERSONATION BANNER */}
            {isImpersonating && (
                <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 animate-in slide-in-from-bottom-5 duration-300">
                    <div className="bg-indigo-600 text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-4 border border-indigo-400">
                        <div className="flex items-center gap-2">
                            <EyeIcon size={18} />
                            <span className="font-bold text-sm">Viendo como: {activeProfile.name}</span>
                        </div>
                        <button
                            onClick={async () => {
                                try {
                                    await stopImpersonation();
                                    toast.success("Volviendo a tu perfil...");
                                    router.refresh();
                                } catch {
                                    // Sin esto, un fallo de red no daba ninguna señal.
                                    toast.error("No se pudo salir de la vista de este perfil. Revisa tu conexión e inténtalo de nuevo.");
                                }
                            }}
                            className="min-h-9 bg-white text-indigo-600 px-4 rounded-full text-xs font-black hover:bg-indigo-50 transition-colors"
                            aria-label="Salir de la vista de este perfil"
                        >
                            SALIR
                        </button>
                    </div>
                </div>
            )}

            {/* HEADER — en móvil: título + una sola fila de acciones de 44 px y el
                selector de mes a lo ancho; en escritorio, todo en una línea. */}
            <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-zinc-200 dark:border-zinc-800 pb-6 md:pb-8">
                <div className="flex flex-col gap-3 min-w-0">
                    <div>
                        <h1 className="font-title text-2xl md:text-4xl font-bold tracking-tight text-zinc-900 dark:text-white">
                            Finanzas Maestras
                        </h1>
                        <p className="text-sm md:text-base text-zinc-600 dark:text-zinc-300 font-medium">Control total de tu flujo.</p>
                    </div>
                    <MonthSelector
                        currentDate={selectedDate}
                        onMonthChange={setSelectedDate}
                    />
                </div>

                <nav aria-label="Acciones de la cuenta" className="flex items-center gap-2 flex-wrap">
                    <button
                        onClick={() => setIsPrivateMode(!isPrivateMode)}
                        className={`inline-flex items-center justify-center size-11 shrink-0 rounded-2xl transition-colors ${isPrivateMode ? 'bg-indigo-600 text-white dark:bg-zinc-50 dark:text-zinc-900' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'}`}
                        title={isPrivateMode ? 'Mostrar montos' : 'Ocultar montos (modo privado)'}
                        aria-label={isPrivateMode ? 'Mostrar montos' : 'Ocultar montos'}
                        aria-pressed={isPrivateMode}
                    >
                        {isPrivateMode ? <EyeOffIcon className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
                    </button>

                    <ThemeToggle />

                    <ExportMenu profile={activeProfile} />

                    <button
                        onClick={() => setShowUserSettings(true)}
                        aria-label="Ajustes"
                        className="inline-flex items-center justify-center gap-2 min-h-11 min-w-11 px-3 lg:px-4 shrink-0 bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-2xl text-sm font-bold transition-colors"
                    >
                        <SettingsIcon className="w-5 h-5" />
                        <span className="hidden lg:inline">Ajustes</span>
                    </button>

                    <button
                        onClick={handleLogout}
                        aria-label="Cerrar sesión"
                        className="inline-flex items-center justify-center gap-2 min-h-11 min-w-11 px-3 lg:px-4 shrink-0 bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-2xl text-sm font-bold transition-colors"
                    >
                        <LogOutIcon className="w-5 h-5" />
                        <span className="hidden lg:inline">Salir</span>
                    </button>

                    {activeProfile?.role === 'ADMIN' && (
                        <button
                            onClick={() => setShowProfileManager(true)}
                            aria-label="Gestionar perfiles"
                            className="inline-flex items-center justify-center gap-2 min-h-11 min-w-11 px-3 lg:px-4 shrink-0 bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200 rounded-2xl text-sm font-bold transition-colors shadow-sm"
                        >
                            <Briefcase className="w-5 h-5" />
                            <span className="hidden lg:inline">Gestionar</span>
                        </button>
                    )}
                </nav>
            </header>

            {/* MODALS */}
            {showUserSettings && (
                <UserSettingsModal
                    isOpen={showUserSettings}
                    onClose={() => setShowUserSettings(false)}
                    profile={activeProfile}
                    onUpdate={refreshData}
                />
            )}
            {showProfileManager && activeProfile?.role === 'ADMIN' && (
                <ProfileManagerModal
                    isOpen={showProfileManager}
                    onClose={() => setShowProfileManager(false)}
                    currentUser={activeProfile}
                />
            )}
            {showOnboarding && !isImpersonating && (
                <OnboardingIntro
                    profileId={activeProfile.id}
                    hasCashAccount={(activeProfile.accounts || []).length > 0}
                    onClose={() => setShowOnboarding(false)}
                    onNavigate={(tab, intent) => {
                        setShowOnboarding(false);
                        // updateTab limpia la intencion, asi que se fija despues.
                        updateTab(tab);
                        setOnboardingIntent(intent ?? null);
                    }}
                />
            )}

            {/* DASHBOARD CONTENT */}
            {activeProfile ? (
                <>
                    {/* KPI CARDS — 2×2 en móvil (las dos de saldo a lo ancho),
                        4 columnas en escritorio. Las cifras se calculan arriba;
                        KpiCard solo las presenta. */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5">
                        <KpiCard
                            hero
                            className="col-span-2 lg:col-span-1"
                            label="Dinero disponible"
                            value={formatMoney(balance)}
                            valueClassName={balance >= 0 ? 'text-indigo-600 dark:text-indigo-400' : 'text-red-700 dark:text-red-400'}
                            icon={<WalletIcon className="w-4 h-4" />}
                        >
                            {bankBalance > 0 && <span className="text-zinc-600 dark:text-zinc-300">Banco <span className="blur-sensitive">{formatMoney(bankBalance)}</span></span>}
                            {cashBalance > 0 && <span className="text-zinc-600 dark:text-zinc-300">Efectivo <span className="blur-sensitive">{formatMoney(cashBalance)}</span></span>}
                            {walletBalance > 0 && <span className="text-zinc-600 dark:text-zinc-300">Billetera <span className="blur-sensitive">{formatMoney(walletBalance)}</span></span>}
                        </KpiCard>

                        <KpiCard
                            hero
                            className="col-span-2 lg:col-span-1"
                            label="Patrimonio neto"
                            value={formatMoney(netWorth)}
                            valueClassName={netWorth >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}
                            icon={<TrendingUpIcon className="w-4 h-4" />}
                        >
                            <span className="text-zinc-600 dark:text-zinc-300">Cuentas y metas menos deudas</span>
                        </KpiCard>

                        <KpiCard
                            // Hasta que el cliente conoce la fecha, el mes es enero
                            // de 2000 (ver currentDate): sin esto, el HTML del
                            // servidor pintaba un instante ingresos y gastos falsos.
                            loading={!selectedDate}
                            label="Ingresos del mes"
                            value={`+${formatMoney(totalMonthlyIncome)}`}
                            valueClassName="text-emerald-700 dark:text-emerald-400"
                            icon={<DollarSignIcon className="w-4 h-4" />}
                        >
                            <span className="text-zinc-600 dark:text-zinc-300">Gastos <span className="text-red-700 dark:text-red-400 blur-sensitive">{formatMoney(totalExpenses)}</span></span>
                        </KpiCard>

                        <KpiCard
                            label="Deuda total"
                            value={`-${formatMoney(totalCreditDebt)}`}
                            valueClassName="text-red-700 dark:text-red-400"
                            icon={<CardIcon className="w-4 h-4" />}
                        >
                            <span className="text-zinc-600 dark:text-zinc-300">Tarjetas y préstamos</span>
                        </KpiCard>
                    </div>

                    {/* TABS NAVIGATION — barra inferior fija en móvil (al alcance
                        del pulgar, sin tener que volver arriba), píldora fija
                        arriba en escritorio. */}
                    <nav
                        aria-label="Secciones"
                        className="fixed inset-x-0 bottom-0 z-40 max-md:mb-0! border-t border-zinc-200 dark:border-zinc-800 bg-surface/95 dark:bg-zinc-900/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom)] md:sticky md:top-4 md:bottom-auto md:inset-x-auto md:mx-auto md:max-w-5xl md:rounded-2xl md:border md:p-1.5 md:shadow-lg md:shadow-zinc-900/5"
                    >
                        <ul className="grid grid-cols-6 md:flex md:gap-1">
                            {DASHBOARD_TABS.map(({ id, label, Icon }) => {
                                const activo = activeTab === id;
                                return (
                                    <li key={id} className="md:flex-1">
                                        <button
                                            onClick={() => updateTab(id)}
                                            aria-current={activo ? 'page' : undefined}
                                            className={`w-full min-h-14 md:min-h-11 flex flex-col md:flex-row items-center justify-center gap-0.5 md:gap-2 px-1 md:px-4 md:rounded-xl transition-colors ${activo ? 'text-indigo-600 dark:text-indigo-400 md:bg-indigo-600 md:text-white md:dark:bg-zinc-50 md:dark:text-zinc-900 md:shadow-sm' : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white md:hover:bg-zinc-100 md:dark:hover:bg-zinc-800'}`}
                                        >
                                            <span className={`inline-flex items-center justify-center h-7 w-12 md:w-auto md:h-auto rounded-full transition-colors ${activo ? 'bg-indigo-600/12 dark:bg-indigo-400/15 md:bg-transparent md:dark:bg-transparent' : ''}`}>
                                                <Icon size={18} />
                                            </span>
                                            <span className={`text-[10px] md:text-sm tracking-tight ${activo ? 'font-bold' : 'font-semibold'}`}>{label}</span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </nav>

                    {/* TABS CONTENT */}
                    <div className="min-h-[500px]">
                        {activeTab === 'accounts' && (
                            <AccountsTab
                                // key ligada a la intencion: "Cuentas" ya es la
                                // pestaña activa por defecto, asi que navegar aqui
                                // desde la bienvenida no la remonta y su estado
                                // inicial (el asistente abierto) nunca se releia.
                                key={`accounts-${onboardingIntent ?? 'none'}`}
                                accounts={activeProfile.accounts || []}
                                profileId={activeProfile.id}
                                onUpdate={refreshData}
                                autoOpenWizard={onboardingIntent === 'new-account'}
                            />
                        )}

                        {activeTab === 'incomes' && (
                            <IncomesTab
                                key={`incomes-${onboardingIntent ?? 'none'}`}
                                incomes={activeProfile.incomes || []}
                                salaries={allSalaries}
                                accounts={activeProfile.accounts || []}
                                profileId={activeProfile.id}
                                onUpdate={refreshData}
                                autoOpenWizard={onboardingIntent === 'new-income'}
                            />
                        )}

                        {/* Gastos y Panorama filtran por mes: mientras no hay
                            fecha real, esqueleto en vez de datos de enero de 2000. */}
                        {!selectedDate && (activeTab === 'expenses' || activeTab === 'budgets') && (
                            <div role="status" aria-label="Cargando el mes" className="space-y-3">
                                <div className={`${skeleton} h-10 w-48`} />
                                <div className={`${skeleton} h-32`} />
                                <div className={`${skeleton} h-20`} />
                                <div className={`${skeleton} h-20`} />
                            </div>
                        )}

                        {selectedDate && activeTab === 'expenses' && (
                            <ExpensesTab
                                expenses={expensesList}
                                allExpenses={activeProfile?.expenses?.filter((e) => !esPagoDeDeuda(e)) || []}
                                totalIncome={totalMonthlyIncome}
                                creditCards={activeProfile.creditCards || []}
                                accounts={activeProfile.accounts || []}
                                categories={activeProfile.categories || []}
                                profileId={activeProfile.id}
                                profileName={activeProfile.name}
                                onUpdate={refreshData}
                            />
                        )}

                        {activeTab === 'goals' && (
                            <GoalsTab
                                goals={activeProfile.goals || []}
                                accounts={activeProfile.accounts || []}
                                profileId={activeProfile.id}
                                onUpdate={refreshData}
                            />
                        )}

                        {activeTab === 'debts' && (
                            <DebtsTab
                                key={`debts-${onboardingIntent ?? 'none'}`}
                                creditCards={activeProfile.creditCards || []}
                                loans={activeProfile.loans || []}
                                accounts={activeProfile.accounts || []}
                                profileId={activeProfile.id}
                                profileName={activeProfile.name}
                                onUpdate={refreshData}
                                autoOpenCardWizard={onboardingIntent === 'new-card'}
                            />
                        )}

                        {selectedDate && activeTab === 'budgets' && (
                            <BudgetsTab
                                categories={activeProfile.categories || []}
                                expenses={expensesList}
                                allExpenses={activeProfile?.expenses?.filter((e) => !esPagoDeDeuda(e)) || []}
                                creditCards={activeProfile.creditCards || []}
                                accounts={activeProfile.accounts || []}
                                incomes={additionalIncomes}
                                salaries={allSalaries}
                                profileId={activeProfile.id}
                                totalIncome={totalMonthlyIncome}
                                totalDebtPayments={totalDebtPayments}
                                totalSavings={totalGoalsSaved}
                                totalCash={balance}
                                currentMonth={selectedMonth}
                                currentYear={selectedYear}
                                onUpdate={refreshData}
                            />
                        )}
                    </div>
                </>
            ) : (
                <div className="text-center py-20 space-y-4">
                    <div className="w-16 h-16 mx-auto bg-zinc-100 dark:bg-zinc-800 rounded-full animate-pulse" />
                    <div className="space-y-2">
                        <div className="h-6 w-48 mx-auto bg-zinc-100 dark:bg-zinc-800 rounded-lg animate-pulse" />
                        <div className="h-4 w-32 mx-auto bg-zinc-100 dark:bg-zinc-800 rounded-lg animate-pulse" />
                    </div>
                </div>
            )}
        </div>
    );
}
