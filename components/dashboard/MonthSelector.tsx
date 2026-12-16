'use client';

import React, { useState, useEffect } from 'react';
import { ChevronLeftIcon, ChevronRightIcon, CalendarIcon } from '@animateicons/react/lucide';

interface MonthSelectorProps {
    currentDate: Date | null;
    onMonthChange: (newDate: Date) => void;
}

export default function MonthSelector({ currentDate, onMonthChange }: MonthSelectorProps) {
    const [now, setNow] = useState<Date | null>(null);
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- valor solo conocido en cliente, evita mismatch de hidratación SSR
        setNow(new Date());
    }, []);

    const safeDate = currentDate ?? now;

    const handlePrevMonth = () => {
        if (!safeDate) return;
        const newDate = new Date(safeDate);
        newDate.setDate(1);
        newDate.setMonth(newDate.getMonth() - 1);
        onMonthChange(newDate);
    };

    const handleNextMonth = () => {
        if (!safeDate) return;
        const newDate = new Date(safeDate);
        newDate.setDate(1);
        newDate.setMonth(newDate.getMonth() + 1);
        onMonthChange(newDate);
    };

    return (
        <div className="flex w-full sm:w-auto items-center justify-between gap-1 bg-surface dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-1 shadow-sm">
            <button
                onClick={handlePrevMonth}
                aria-label="Mes anterior"
                className="inline-flex items-center justify-center size-11 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl text-zinc-500 transition-colors"
            >
                <ChevronLeftIcon size={20} />
            </button>

            <div className="flex items-center gap-2 px-2 min-w-[140px] justify-center" aria-live="polite">
                <CalendarIcon size={16} className="text-zinc-400" />
                <span className="font-bold text-zinc-700 dark:text-zinc-200 first-letter:uppercase">
                    {safeDate ? safeDate.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }) : '\u00A0'}
                </span>
            </div>

            <button
                onClick={handleNextMonth}
                aria-label="Mes siguiente"
                className="inline-flex items-center justify-center size-11 rounded-xl text-zinc-500 transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
                <ChevronRightIcon size={20} />
            </button>
        </div>
    );
}
