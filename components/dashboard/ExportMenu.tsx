'use client';

import React, { useState } from 'react';
import { DownloadIcon, FileSpreadsheetIcon } from '@animateicons/react/lucide';
import { Wallet } from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { ProfileWithData } from '@/types';
import { getExportData } from '@/app/actions/export';
import { generateTransactionsCSV, generateSnapshotCSV, downloadCSV } from '@/lib/export';
import { toast } from 'sonner';
import { mensajeDeError } from '@/lib/error-usuario';

interface ExportMenuProps {
    profile: ProfileWithData;
}

export default function ExportMenu({ profile }: ExportMenuProps) {
    const [exportando, setExportando] = useState(false);

    /**
     * Los datos se piden al servidor en el momento de exportar, no vienen con
     * el perfil del dashboard: las transferencias cuelgan de las cuentas y
     * traerlas en cada visita seria pagar en toda la app por algo que se usa de
     * vez en cuando.
     */
    async function exportar(tipo: 'movimientos' | 'situacion') {
        if (exportando) return;
        setExportando(true);
        try {
            const datos = await getExportData(profile.id);
            const fecha = new Date().toISOString().split('T')[0];
            if (tipo === 'movimientos') {
                await downloadCSV(generateTransactionsCSV(datos), `finanzas-movimientos-${fecha}.csv`);
            } else {
                await downloadCSV(generateSnapshotCSV(datos), `finanzas-situacion-${fecha}.csv`);
            }
            toast.success('Archivo CSV generado');
        } catch (error) {
            toast.error(
                mensajeDeError(error, 'No se pudo generar el archivo'),
            );
        } finally {
            setExportando(false);
        }
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    className="inline-flex items-center justify-center gap-2 min-h-11 min-w-11 px-3 lg:px-4 shrink-0 bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-2xl text-sm font-bold transition-colors disabled:opacity-50"
                    title="Exportar datos"
                    aria-label="Exportar datos"
                    disabled={exportando}
                >
                    <DownloadIcon className="w-5 h-5" />
                    <span className="hidden lg:inline">{exportando ? 'Generando…' : 'Exportar'}</span>
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 rounded-xl p-2">
                <DropdownMenuLabel>Exportar tus datos</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    onClick={() => exportar('movimientos')}
                    className="cursor-pointer rounded-lg focus:bg-zinc-100 dark:focus:bg-zinc-800 py-2.5 px-3 flex items-start gap-2"
                >
                    <FileSpreadsheetIcon className="w-4 h-4 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0" />
                    <span className="flex flex-col">
                        <span>Movimientos</span>
                        <span className="text-xs text-zinc-600 dark:text-zinc-300">Salarios, ingresos, gastos y transferencias</span>
                    </span>
                </DropdownMenuItem>
                <DropdownMenuItem
                    onClick={() => exportar('situacion')}
                    className="cursor-pointer rounded-lg focus:bg-zinc-100 dark:focus:bg-zinc-800 py-2.5 px-3 flex items-start gap-2"
                >
                    <Wallet className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
                    <span className="flex flex-col">
                        <span>Situación actual</span>
                        <span className="text-xs text-zinc-600 dark:text-zinc-300">Cuentas, tarjetas, préstamos y metas</span>
                    </span>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
