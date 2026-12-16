'use client';

import { useState, useRef, useEffect } from 'react';
import { ProfileWithData } from '@/types';
type Account = ProfileWithData['accounts'][number];

import { deleteAccount } from '@/app/actions/budget';
import { confirmDelete } from '@/components/shared/DeleteConfirmation';
import { PlusIcon, WalletIcon, PiggyBankIcon, BanknoteIcon, EyeIcon, PencilIcon, Trash2Icon, LockIcon } from '@animateicons/react/lucide';
import { ArrowLeftRightIcon } from '@animateicons/react/lucide';
import { Landmark, MoreHorizontal } from 'lucide-react';
import EmptyState from '@/components/shared/EmptyState';
import { btnPrimary, btnSecondary, sectionTitle } from '@/components/ui/styles';
import { formatMoney } from '@/lib/utils';
import { toast } from 'sonner';
import AccountWizard from '@/components/accounts/AccountWizard';
import TransferModal from '@/components/accounts/TransferModal';
import AccountHistoryModal from '@/components/accounts/AccountHistoryModal';
import { formatEnTimezonaDeNegocio } from '@/lib/dates';
import { mensajeDeError } from '@/lib/error-usuario';

interface AccountsTabProps {
    accounts: Account[];
    profileId: number;
    onUpdate: () => void;
    /** La bienvenida pide abrir el alta de cuenta nada mas entrar aqui. */
    autoOpenWizard?: boolean;
}

// ── Menú contextual de 3 puntos ────────────────────────────────────────────
function AccountMenu({
    account,
    onView,
    onEdit,
    onDelete,
}: {
    account: Account;
    onView: () => void;
    onEdit: () => void;
    onDelete: () => void;
}) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleClick(e: MouseEvent) {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        }
        function handleKey(e: KeyboardEvent) {
            if (e.key === 'Escape') setOpen(false);
        }
        document.addEventListener('mousedown', handleClick);
        document.addEventListener('keydown', handleKey);
        return () => {
            document.removeEventListener('mousedown', handleClick);
            document.removeEventListener('keydown', handleKey);
        };
    }, []);

    return (
        <div ref={ref} className="relative z-20" onClick={e => e.stopPropagation()}>
            <button
                onClick={() => setOpen(o => !o)}
                className="inline-flex items-center justify-center size-11 rounded-2xl bg-black/5 dark:bg-white/15 hover:bg-black/10 dark:hover:bg-white/25 transition-colors"
                aria-label={`Opciones de ${account.name}`}
                aria-haspopup="menu"
                aria-expanded={open}
            >
                <MoreHorizontal className="w-5 h-5" />
            </button>

            {open && (
                <div role="menu" className="absolute right-0 top-12 z-50 w-48 bg-surface dark:bg-zinc-800 rounded-2xl shadow-2xl border border-zinc-100 dark:border-zinc-700 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                    <button
                        onClick={() => { setOpen(false); onView(); }}
                        role="menuitem" className="w-full min-h-11 flex items-center gap-3 px-4 py-3 text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors"
                    >
                        <EyeIcon className="w-4 h-4 text-indigo-500" />
                        Ver movimientos
                    </button>
                    <button
                        onClick={() => { setOpen(false); onEdit(); }}
                        role="menuitem" className="w-full min-h-11 flex items-center gap-3 px-4 py-3 text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors"
                    >
                        <PencilIcon className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                        Editar cuenta
                    </button>
                    {!account.isDefault && (
                        <>
                            <div className="h-px bg-zinc-100 dark:bg-zinc-700 mx-3" />
                            <button
                                onClick={() => { setOpen(false); onDelete(); }}
                                role="menuitem" className="w-full min-h-11 flex items-center gap-3 px-4 py-3 text-sm font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                            >
                                <Trash2Icon className="w-4 h-4" />
                                Eliminar
                            </button>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}

// ── Componente principal ───────────────────────────────────────────────────
export default function AccountsTab({ accounts, profileId, onUpdate, autoOpenWizard = false }: AccountsTabProps) {
    // La bienvenida manda aqui con la intencion de crear una cuenta, asi que el
    // asistente arranca abierto: al recien llegado no se le deja ante una pestaña
    // vacia buscando el boton. Va en el estado inicial y no en un efecto porque
    // la pestaña se monta de cero al navegar, y un setState dentro de un efecto
    // dispararia un render en cascada.
    const [isCreating, setIsCreating] = useState(autoOpenWizard);
    const [isTransferring, setIsTransferring] = useState(false);
    // modal unificado: null = cerrado, 'movements' | 'settings' = pestaña inicial
    const [modalAccount, setModalAccount] = useState<Account | null>(null);
    const [modalTab, setModalTab] = useState<'movements' | 'settings'>('movements');

    const openModal = (acc: Account, tab: 'movements' | 'settings') => {
        setModalAccount(acc);
        setModalTab(tab);
    };

    const handleDelete = async (id: number) => {
        confirmDelete(async () => {
            try {
                await deleteAccount(id);
                toast.success('Cuenta eliminada');
                onUpdate();
            } catch (error) {
                toast.error(mensajeDeError(error, 'Error eliminando la cuenta'));
            }
        }, 'Eliminar cuenta', '¿Seguro que deseas eliminar esta cuenta?');
    };

    const getIcon = (type: string) => {
        switch (type) {
            case 'BANK':    return <Landmark className="w-5 h-5" />;
            case 'CASH':    return <BanknoteIcon className="w-5 h-5" />;
            case 'SAVINGS': return <PiggyBankIcon className="w-5 h-5" />;
            case 'WALLET':  return <WalletIcon className="w-5 h-5" />;
            default:        return <WalletIcon className="w-5 h-5" />;
        }
    };

    const getTypeName = (type: string) => {
        switch (type) {
            case 'BANK':    return 'Banco';
            case 'CASH':    return 'Efectivo';
            case 'SAVINGS': return 'Ahorro';
            case 'WALLET':  return 'Billetera';
            default:        return type;
        }
    };

    // Agrupar por propósito
    const spendingAccounts = accounts.filter(acc => acc.purpose !== 'SAVINGS');
    const savingsAccounts = accounts.filter(acc => acc.purpose === 'SAVINGS');

    const totalSpending = spendingAccounts.reduce((sum, acc) => sum + acc.balance, 0);
    const totalSavings = savingsAccounts.reduce((sum, acc) => sum + acc.balance, 0);
    const totalBalance = totalSpending + totalSavings;

    const renderAccountCard = (acc: Account) => (
        <div
            key={acc.id}
            className={`
                relative group rounded-3xl p-5 md:p-6 shadow-sm
                hover:shadow-lg transition-[box-shadow,transform] duration-200 md:hover:-translate-y-0.5
                ${acc.type === 'BANK'
                    ? 'bg-gradient-to-br from-blue-100 to-blue-200 dark:from-blue-600 dark:to-blue-800 text-blue-800 dark:text-white'
                    : ''}
                ${acc.type === 'CASH'
                    ? 'bg-gradient-to-br from-teal-100 to-teal-200 dark:from-teal-600 dark:to-teal-800 text-teal-800 dark:text-white'
                    : ''}
                ${acc.type === 'WALLET'
                    ? 'bg-gradient-to-br from-pink-100 to-pink-200 dark:from-pink-600 dark:to-pink-800 text-pink-800 dark:text-white'
                    : ''}
                ${acc.type === 'SAVINGS'
                    ? 'bg-gradient-to-br from-purple-100 to-purple-200 dark:from-purple-600 dark:to-purple-800 text-purple-800 dark:text-white'
                    : ''}
                ${!['BANK','CASH','WALLET','SAVINGS'].includes(acc.type)
                    ? 'bg-surface dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white' : ''}
            `}
        >
            {/* Toda la tarjeta abre los movimientos: es un botón real que la
                cubre (teclado y lector de pantalla incluidos); el menú queda
                por encima con su propio botón. */}
            <button
                type="button"
                onClick={() => openModal(acc, 'movements')}
                aria-label={`Ver movimientos de ${acc.name}`}
                className="absolute inset-0 z-10 rounded-3xl focus-visible:outline-offset-[-4px]"
            />

            {/* Decoración de fondo */}
            <div aria-hidden="true" className="absolute inset-0 overflow-hidden rounded-3xl pointer-events-none">
                <div className="absolute top-0 right-0 -mr-10 -mt-10 w-40 h-40 bg-white/20 dark:bg-white/10 rounded-full blur-3xl" />
            </div>

            <div className="relative flex flex-col gap-4 pointer-events-none">
                {/* Fila superior: ícono + tipo/nombre + menú */}
                <div className="flex items-center gap-3">
                    <div aria-hidden="true" className="inline-flex items-center justify-center size-11 shrink-0 rounded-2xl bg-black/10 dark:bg-white/20">
                        {getIcon(acc.type)}
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">
                            {getTypeName(acc.type)}
                        </p>
                        <h4 className="text-base md:text-lg font-bold truncate leading-tight">{acc.name}</h4>
                    </div>
                    <div className="pointer-events-auto">
                        <AccountMenu
                            account={acc}
                            onView={() => openModal(acc, 'movements')}
                            onEdit={() => openModal(acc, 'settings')}
                            onDelete={() => handleDelete(acc.id)}
                        />
                    </div>
                </div>

                <div>
                    <p className="text-[1.75rem] md:text-3xl font-black tracking-tight tabular-nums leading-none blur-sensitive">
                        {acc.symbol || '$'}{acc.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </p>
                    {acc.lockDate && new Date(acc.lockDate) > new Date() && (
                        <p className="text-xs mt-2 opacity-80 flex items-center gap-1.5">
                            <LockIcon size={12} />
                            Bloqueado hasta {formatEnTimezonaDeNegocio(acc.lockDate, { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                    )}
                </div>
            </div>
        </div>
    );

    return (
        <div className="space-y-6 md:space-y-8 animate-in fade-in duration-500 md:pt-2">

            {/* ── Encabezado ── */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <h2 className={sectionTitle}>Cuentas y efectivo</h2>
                    {/* "Total en cuentas" incluye los ahorros; el KPI "Dinero
                        disponible" de arriba no. Antes los dos se llamaban
                        "disponible" con cifras distintas. */}
                    <p className="text-sm text-zinc-600 dark:text-zinc-300 mt-1">
                        Total en cuentas
                        <span className="ml-2 font-bold text-base text-emerald-700 dark:text-emerald-400 tabular-nums blur-sensitive">
                            {formatMoney(totalBalance)}
                        </span>
                    </p>
                </div>
                <div className="grid grid-cols-2 sm:flex gap-2">
                    <button onClick={() => setIsTransferring(true)} className={btnSecondary}>
                        <ArrowLeftRightIcon className="w-4 h-4" />
                        Transferir
                    </button>
                    <button onClick={() => setIsCreating(true)} className={btnPrimary}>
                        <PlusIcon className="w-4 h-4" />
                        Nueva cuenta
                    </button>
                </div>
            </div>

            {/* ── Modales ── */}
            {isCreating && (
                <AccountWizard
                    profileId={profileId}
                    onClose={() => setIsCreating(false)}
                    onSuccess={() => { setIsCreating(false); onUpdate(); }}
                />
            )}

            {isTransferring && (
                <TransferModal
                    accounts={accounts}
                    onClose={() => setIsTransferring(false)}
                    onSuccess={onUpdate}
                />
            )}

            {modalAccount && (
                <AccountHistoryModal
                    account={modalAccount}
                    initialTab={modalTab}
                    onClose={() => setModalAccount(null)}
                    onUpdate={onUpdate}
                />
            )}

            {/* ── Sección: Cuentas (SPENDING) ── */}
            {spendingAccounts.length > 0 && (
                <section className="space-y-3">
                    <div className="flex items-baseline justify-between gap-3">
                        <h3 className="text-base font-bold text-zinc-700 dark:text-zinc-200">Cuentas</h3>
                        <span className="text-sm font-bold text-zinc-600 dark:text-zinc-300 tabular-nums blur-sensitive">
                            {formatMoney(totalSpending)}
                        </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-5">
                        {spendingAccounts.map(renderAccountCard)}
                    </div>
                </section>
            )}

            {/* ── Sección: Ahorros (SAVINGS) ── */}
            {savingsAccounts.length > 0 && (
                <section className="space-y-3">
                    <div className="flex items-baseline justify-between gap-3">
                        <h3 className="text-base font-bold text-zinc-700 dark:text-zinc-200">Ahorros</h3>
                        <span className="text-sm font-bold text-zinc-600 dark:text-zinc-300 tabular-nums blur-sensitive">
                            {formatMoney(totalSavings)}
                        </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-5">
                        {savingsAccounts.map(renderAccountCard)}
                    </div>
                </section>
            )}

            {/* Estado vacío */}
            {accounts.length === 0 && !isCreating && (
                <EmptyState
                    icon={<Landmark className="w-8 h-8" />}
                    title="Sin cuentas activas"
                    description="Agrega tu primera cuenta bancaria o de efectivo para empezar a llevar el control."
                    actionLabel="Crear cuenta"
                    onAction={() => setIsCreating(true)}
                />
            )}
        </div>
    );
}
