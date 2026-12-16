'use client';
import ModalShell from '@/components/ui/ModalShell';
import { btnGhost, btnPrimary } from '@/components/ui/styles';

import { useState } from 'react';
import { createAccount } from '@/app/actions/budget';
import { toast } from 'sonner';
import { useScrollLock } from '@/hooks/useScrollLock';
import { Landmark, Wallet, PiggyBank, ArrowRight } from "lucide-react";
import { SmartMoneyInput } from '@/components/shared/SmartMoneyInput';
import { parseDateOnly } from '@/lib/dates';
import { mensajeDeError } from '@/lib/error-usuario';

interface AccountWizardProps {
    profileId: number;
    onClose: () => void;
    onSuccess: () => void;
}

type AccountType = 'BANK' | 'CASH' | 'WALLET' | 'SAVINGS';
type AccountPurpose = 'SPENDING' | 'SAVINGS';

// Nota: este asistente solo CREA cuentas. La edición de una cuenta existente
// vive en AccountHistoryModal (pestaña "Configuración") — este componente
// nunca se renderiza con datos para editar, así que no soporta ese modo.
export default function AccountWizard({ profileId, onClose, onSuccess }: AccountWizardProps) {
    const [step, setStep] = useState(1);
    const [type, setType] = useState<AccountType | null>(null);
    const [purpose, setPurpose] = useState<AccountPurpose>('SPENDING');
    const [name, setName] = useState('');
    const [balance, setBalance] = useState('');
    const [lockDate, setLockDate] = useState('');
    const [symbol, setSymbol] = useState('');
    const [loading, setLoading] = useState(false);

    useScrollLock(true);

    const handleTypeSelect = (selectedType: AccountType) => {
        setType(selectedType);
        if (selectedType === 'CASH') {
            setName('Efectivo');
            setPurpose('SPENDING');
        } else if (selectedType === 'WALLET') {
            setName('');
            setPurpose('SPENDING');
        } else if (selectedType === 'SAVINGS') {
            setName('');
            setPurpose('SAVINGS');
        } else {
            setName('');
            setPurpose('SPENDING');
        }
        setStep(2);
    };

    const handleSubmit = async () => {
        if (!type || !name || !balance) return;

        const balanceNum = parseFloat(balance);
        if (balanceNum < 0) {
            toast.error("El saldo no puede ser negativo");
            return;
        }

        setLoading(true);
        try {
            await createAccount(name, type, parseFloat(balance), profileId, lockDate ? parseDateOnly(lockDate) : undefined, purpose, type === 'WALLET' ? symbol : undefined);
            toast.success("¡Cuenta creada!");
            onSuccess();
            onClose();
        } catch (error) {
            toast.error(mensajeDeError(error, "Error al crear cuenta"));
        } finally {
            setLoading(false);
        }
    };

    return (
        <ModalShell
            onClose={onClose}
            title="Nueva cuenta"
            subtitle={`Paso ${step} de 2`}
            maxWidthClass="sm:max-w-2xl"
            footer={step === 2 ? (
                <div className="flex justify-end gap-3">
                    {step === 2 && (
                        <button
                            onClick={() => setStep(1)}
                            className={btnGhost}
                        >
                            Atrás
                        </button>
                    )}
                    {step === 2 && (
                        <button
                            onClick={handleSubmit}
                            disabled={!name || !balance || loading}
                            className={`${btnPrimary} flex-1 sm:flex-none`}
                        >
                            {loading ? 'Creando...' : 'Crear Cuenta'}
                            <ArrowRight className="w-5 h-5" />
                        </button>
                    )}
                </div>
            ) : undefined}
        >
                <div>
                    {step === 1 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <OptionCard
                                icon={<Landmark className="w-8 h-8 text-blue-500 lucide-animated" />}
                                title="Cuenta Bancaria"
                                description="Corriente o Ahorros básicos"
                                onClick={() => handleTypeSelect('BANK')}
                            />
                            {/* Opción de Efectivo eliminada para forzar regla de instancia única de efectivo */}
                            <OptionCard
                                icon={<Wallet className="w-8 h-8 text-purple-500" />}
                                title="Billetera Digital"
                                description="PayPal, Yappy, Binance..."
                                onClick={() => handleTypeSelect('WALLET')}
                            />
                            <OptionCard
                                icon={<PiggyBank className="w-8 h-8 text-pink-500" />}
                                title="Ahorros Bloqueados"
                                description="Cuenta blindada para metas"
                                onClick={() => handleTypeSelect('SAVINGS')}
                            />
                        </div>
                    ) : (
                        <div className="space-y-6 animate-in slide-in-from-right-10 duration-300">
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">Nombre de la cuenta</label>
                                <input aria-label="Nombre de la cuenta"
                                    type="text"
                                    value={name} maxLength={100}
                                    onChange={(e) => setName(e.target.value)}
                                    disabled={type === 'CASH'}
                                    className="w-full bg-zinc-50 dark:bg-zinc-800 border-2 border-zinc-100 dark:border-zinc-700 rounded-xl p-4 text-lg font-bold outline-none focus:border-indigo-500 transition-colors disabled:opacity-75 disabled:cursor-not-allowed"
                                    placeholder={type === 'BANK' ? 'Ej: Banco General' : type === 'WALLET' ? 'Ej: Binance' : 'Nombre...'}
                                    autoFocus
                                />
                                {type === 'CASH' && <p className="text-xs text-amber-700 dark:text-amber-400">El nombre es fijo para cuentas de efectivo.</p>}
                            </div>

                            {type === 'WALLET' && (
                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">Activo / Símbolo</label>
                                    <input aria-label="Activo / Símbolo"
                                        type="text"
                                        value={symbol} maxLength={10}
                                        onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                                        className="w-full bg-zinc-50 dark:bg-zinc-800 border-2 border-zinc-100 dark:border-zinc-700 rounded-xl p-4 text-lg font-bold outline-none focus:border-indigo-500 transition-colors"
                                        placeholder="Ej: BTC, ETH, USDT, BNB"
                                    />
                                    <p className="text-xs text-zinc-600 dark:text-zinc-300">
                                        Símbolo del activo cripto (opcional, pero útil para transferencias con tipo de cambio)
                                    </p>
                                </div>
                            )}

                            {/* PURPOSE SELECTOR - Only for BANK type */}
                            {type === 'BANK' && (
                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">Propósito de la cuenta</label>
                                    <div className="flex bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl">
                                        <button
                                            onClick={() => setPurpose('SPENDING')}
                                            className={`flex-1 py-3 px-4 rounded-lg font-bold text-sm transition-all ${purpose === 'SPENDING' ? 'bg-white dark:bg-zinc-700 shadow-sm text-zinc-900 dark:text-white' : 'text-zinc-500 hover:text-zinc-700'}`}
                                        >
                                            Uso diario
                                        </button>
                                        <button
                                            onClick={() => setPurpose('SAVINGS')}
                                            className={`flex-1 py-3 px-4 rounded-lg font-bold text-sm transition-all ${purpose === 'SAVINGS' ? 'bg-white dark:bg-zinc-700 shadow-sm text-zinc-900 dark:text-white' : 'text-zinc-500 hover:text-zinc-700'}`}
                                        >
                                            Ahorro
                                        </button>
                                    </div>
                                    <p className="text-xs text-zinc-600 dark:text-zinc-300">
                                        {purpose === 'SPENDING' ? 'Cuenta para gastos diarios e ingresos' : 'Cuenta para ahorrar dinero'}
                                    </p>
                                </div>
                            )}
                            <div className="space-y-2">
                                <label className="text-sm font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">Saldo Inicial</label>
                                <div className="relative">
                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 font-bold">$</span>
                                    <SmartMoneyInput aria-label="Saldo inicial"
                                        value={balance}
                                        onMoneyChange={setBalance}
                                        className="w-full bg-zinc-50 dark:bg-zinc-800 border-2 border-zinc-100 dark:border-zinc-700 rounded-xl p-4 pl-8 text-lg font-bold outline-none focus:border-indigo-500 transition-colors"
                                        placeholder="0.00"
                                    />
                                </div>
                            </div>

                            {/* LOCK DATE FIELD FOR SAVINGS PURPOSE */}
                            {purpose === 'SAVINGS' && (
                                <div className="space-y-2 bg-pink-50 dark:bg-pink-900/10 p-4 rounded-xl border border-pink-100 dark:border-pink-900/30">
                                    <label className="text-sm font-bold text-pink-600 dark:text-pink-400 uppercase tracking-wider flex items-center gap-2">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                                        Bloquear Retiros Hasta
                                    </label>
                                    <input aria-label="Bloquear Retiros Hasta"
                                        type="date"
                                        value={lockDate}
                                        onChange={(e) => setLockDate(e.target.value)}
                                        className="w-full bg-white dark:bg-zinc-900 border-2 border-pink-200 dark:border-pink-900/50 rounded-xl p-4 text-lg font-bold outline-none focus:border-pink-500 transition-colors"
                                    />
                                    <p className="text-xs text-pink-500">
                                        No podrás usar este dinero para gastos hasta la fecha seleccionada. Solo depósitos.
                                    </p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
        </ModalShell>
    );
}

function OptionCard({ icon, title, description, onClick }: { icon: React.ReactNode, title: string, description: string, onClick: () => void }) {
    return (
        <button
            onClick={onClick}
            className="flex flex-col items-center text-center p-6 rounded-2xl border-2 border-zinc-100 dark:border-zinc-800 hover:border-indigo-500 dark:hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-all group"
        >
            <div className="mb-4 transform group-hover:scale-110 transition-transform duration-300 bg-white dark:bg-zinc-800 p-4 rounded-full shadow-sm">
                {icon}
            </div>
            <h3 className="text-lg font-black text-zinc-900 dark:text-white mb-1">{title}</h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-300 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors">{description}</p>
        </button>
    );
}
