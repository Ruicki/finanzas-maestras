'use client';

import { useState } from 'react';
import { ProfileWithData } from '@/types';
import { formatMoney } from '@/lib/utils';
import { deleteCreditCard, payCreditCard, updateCreditCardDetails } from '@/app/actions/budget';
import { toast } from 'sonner';
import { confirmDelete } from '@/components/shared/DeleteConfirmation';
import { PlusIcon, TrendingDownIcon, CreditCardIcon } from '@animateicons/react/lucide';
import { BadgePercentIcon } from '@animateicons/react/lucide';
import UltimateCreditCard from '@/components/cards/UltimateCreditCard';
import CreditCardWizard from '@/components/shared/CreditCardWizard';
import PaymentModal from '@/components/shared/PaymentModal';
import { createCreditCard } from '@/app/actions/budget';
import { mensajeDeError } from '@/lib/error-usuario';

type CreditCard = ProfileWithData['creditCards'][number];
type Account = ProfileWithData['accounts'][number];

interface CreditCardsTabProps {
    creditCards: CreditCard[];
    accounts: Account[];
    profileId: number;
    profileName: string;
    onUpdate: () => void;
}

export default function CreditCardsTab({ creditCards, accounts, profileId, profileName, onUpdate }: CreditCardsTabProps) {
    const [showWizard, setShowWizard] = useState(false);
    const [payingCard, setPayingCard] = useState<CreditCard | null>(null);
    const [editingCard, setEditingCard] = useState<CreditCard | null>(null);

    // Strategy
    const [strategy, setStrategy] = useState<'SNOWBALL' | 'AVALANCHE'>('SNOWBALL');

    // Sort cards
    const activeCards = creditCards.filter(c => Number(c.balance) > 0);
    const inactiveCards = creditCards.filter(c => Number(c.balance) <= 0);

    const sortedActiveCards = [...activeCards].sort((a, b) => {
        if (strategy === 'SNOWBALL') return Number(a.balance) - Number(b.balance);
        return Number(b.interestRate || 0) - Number(a.interestRate || 0);
    });

    const finalSortedCards = [...sortedActiveCards, ...inactiveCards];

    // KPI calculations
    const totalDebt = creditCards.reduce((sum, c) => sum + Number(c.balance), 0);
    const totalLimit = creditCards.reduce((sum, c) => sum + Number(c.limit), 0);
    const totalAvailable = totalLimit - totalDebt;
    const avgUtilization = totalLimit > 0 ? (totalDebt / totalLimit) * 100 : 0;

    async function handleDelete(id: number) {
        confirmDelete(async () => {
            try {
                await deleteCreditCard(id);
                onUpdate();
                toast.success("Tarjeta eliminada");
            } catch (error) {
                toast.error(mensajeDeError(error, "Error eliminando tarjeta"));
            }
        });
    }

    async function handlePayment(cardId: number, amount: number, accountId: number) {
        // No atrapar el error aquí: PaymentModal (quien llama a esta función) necesita
        // que se propague para NO cerrarse como si el pago hubiera funcionado.
        await payCreditCard(cardId, amount, accountId);
        onUpdate();
        toast.success("Pago realizado con éxito");
    }

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-right-8 duration-500">
            {/* KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-surface dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm">
                    <div className="flex items-center gap-2 mb-2">
                        <TrendingDownIcon size={14} className="text-red-700 dark:text-red-400" />
                        <span className="text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">Deuda Total</span>
                    </div>
                    <p className="text-xl font-black text-red-700 dark:text-red-400">{formatMoney(totalDebt)}</p>
                </div>
                <div className="bg-surface dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm">
                    <div className="flex items-center gap-2 mb-2">
                        <CreditCardIcon size={14} className="text-blue-500" />
                        <span className="text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">Disponible</span>
                    </div>
                    <p className="text-xl font-black text-blue-500">{formatMoney(totalAvailable)}</p>
                </div>
                <div className="bg-surface dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm">
                    <div className="flex items-center gap-2 mb-2">
                        <BadgePercentIcon size={14} className="text-amber-700 dark:text-amber-400" />
                        <span className="text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">Utilización</span>
                    </div>
                    <p className={`text-xl font-black ${avgUtilization > 75 ? 'text-red-700 dark:text-red-400' : avgUtilization > 30 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}`}>{avgUtilization.toFixed(0)}%</p>
                </div>
                <div className="bg-surface dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm">
                    <div className="flex items-center gap-2 mb-2">
                        <CreditCardIcon size={14} className="text-zinc-500" />
                        <span className="text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">Tarjetas</span>
                    </div>
                    <p className="text-xl font-black text-zinc-900 dark:text-white">{creditCards.length}</p>
                </div>
            </div>

            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-end gap-4 mb-2">
                <div>
                    <h3 className="text-xl md:text-2xl font-bold text-zinc-800 dark:text-zinc-100 mb-1">Tus Tarjetas</h3>
                    <p className="text-zinc-600 dark:text-zinc-300 text-sm">Gestiona tus límites y fechas de corte.</p>
                </div>

                <div className="flex items-center gap-3">
                    {/* Strategy toggle */}
                    <div className="flex bg-zinc-100 dark:bg-zinc-800 p-1.5 rounded-xl">
                        <button
                            onClick={() => setStrategy('SNOWBALL')}
                            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${strategy === 'SNOWBALL' ? 'bg-white dark:bg-black shadow-sm text-blue-600 dark:text-blue-400' : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'}`}
                        >
                            ❄️ Bola de Nieve
                        </button>
                        <button
                            onClick={() => setStrategy('AVALANCHE')}
                            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${strategy === 'AVALANCHE' ? 'bg-white dark:bg-black shadow-sm text-orange-600 dark:text-orange-400' : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'}`}
                        >
                            🏔️ Avalancha
                        </button>
                    </div>

                    {/* Add button */}
                    <button
                        onClick={() => setShowWizard(true)}
                        className="flex items-center gap-2 bg-indigo-600 dark:bg-white text-white dark:text-zinc-900 px-4 py-2 rounded-xl font-bold hover:scale-[1.02] active:scale-[0.98] transition-all"
                    >
                        <PlusIcon className="w-4 h-4" />
                        <span className="hidden sm:inline">Nueva</span>
                    </button>
                </div>
            </div>

            {/* Strategy explanation */}
            <div className={`p-4 rounded-2xl border mb-6 flex items-start gap-3 ${strategy === 'SNOWBALL' ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-100 dark:border-blue-800 text-blue-800 dark:text-blue-200' : 'bg-orange-50 dark:bg-orange-900/20 border-orange-100 dark:border-orange-800 text-orange-800 dark:text-orange-200'}`}>
                <div className="text-2xl">{strategy === 'SNOWBALL' ? '❄️' : '🏔️'}</div>
                <div>
                    <h4 className="font-bold">Estrategia: {strategy === 'SNOWBALL' ? 'Bola de Nieve' : 'Avalancha'}</h4>
                    <p className="text-sm opacity-80 mt-1">
                        {strategy === 'SNOWBALL'
                            ? "Ataca primero la tarjeta con menor saldo para eliminar deudas rápidamente."
                            : "Ataca primero la tarjeta con mayor tasa de interés para pagar menos a largo plazo."}
                    </p>
                </div>
            </div>

            {/* Cards grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {finalSortedCards.map((card) => (
                    <UltimateCreditCard
                        key={card.id}
                        card={card}
                        cardholderName={profileName}
                        onPay={(c) => setPayingCard(c)}
                        onDelete={(id) => handleDelete(id)}
                        onEdit={() => setEditingCard(card)}
                    />
                ))}

                {/* Empty state */}
                {finalSortedCards.length === 0 && (
                    <div className="col-span-1 md:col-span-2 text-center py-20 text-zinc-600 bg-zinc-100 dark:bg-zinc-900/20 rounded-4xl border border-dashed border-zinc-200 dark:border-zinc-800">
                        <p className="text-4xl mb-4">💳</p>
                        <p className="text-xl font-bold text-zinc-900 dark:text-white">Sin tarjetas registradas</p>
                        <p className="text-sm mt-2 text-zinc-600 dark:text-zinc-300">Agrega tus tarjetas para visualizar deudas y fechas de corte.</p>
                        <button
                            onClick={() => setShowWizard(true)}
                            className="mt-6 px-6 py-3 bg-indigo-600 dark:bg-white text-white dark:text-zinc-900 rounded-xl font-bold hover:scale-105 transition-transform"
                        >
                            Crear Primera Tarjeta
                        </button>
                    </div>
                )}
            </div>

            {/* Wizard modal */}
            {(showWizard || editingCard) && (
                <CreditCardWizard
                    profileId={profileId}
                    onClose={() => { setShowWizard(false); setEditingCard(null); }}
                    onSuccess={() => { onUpdate(); setEditingCard(null); }}
                    onCreate={createCreditCard}
                    onUpdate={updateCreditCardDetails}
                    editingCard={editingCard ? {
                        id: editingCard.id,
                        name: editingCard.name,
                        limit: Number(editingCard.limit),
                        balance: Number(editingCard.balance),
                        cutoffDay: editingCard.cutoffDay,
                        paymentDay: editingCard.paymentDay,
                        interestRate: Number(editingCard.interestRate),
                        annualFee: editingCard.annualFee ? Number(editingCard.annualFee) : undefined,
                        annualFeeMonth: editingCard.annualFeeMonth,
                        bank: editingCard.bank,
                        insuranceRate: editingCard.insuranceRate != null ? Number(editingCard.insuranceRate) : undefined,
                        itbmsRate: editingCard.itbmsRate != null ? Number(editingCard.itbmsRate) : undefined,
                        minPaymentFloor: editingCard.minPaymentFloor != null ? Number(editingCard.minPaymentFloor) : undefined,
                        minPaymentPercentage: editingCard.minPaymentPercentage != null ? Number(editingCard.minPaymentPercentage) : undefined,
                        lateFee: editingCard.lateFee != null ? Number(editingCard.lateFee) : undefined,
                    } : undefined}
                />
            )}

            {/* Payment modal */}
            {payingCard && (
                <PaymentModal
                    card={{
                        id: payingCard.id,
                        name: payingCard.name,
                        balance: Number(payingCard.balance),
                        interestRate: Number(payingCard.interestRate) || 0,
                        insuranceRate: Number(payingCard.insuranceRate) || 0.25,
                        minPaymentPercentage: Number(payingCard.minPaymentPercentage) || 3.0,
                        itbmsRate: Number(payingCard.itbmsRate) || 0.07,
                        minPaymentFloor: Number(payingCard.minPaymentFloor) || 0,
                    }}
                    accounts={accounts.filter(a => a.purpose !== 'SAVINGS').map(a => ({
                        id: a.id,
                        name: a.name,
                        balance: Number(a.balance),
                    }))}
                    onConfirm={handlePayment}
                    onClose={() => setPayingCard(null)}
                />
            )}
        </div>
    );
}
