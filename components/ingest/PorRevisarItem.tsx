'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { decidirMovimiento, type MovimientoPorRevisar } from '@/app/actions/ingest';
import type { Decision, Motivo } from '@/lib/ingest/registrar';
import { btnGhost, btnPrimary, btnSecondary, fieldLabel, input } from '@/components/ui/styles';
import { formatEnTimezonaDeNegocio } from '@/lib/dates';
import { mensajeDeError } from '@/lib/error-usuario';
import { formatMoney } from '@/lib/utils';
import { nombreDeFuente } from './nombres';
import SelectorDeCuenta, { type CuentasDisponibles, leerSeleccion } from './SelectorDeCuenta';

interface PorRevisarItemProps {
    movimiento: MovimientoPorRevisar;
    cuentas: CuentasDisponibles;
    categorias: { id: number; name: string }[];
    onResuelto: () => void;
}

const EXPLICACION: Record<Motivo, string> = {
    SIN_CUENTA: 'Falta saber a qué cuenta pertenece. La recordaremos para los próximos.',
    SIN_SALDO: 'El saldo de la cuenta en la app no alcanza. Corrígelo en Cuentas o elige otra.',
    CUENTA_BLOQUEADA: 'La cuenta está bloqueada. Elige otra o desbloquéala.',
    POSIBLE_DUPLICADO: 'Ya hay un movimiento por el mismo monto en esos días.',
    SUSCRIPCION: 'Parece el cobro de una de tus suscripciones.',
    FORMATO_NUEVO: 'Es un tipo de aviso que todavía no conocemos. Confirma los datos.',
};

export default function PorRevisarItem({ movimiento: m, cuentas, categorias, onResuelto }: PorRevisarItemProps) {
    const [cuenta, setCuenta] = useState('');
    const [categoria, setCategoria] = useState('');
    const [tipo, setTipo] = useState(m.kind);
    const [nombre, setNombre] = useState(m.reason === 'FORMATO_NUEVO' ? '' : m.counterparty);
    const [guardando, setGuardando] = useState(false);

    const formatoNuevo = m.reason === 'FORMATO_NUEVO';
    const pideCuenta = m.reason !== 'SUSCRIPCION' && !(m.reason === 'POSIBLE_DUPLICADO' && m.enlazada);
    const fechaCorta = (f: Date) => formatEnTimezonaDeNegocio(f, { day: 'numeric', month: 'short' });

    async function decidir(accion: Decision['accion']) {
        setGuardando(true);
        try {
            const extra = await decidirMovimiento(m.id, {
                accion,
                ...(accion === 'REGISTRAR' ? {
                    tipo,
                    nombre: nombre.trim() || undefined,
                    categoryId: categoria && tipo === 'GASTO' ? Number(categoria) : undefined,
                } : {}),
                ...(accion === 'REGISTRAR' || accion === 'SUSCRIPCION' ? leerSeleccion(cuenta) : {}),
            });
            toast.success(
                accion === 'IGNORAR' ? 'Movimiento descartado'
                    : extra > 0 ? `Registrado, y ${extra} más de la misma cuenta`
                        : 'Movimiento registrado',
            );
            onResuelto();
        } catch (error) {
            toast.error(mensajeDeError(error, 'No se pudo guardar. Inténtalo de nuevo.'));
            setGuardando(false);
        }
    }

    const puedeRegistrar = (!pideCuenta || m.enlazada || cuenta !== '') && (!formatoNuevo || nombre.trim() !== '');

    return (
        <li className="rounded-2xl border border-zinc-200 dark:border-zinc-700 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="font-bold text-zinc-900 dark:text-white break-words">{m.counterparty}</p>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5">
                        {nombreDeFuente(m.bank, m.last4)} · {fechaCorta(m.occurredAt)}
                    </p>
                </div>
                <p className={`shrink-0 font-bold tabular-nums blur-sensitive ${tipo === 'INGRESO' ? 'text-emerald-700 dark:text-emerald-400' : 'text-zinc-900 dark:text-white'}`}>
                    {tipo === 'INGRESO' ? '+' : '-'}{formatMoney(m.amount)}
                </p>
            </div>

            {m.reason && (
                <p className="text-sm text-zinc-600 dark:text-zinc-300">
                    {EXPLICACION[m.reason]}
                    {m.sugerido && <> <strong className="text-zinc-900 dark:text-white">{m.sugerido.nombre}</strong>{m.reason === 'POSIBLE_DUPLICADO' && ` (${fechaCorta(m.sugerido.fecha)})`}.</>}
                </p>
            )}

            {formatoNuevo && (
                <div className="grid grid-cols-2 gap-2">
                    <div>
                        <label htmlFor={`tipo-${m.id}`} className={fieldLabel}>Tipo</label>
                        <select id={`tipo-${m.id}`} value={tipo} onChange={(e) => setTipo(e.target.value === 'INGRESO' ? 'INGRESO' : 'GASTO')} className={input}>
                            <option value="GASTO">Gasto</option>
                            <option value="INGRESO">Ingreso</option>
                        </select>
                    </div>
                    <div>
                        <label htmlFor={`nombre-${m.id}`} className={fieldLabel}>Nombre</label>
                        <input id={`nombre-${m.id}`} value={nombre} maxLength={120} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Súper" className={input} />
                    </div>
                </div>
            )}

            <div className="grid sm:grid-cols-2 gap-2">
                {pideCuenta && (
                    <SelectorDeCuenta id={`cuenta-${m.id}`} label="Cuenta" valor={cuenta} onChange={setCuenta} cuentas={cuentas}
                        vacio={m.enlazada ? 'La de siempre' : 'Elige una cuenta'} />
                )}
                {m.reason !== 'SUSCRIPCION' && tipo === 'GASTO' && (
                    <div>
                        <label htmlFor={`cat-${m.id}`} className={fieldLabel}>Categoría (opcional)</label>
                        <select id={`cat-${m.id}`} value={categoria} onChange={(e) => setCategoria(e.target.value)} className={input}>
                            <option value="">Automática</option>
                            {categorias.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>
                )}
            </div>

            <div className="flex flex-wrap gap-2">
                {m.reason === 'POSIBLE_DUPLICADO' && (
                    <button type="button" disabled={guardando} onClick={() => decidir('ENLAZAR')} className={`${btnPrimary} flex-1`}>Es el mismo</button>
                )}
                {m.reason === 'SUSCRIPCION' && (
                    <button type="button" disabled={guardando} onClick={() => decidir('SUSCRIPCION')} className={`${btnPrimary} flex-1`}>Sí, es esa</button>
                )}
                <button
                    type="button"
                    disabled={guardando || !puedeRegistrar}
                    onClick={() => decidir('REGISTRAR')}
                    className={`${m.reason === 'POSIBLE_DUPLICADO' || m.reason === 'SUSCRIPCION' ? btnSecondary : btnPrimary} flex-1`}
                >
                    {m.reason === 'POSIBLE_DUPLICADO' ? 'Es otro' : m.reason === 'SUSCRIPCION' ? 'Es otro gasto' : 'Registrar'}
                </button>
                <button type="button" disabled={guardando} onClick={() => decidir('IGNORAR')} className={btnGhost}>Descartar</button>
            </div>
        </li>
    );
}
