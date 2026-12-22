'use client';

import { fieldLabel, input } from '@/components/ui/styles';

export interface CuentasDisponibles {
    accounts: { id: number; name: string }[];
    creditCards: { id: number; name: string }[];
}

interface SelectorDeCuentaProps {
    id: string;
    label: string;
    /** "a:12" para una cuenta, "t:3" para una tarjeta, '' sin elegir. */
    valor: string;
    onChange: (valor: string) => void;
    cuentas: CuentasDisponibles;
    vacio: string;
}

export function leerSeleccion(valor: string): { accountId?: number; creditCardId?: number } {
    const [tipo, id] = valor.split(':');
    if (tipo === 'a') return { accountId: Number(id) };
    if (tipo === 't') return { creditCardId: Number(id) };
    return {};
}

export default function SelectorDeCuenta({ id, label, valor, onChange, cuentas, vacio }: SelectorDeCuentaProps) {
    return (
        <div>
            <label htmlFor={id} className={fieldLabel}>{label}</label>
            <select id={id} value={valor} onChange={(e) => onChange(e.target.value)} className={input}>
                <option value="">{vacio}</option>
                <optgroup label="Cuentas">
                    {cuentas.accounts.map((c) => <option key={c.id} value={`a:${c.id}`}>{c.name}</option>)}
                </optgroup>
                {cuentas.creditCards.length > 0 && (
                    <optgroup label="Tarjetas de crédito">
                        {cuentas.creditCards.map((c) => <option key={c.id} value={`t:${c.id}`}>{c.name}</option>)}
                    </optgroup>
                )}
            </select>
        </div>
    );
}
