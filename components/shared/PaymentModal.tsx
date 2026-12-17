'use client';
import ModalShell from '@/components/ui/ModalShell';
import { btnGhost, btnPrimary } from '@/components/ui/styles';

import { useState } from 'react';
import { toast } from 'sonner';
import { calculateMinimumPayment } from '@/lib/financial-engine';
import { formatMoney } from '@/lib/utils';
import { CheckIcon } from '@animateicons/react/lucide';
import { useScrollLock } from '@/hooks/useScrollLock';
import { SmartMoneyInput } from '@/components/shared/SmartMoneyInput';
import { mensajeDeError } from '@/lib/error-usuario';

interface PaymentModalProps {
    card: {
        id: number;
        name: string;
        balance: number;
        interestRate: number;
        insuranceRate: number;
        minPaymentPercentage: number;
        itbmsRate: number;
        minPaymentFloor: number;
    };
    accounts: Array<{
        id: number;
        name: string;
        balance: number;
    }>;
    onConfirm: (cardId: number, amount: number, accountId: number) => Promise<void>;
    onClose: () => void;
}

export default function PaymentModal({ card, accounts, onConfirm, onClose }: PaymentModalProps) {
    const [paymentType, setPaymentType] = useState<'MINIMUM' | 'TOTAL' | 'CUSTOM'>('MINIMUM');
    const [customAmount, setCustomAmount] = useState('');
    const [selectedAccountId, setSelectedAccountId] = useState<number | null>(null);
    const [loading, setLoading] = useState(false);

    useScrollLock(true);

    const minPayment = calculateMinimumPayment(
        card.balance,
        card.interestRate,
        card.insuranceRate,
        card.minPaymentPercentage || 3.0,
        card.itbmsRate || 0.07,
        card.minPaymentFloor || 0
    );

    const getAmount = () => {
        switch (paymentType) {
            case 'MINIMUM': return minPayment;
            case 'TOTAL': return card.balance;
            case 'CUSTOM': return parseFloat(customAmount) || 0;
        }
    };

    const amount = getAmount();
    const selectedAccount = accounts.find(a => a.id === selectedAccountId);
    const hasEnoughFunds = selectedAccount ? selectedAccount.balance >= amount : false;
    const isValid = amount > 0 && amount <= card.balance && selectedAccountId && hasEnoughFunds;

    const handleConfirm = async () => {
        if (!isValid || !selectedAccountId) return;
        setLoading(true);
        try {
            await onConfirm(card.id, amount, selectedAccountId);
            onClose();
        } catch (error) {
            toast.error(mensajeDeError(error, 'Error al procesar el pago'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <ModalShell
            onClose={onClose}
            title="Pagar tarjeta"
            subtitle={<>{card.name} · Saldo <span className="tabular-nums">{formatMoney(card.balance)}</span></>}
            maxWidthClass="sm:max-w-md"
            footer={<div className="flex gap-3">
                    <button
                        onClick={onClose}
                        className={`${btnGhost} flex-1`}
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={handleConfirm}
                        disabled={!isValid || loading}
                        className={`${btnPrimary} flex-1`}
                    >
                        {loading ? (
                            <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        ) : (
                            <>
                                <CheckIcon className="w-4 h-4" />
                                Confirmar
                            </>
                        )}
                    </button>
            </div>}
        >
                <div className="space-y-3">

                    {/* Payment type - horizontal row on small screens */}
                    <div className="grid grid-cols-3 gap-2">
                        <button
                            onClick={() => setPaymentType('MINIMUM')}
                            className={`p-3 rounded-xl border-2 text-center transition-all ${
                                paymentType === 'MINIMUM'
                                    ? 'border-zinc-900 dark:border-white bg-zinc-50 dark:bg-zinc-800'
                                    : 'border-zinc-200 dark:border-zinc-700 hover:border-zinc-300'
                            }`}
                        >
                            <p className="text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">Mínimo</p>
                            <p className="text-sm font-black text-zinc-900 dark:text-white mt-0.5">{formatMoney(minPayment)}</p>
                        </button>
                        <button
                            onClick={() => setPaymentType('TOTAL')}
                            className={`p-3 rounded-xl border-2 text-center transition-all ${
                                paymentType === 'TOTAL'
                                    ? 'border-zinc-900 dark:border-white bg-zinc-50 dark:bg-zinc-800'
                                    : 'border-zinc-200 dark:border-zinc-700 hover:border-zinc-300'
                            }`}
                        >
                            <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase">Total</p>
                            <p className="text-sm font-black text-zinc-900 dark:text-white mt-0.5">{formatMoney(card.balance)}</p>
                        </button>
                        <button
                            onClick={() => setPaymentType('CUSTOM')}
                            className={`p-3 rounded-xl border-2 text-center transition-all ${
                                paymentType === 'CUSTOM'
                                    ? 'border-zinc-900 dark:border-white bg-zinc-50 dark:bg-zinc-800'
                                    : 'border-zinc-200 dark:border-zinc-700 hover:border-zinc-300'
                            }`}
                        >
                            <p className="text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">Otro</p>
                            {paymentType === 'CUSTOM' ? (
                                <div className="mt-1 relative">
                                    <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-zinc-500 font-bold text-xs">$</span>
                                    <SmartMoneyInput aria-label="Otro monto a pagar"
                                        value={customAmount}
                                        onMoneyChange={setCustomAmount}
                                        onClick={(e) => { e.stopPropagation(); setPaymentType('CUSTOM'); }}
                                        placeholder="0"
                                        className="w-full pl-5 pr-1 py-0.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-lg font-bold text-sm text-zinc-900 dark:text-white outline-none focus:border-zinc-400 text-center"
                                    />
                                </div>
                            ) : (
                                <p className="text-sm font-black text-zinc-900 dark:text-white mt-0.5">...</p>
                            )}
                        </button>
                    </div>

                    {/* Account selector */}
                    <div>
                        <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5 block">Cuenta de origen</label>
                        <select aria-label="Cuenta de origen"
                            value={selectedAccountId ?? ''}
                            onChange={(e) => setSelectedAccountId(Number(e.target.value) || null)}
                            className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl p-3 font-bold text-sm text-zinc-900 dark:text-white outline-none focus:border-zinc-400"
                        >
                            <option value="">Seleccionar cuenta...</option>
                            {accounts.map(acc => (
                                <option key={acc.id} value={acc.id}>
                                    {acc.name} ({formatMoney(acc.balance)})
                                </option>
                            ))}
                        </select>
                        {selectedAccount && !hasEnoughFunds && (
                            <p className="text-xs text-red-700 dark:text-red-400 mt-1">Fondos insuficientes</p>
                        )}
                    </div>

                    {/* Summary */}
                    {amount > 0 && (
                        <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-xl p-3 flex justify-between items-center">
                            <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300">Vas a pagar</span>
                            <span className="text-lg font-black text-zinc-900 dark:text-white">{formatMoney(amount)}</span>
                        </div>
                    )}
                </div>

        </ModalShell>
    );
}
