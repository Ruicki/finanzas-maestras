'use client';

import React, { useRef, useCallback } from 'react';
import { MONTO_MAXIMO } from '@/lib/montos';

interface SmartMoneyInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    onMoneyChange: (value: string) => void;
    value: string | number;
    selectOnFocus?: boolean;
}

/**
 * En un input "de cajero" el cursor tiene que estar siempre al final: el
 * cálculo toma todos los dígitos en orden, así que un dígito insertado en
 * medio cambia el monto entero. Antes, si el campo ya tenía el foco (los
 * asistentes lo enfocan solos) y el usuario tocaba en medio de "0.00", al
 * teclear 1-2-3 quedaba $100.23 en vez de $1.23.
 *
 * Solo se corrige un cursor suelto (sin selección): una selección es a
 * propósito (seleccionar todo para reemplazar) y se respeta.
 */
export function debeIrAlFinal(inicio: number | null, fin: number | null, largo: number): boolean {
    if (inicio === null || fin === null) return false;
    return inicio === fin && fin !== largo;
}

/**
 * Lo que muestra el campo: dos decimales y separador de miles, como
 * `formatMoney` en el resto de la app ("12,345.60", no "12345.60"). Las comas
 * no estorban al teclear: `handleChange` se queda solo con los dígitos.
 */
export function montoParaMostrar(value: string | number | null | undefined): string {
    const n = typeof value === 'number' ? value : parseFloat(value || '0');
    if (!Number.isFinite(n)) return '0.00';
    return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Los dígitos tecleados, como monto "de cajero": cada dígito nuevo desplaza
 * los anteriores a la izquierda del punto ("123" -> "1.23"). Tope: lo que
 * acepta el servidor (`MONTO_MAXIMO`, $99,999,999.99). Antes cortaba en
 * silencio en $999,999.99 y una hipoteca de $1.2 M no se podía escribir.
 */
export function montoDesdeDigitos(digitos: string): string {
    const raw = digitos.replace(/\D/g, '');
    if (!raw) return '0.00';
    const numericValue = parseInt(raw, 10) / 100;
    if (numericValue > MONTO_MAXIMO) return MONTO_MAXIMO.toFixed(2);
    return numericValue.toFixed(2);
}

/**
 * Input de dinero con formato de derecha a izquierda (RTL decimal).
 * Al escribir "123" muestra "$1.23", al escribir "1234" muestra "$12.34".
 * Siempre mantiene 2 decimales.
 */
export const SmartMoneyInput = ({ onMoneyChange, value, className, selectOnFocus = true, ...props }: SmartMoneyInputProps) => {
    const inputRef = useRef<HTMLInputElement>(null);

    const displayValue = montoParaMostrar(value);

    const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value.replace(/\D/g, '');

        if (!raw) {
            onMoneyChange('0.00');
            return;
        }

        onMoneyChange(montoDesdeDigitos(raw));
    }, [onMoneyChange]);

    const handleFocus = useCallback(() => {
        if (!selectOnFocus) return;
        inputRef.current?.select();
    }, [selectOnFocus]);

    const handleSelect = useCallback((e: React.SyntheticEvent<HTMLInputElement>) => {
        const el = e.currentTarget;
        if (debeIrAlFinal(el.selectionStart, el.selectionEnd, el.value.length)) {
            el.setSelectionRange(el.value.length, el.value.length);
        }
    }, []);

    return (
        <input
            {...props}
            ref={inputRef}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={displayValue}
            onChange={handleChange}
            onFocus={handleFocus}
            onSelect={handleSelect}
            className={className}
        />
    );
};
