'use client';
import ModalShell from '@/components/ui/ModalShell';

import React from 'react';
import { SmartMoneyInput } from '@/components/shared/SmartMoneyInput';

interface CuentaOrigen {
    id: number;
    name: string;
    symbol?: string | null;
    balance: number;
    purpose?: string | null;
}

interface LoanPaymentModalProps {
    nombre: string;
    cuentas: CuentaOrigen[];
    monto: string;
    onMonto: (valor: string) => void;
    cuentaId: string;
    onCuentaId: (valor: string) => void;
    pagando: boolean;
    onConfirmar: () => void;
    onClose: () => void;
}

/**
 * Abonar a un prestamo.
 *
 * A diferencia del pago de tarjeta, aqui la cuenta es opcional: un prestamo
 * tambien se paga en efectivo o por fuera de la app, y entonces no hay ninguna
 * cuenta de la que descontar.
 *
 * Las cuentas de ahorro no se ofrecen: pagar deuda vaciando el ahorro es una
 * decision que deberia tomarse a proposito, no por ser la opcion que salia.
 */
export default function LoanPaymentModal({
    nombre,
    cuentas,
    monto,
    onMonto,
    cuentaId,
    onCuentaId,
    pagando,
    onConfirmar,
    onClose,
}: LoanPaymentModalProps) {
    return (
        <ModalShell
            onClose={onClose}
            title={`Abonar a ${nombre}`}
            maxWidthClass="sm:max-w-md"
            footer={
                <button
                    onClick={onConfirmar} disabled={pagando} aria-busy={pagando}
                    className="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-2xl font-bold text-base text-white bg-emerald-600 hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:pointer-events-none"
                >
                    {pagando ? "Procesando…" : "Confirmar pago"}
                </button>
            }
        >
                <div className="space-y-4">
                    <div className="space-y-2">
                        <label htmlFor="abono-cuenta" className="text-sm font-bold text-zinc-600 dark:text-zinc-400">Cuenta de origen</label>
                        <select
                            id="abono-cuenta"
                            value={cuentaId}
                            onChange={e => onCuentaId(e.target.value)}
                            className="w-full min-h-12 px-4 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-2xl font-bold text-zinc-900 dark:text-white"
                        >
                            <option value="">Pago externo o en efectivo (sin cuenta)</option>
                            {cuentas.filter(acc => acc.purpose !== 'SAVINGS').map(acc => (
                                <option key={acc.id} value={acc.id}>{acc.name} ({acc.symbol || '$'}{acc.balance})</option>
                            ))}
                        </select>
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-zinc-600 dark:text-zinc-400">Monto a pagar</label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-zinc-500 text-xl">$</span>
                            <SmartMoneyInput aria-label="Monto a pagar"
                                placeholder="0.00"
                                value={monto}
                                onMoneyChange={(val) => onMonto(val)}
                                className="w-full p-4 pl-10 bg-zinc-50 dark:bg-zinc-800 rounded-2xl outline-none font-black text-2xl text-center"
                            />
                        </div>
                    </div>
                </div>
        </ModalShell>
    );
}
