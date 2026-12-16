'use client';
import ModalShell from '@/components/ui/ModalShell';
import { btnPrimary } from '@/components/ui/styles';

import { useState, useEffect } from 'react';
import { createTransfer } from '@/app/actions/budget';
import { toast } from 'sonner';
import { useScrollLock } from '@/hooks/useScrollLock';
import { ChevronRight, ArrowDown, ArrowRight } from "lucide-react";
import { SmartMoneyInput } from '@/components/shared/SmartMoneyInput';
import { ProfileWithData } from '@/types';
import { formatMontoConSimbolo } from '@/lib/utils';
import { mensajeDeError } from '@/lib/error-usuario';

type Account = ProfileWithData['accounts'][number];

interface TransferModalProps {
    accounts: Account[];
    onClose: () => void;
    onSuccess: () => void;
}

export default function TransferModal({ accounts, onClose, onSuccess }: TransferModalProps) {
    const [sourceId, setSourceId] = useState<number | null>(null);
    const [destinationId, setDestinationId] = useState<number | null>(null);
    const [amount, setAmount] = useState('');
    const [exchangeRate, setExchangeRate] = useState('');
    const [loading, setLoading] = useState(false);
    useScrollLock(true);

    const sourceAccount = accounts.find(a => a.id === sourceId);
    const destAccount = accounts.find(a => a.id === destinationId);

    // Solo el símbolo/moneda determina si es "cruce de divisa" — el TIPO de cuenta
    // (Banco/Efectivo/Billetera/Ahorro) no tiene nada que ver con la moneda, y
    // comparalo aquí forzaba el panel de tipo de cambio en transferencias normales
    // (ej. Banco -> Efectivo, ambas en USD sin símbolo).
    const isCrossCurrency = sourceAccount && destAccount && (
        (sourceAccount.symbol && destAccount.symbol && sourceAccount.symbol !== destAccount.symbol) ||
        (sourceAccount.symbol && !destAccount.symbol) ||
        (!sourceAccount.symbol && destAccount.symbol)
    );

    useEffect(() => {
        if (!isCrossCurrency) {
            setExchangeRate('');
        }
    }, [isCrossCurrency]);

    const numAmount = parseFloat(amount) || 0;
    // Sin valor por defecto: si es cruce de divisa y no se escribió una tasa,
    // numRate queda en 0 (inválido) en vez de asumir 1:1 silenciosamente.
    const numRate = parseFloat(exchangeRate) || 0;
    const destAmount = isCrossCurrency && numRate > 0 ? numAmount * numRate : numAmount;
    const missingRate = !!isCrossCurrency && numRate <= 0;

    const handleTransfer = async () => {
        if (!sourceId || !destinationId || !amount) return;

        if (isNaN(numAmount) || numAmount <= 0) {
            toast.warning("Monto inválido");
            return;
        }

        if (missingRate) {
            toast.warning("Ingresa el tipo de cambio");
            return;
        }

        setLoading(true);
        try {
            if (isCrossCurrency && numRate > 0) {
                await createTransfer(sourceId, destinationId, numAmount, undefined, numRate, numAmount, destAmount);
            } else {
                await createTransfer(sourceId, destinationId, numAmount);
            }
            toast.success("Transferencia realizada");
            onSuccess();
            onClose();
        } catch (error) {
            toast.error(mensajeDeError(error, "Error en la transferencia"));
        } finally {
            setLoading(false);
        }
    };

    return (
        <ModalShell
            onClose={onClose}
            title="Transferir fondos"
            maxWidthClass="sm:max-w-md"
            footer={<>
                    <button
                        onClick={handleTransfer}
                        disabled={loading || !sourceId || !destinationId || numAmount <= 0 || missingRate || (sourceAccount ? numAmount > Number(sourceAccount.balance) : false)}
                        className={`${btnPrimary} w-full min-h-12 text-base`}
                    >
                        {loading ? 'Procesando...' : 'Confirmar Transferencia'}
                    </button>
            </>}
        >
                <div className="space-y-6">

                    <div className="space-y-2">
                        <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider ml-1">Desde (Origen)</label>
                        <div className="relative">
                            <select aria-label="Desde (Origen)"
                                value={sourceId ?? ''}
                                onChange={(e) => { setSourceId(Number(e.target.value)); setDestinationId(null); }}
                                className="w-full appearance-none bg-zinc-100 dark:bg-zinc-800 border-2 border-transparent focus:border-indigo-500 rounded-2xl p-4 pr-10 font-bold text-zinc-900 dark:text-white outline-none transition-all cursor-pointer"
                            >
                                <option value="" disabled>Seleccionar cuenta...</option>
                                {accounts.map(acc => (
                                    <option key={acc.id} value={acc.id}>
                                        {acc.name} ({formatMontoConSimbolo(Number(acc.balance), acc.symbol)})
                                    </option>
                                ))}
                            </select>
                            <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500 rotate-90" />
                        </div>
                    </div>

                    <div className="flex justify-center -my-2 relative z-10">
                        <div className="bg-white dark:bg-zinc-900 p-2 rounded-full border border-zinc-100 dark:border-zinc-800 shadow-sm">
                            <ArrowDown className="w-5 h-5 text-zinc-600 dark:text-zinc-300" />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider ml-1">Para (Destino)</label>
                        <div className="relative">
                            <select aria-label="Para (Destino)"
                                value={destinationId ?? ''}
                                onChange={(e) => setDestinationId(Number(e.target.value))}
                                disabled={!sourceId}
                                className="w-full appearance-none bg-zinc-100 dark:bg-zinc-800 border-2 border-transparent focus:border-emerald-500 rounded-2xl p-4 pr-10 font-bold text-zinc-900 dark:text-white outline-none transition-all cursor-pointer disabled:opacity-50"
                            >
                                <option value="" disabled>Seleccionar cuenta...</option>
                                {accounts.filter(a => a.id !== sourceId).map(acc => (
                                    <option key={acc.id} value={acc.id}>
                                        {acc.name} ({formatMontoConSimbolo(Number(acc.balance), acc.symbol)})
                                    </option>
                                ))}
                            </select>
                            <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500 rotate-90" />
                        </div>
                    </div>

                    <div className="pt-2">
                        <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider ml-1">
                            Monto {sourceAccount?.symbol || 'USD'} a Transferir
                        </label>
                        <div className="relative mt-2">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 font-bold text-xl">{sourceAccount?.symbol || '$'}</span>
                            <SmartMoneyInput aria-label="Monto a transferir"
                                value={amount}
                                onMoneyChange={setAmount}
                                className="w-full bg-transparent border-b-2 border-zinc-200 dark:border-zinc-700 p-4 pl-10 text-3xl font-black text-zinc-900 dark:text-white outline-none focus:border-indigo-500 transition-colors placeholder:text-zinc-300 dark:placeholder:text-zinc-700"
                                placeholder="0.00"
                            />
                        </div>
                        {sourceAccount && amount && numAmount > Number(sourceAccount.balance) && (
                            <p className="text-red-700 dark:text-red-400 text-sm font-bold mt-2 flex items-center gap-1">
                                Fondos insuficientes (disponible: {formatMontoConSimbolo(Number(sourceAccount.balance), sourceAccount.symbol)})
                            </p>
                        )}
                    </div>

                    {isCrossCurrency && (
                        <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-2xl p-4 space-y-4">
                            <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                                <ArrowRight size={16} />
                                <span className="text-xs font-bold uppercase">Tipo de Cambio</span>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                                    1 {sourceAccount?.symbol || 'ORIGEN'} = ? {destAccount?.symbol || 'DESTINO'}
                                </label>
                                <div className="relative">
                                    <SmartMoneyInput aria-label="Tipo de cambio"
                                        value={exchangeRate}
                                        onMoneyChange={setExchangeRate}
                                        className="w-full bg-white dark:bg-zinc-800 border-2 border-amber-200 dark:border-amber-500/30 rounded-xl p-3 text-xl font-black text-zinc-900 dark:text-white outline-none focus:border-amber-500 transition-colors"
                                        placeholder="1.00"
                                    />
                                </div>
                            </div>

                            {numAmount > 0 && numRate > 0 && (
                                <div className="bg-white dark:bg-zinc-800 rounded-xl p-3 flex items-center justify-between">
                                    <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300">Recibirás</span>
                                    <span className="text-lg font-black text-emerald-700 dark:text-emerald-400">
                                        {destAccount?.symbol || '$'} {destAmount.toFixed(6)}
                                    </span>
                                </div>
                            )}
                        </div>
                    )}

                </div>
        </ModalShell>
    );
}
