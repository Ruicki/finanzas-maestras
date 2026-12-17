'use client';

import React from 'react';
import { CalculatorIcon } from '@animateicons/react/lucide';
import ModalShell from '@/components/ui/ModalShell';
import { btnPrimary } from '@/components/ui/styles';
import { SmartMoneyInput } from '@/components/shared/SmartMoneyInput';
import { formatMoney } from '@/lib/utils';
import { GOAL_CATEGORIES } from './categories';

/** Lo que el formulario de una meta mantiene en pantalla. */
export interface GoalFormState {
    name: string;
    targetAmount: string;
    deadline: string;
    priority: string;
    category: string;
    notes: string;
    type: string;
    frequency: string;
    contributionAmount: string;
    sourceAccountId: string;
    destinationAccountId: string;
}

interface CuentaOpcion {
    id: number;
    name: string;
    symbol?: string | null;
    balance: number;
}

interface GoalFormModalProps {
    editando: boolean;
    form: GoalFormState;
    setForm: (form: GoalFormState) => void;
    cuentas: CuentaOpcion[];
    /** Cuanto habria que apartar por periodo para llegar a tiempo, si se puede calcular. */
    recomendado: { monthly: number; biweekly: number; weekly: number } | null;
    onGuardar: () => void;
    onClose: () => void;
}

/**
 * Alta y edicion de una meta.
 *
 * El estado sigue siendo de la pestaña, que es quien lo guarda: esto recibe el
 * formulario y su setter. Es un cambio de sitio, no de comportamiento.
 */
export default function GoalFormModal({ editando, form, setForm, cuentas, recomendado, onGuardar, onClose }: GoalFormModalProps) {
    return (
        <ModalShell
            onClose={onClose}
            title={editando ? 'Editar meta' : 'Nueva meta'}
            maxWidthClass="sm:max-w-2xl"
            footer={
                <button onClick={onGuardar} className={`${btnPrimary} w-full min-h-12 text-base`}>
                    {editando ? 'Guardar cambios' : 'Crear meta'}
                </button>
            }
        >
                <div className="space-y-5">
                    <div>
                        <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase ml-2 mb-2 block">Categoría</label>
                        <div className="grid grid-cols-4 gap-2">
                            {GOAL_CATEGORIES.map(cat => {
                                const Icon = cat.icon;
                                return (
                                    <button key={cat.id} type="button" aria-pressed={form.category === cat.id} onClick={() => setForm({ ...form, category: cat.id })} className={`min-h-16 p-2 rounded-2xl text-center transition-colors border-2 ${form.category === cat.id ? 'border-pink-500 bg-pink-50 dark:bg-pink-500/10' : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'}`}>
                                        <Icon size={18} className={`mx-auto mb-1 ${form.category === cat.id ? 'text-pink-500' : 'text-zinc-500'}`} />
                                        <span className={`text-[11px] font-bold block leading-tight ${form.category === cat.id ? 'text-pink-700 dark:text-pink-300' : 'text-zinc-600 dark:text-zinc-300'}`}>{cat.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase ml-2">Nombre</label>
                            <input aria-label="Nombre" value={form.name} maxLength={100} onChange={e => setForm({ ...form, name: e.target.value })} className="w-full bg-zinc-50 dark:bg-zinc-900 border-transparent focus:border-pink-500 focus:bg-white dark:focus:bg-zinc-950 rounded-2xl px-5 py-3 font-bold text-lg outline-none transition-all mt-1" placeholder="Ej: Auto Nuevo" />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase ml-2">Monto Objetivo</label>
                            <SmartMoneyInput aria-label="Monto objetivo" value={form.targetAmount} onMoneyChange={(val) => setForm({ ...form, targetAmount: val })} className="w-full bg-zinc-50 dark:bg-zinc-900 border-transparent focus:border-pink-500 focus:bg-white dark:focus:bg-zinc-950 rounded-2xl px-5 py-3 font-bold text-lg outline-none transition-all mt-1" placeholder="0.00" />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase ml-2 mb-1 block">Prioridad</label>
                            <div className="flex gap-2">
                                {['HIGH', 'MEDIUM', 'LOW'].map(p => (
                                    <button key={p} onClick={() => setForm({ ...form, priority: p })} className={`flex-1 py-2 rounded-xl text-xs font-black transition-all border-2 ${form.priority === p ? (p === 'HIGH' ? 'bg-red-500 border-red-500 text-white' : p === 'MEDIUM' ? 'bg-yellow-500 border-yellow-500 text-white' : 'bg-blue-500 border-blue-500 text-white') : 'bg-transparent border-zinc-100 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'}`}>
                                        {p === 'HIGH' ? 'Alta' : p === 'MEDIUM' ? 'Media' : 'Baja'}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase ml-2 mb-1 block">Tipo</label>
                            <div className="grid grid-cols-2 gap-2">
                                <button onClick={() => setForm({ ...form, type: 'VARIABLE' })} className={`p-3 rounded-xl border-2 text-xs font-bold transition-all ${form.type === 'VARIABLE' ? 'bg-zinc-900 border-zinc-900 text-white dark:bg-white dark:border-white dark:text-black' : 'border-zinc-100 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'}`}>🐖 Flexible</button>
                                <button onClick={() => setForm({ ...form, type: 'FIXED' })} className={`p-3 rounded-xl border-2 text-xs font-bold transition-all ${form.type === 'FIXED' ? 'bg-zinc-900 border-zinc-900 text-white dark:bg-white dark:border-white dark:text-black' : 'border-zinc-100 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'}`}>📅 Fijo</button>
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase ml-2">Notas</label>
                        <textarea aria-label="Notas" value={form.notes} maxLength={500} onChange={e => setForm({ ...form, notes: e.target.value })} className="w-full bg-zinc-50 dark:bg-zinc-900 border-transparent focus:border-pink-500 rounded-2xl px-5 py-3 font-bold text-sm outline-none transition-all mt-1 resize-none" rows={2} placeholder="¿Para qué es esta meta?" />
                    </div>

                    {form.targetAmount && form.deadline && recomendado && (
                        <div className="bg-indigo-50 dark:bg-indigo-900/20 p-4 rounded-3xl border border-indigo-100 dark:border-indigo-800/30">
                            <div className="flex items-center gap-2 mb-2 text-indigo-600 dark:text-indigo-400">
                                <CalculatorIcon size={16} />
                                <span className="font-bold text-xs">Calculadora</span>
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-center">
                                <div className="bg-surface dark:bg-zinc-900 p-2 rounded-xl"><p className="text-[9px] uppercase font-bold text-zinc-600 dark:text-zinc-300">Mensual</p><p className="font-black text-indigo-600 dark:text-indigo-400 text-sm">{formatMoney(recomendado.monthly)}</p></div>
                                <div className="bg-surface dark:bg-zinc-900 p-2 rounded-xl"><p className="text-[9px] uppercase font-bold text-zinc-600 dark:text-zinc-300">Quincenal</p><p className="font-black text-indigo-600 dark:text-indigo-400 text-sm">{formatMoney(recomendado.biweekly)}</p></div>
                                <div className="bg-surface dark:bg-zinc-900 p-2 rounded-xl"><p className="text-[9px] uppercase font-bold text-zinc-600 dark:text-zinc-300">Semanal</p><p className="font-black text-indigo-600 dark:text-indigo-400 text-sm">{formatMoney(recomendado.weekly)}</p></div>
                            </div>
                        </div>
                    )}

                    {form.type === 'FIXED' && (
                        <div className="p-4 bg-zinc-50 dark:bg-zinc-900/50 rounded-3xl space-y-3 animate-in fade-in">
                            <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase">Ahorro Automático</p>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 ml-2">Frecuencia</label>
                                    <select aria-label="Frecuencia" value={form.frequency} onChange={e => setForm({ ...form, frequency: e.target.value })} className="w-full mt-1 bg-surface dark:bg-zinc-900 border-none rounded-xl p-2 font-bold text-sm">
                                        <option value="WEEKLY">Semanal</option>
                                        <option value="BIWEEKLY">Quincenal</option>
                                        <option value="MONTHLY">Mensual</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 ml-2">Cuota ($)</label>
                                    <SmartMoneyInput aria-label="Cuota" selectOnFocus={false} value={form.contributionAmount} onMoneyChange={(val) => setForm({ ...form, contributionAmount: val })} className="w-full mt-1 bg-surface dark:bg-zinc-900 border-none rounded-xl p-2 font-bold text-sm" placeholder="100" />
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 ml-2">Cuenta Origen</label>
                                <select aria-label="Cuenta Origen" value={form.sourceAccountId} onChange={e => setForm({ ...form, sourceAccountId: e.target.value })} className="w-full mt-1 bg-surface dark:bg-zinc-900 border-none rounded-xl p-2 font-bold text-sm">
                                    <option value="">Seleccionar...</option>
                                    {cuentas.map(acc => <option key={acc.id} value={acc.id}>{acc.name} ({acc.symbol || '$'}{acc.balance})</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 ml-2">Cuenta Ahorro Destino</label>
                                <select aria-label="Cuenta Ahorro Destino" value={form.destinationAccountId} onChange={e => setForm({ ...form, destinationAccountId: e.target.value })} className="w-full mt-1 bg-surface dark:bg-zinc-900 border-none rounded-xl p-2 font-bold text-sm">
                                    <option value="">Crear cuenta de ahorro automáticamente</option>
                                    {cuentas.map(acc => <option key={acc.id} value={acc.id}>{acc.name} ({acc.symbol || '$'}{acc.balance})</option>)}
                                </select>
                            </div>
                        </div>
                    )}

                    {form.type === 'VARIABLE' && !editando && (
                        <p className="text-xs text-zinc-600 dark:text-zinc-300 bg-zinc-50 dark:bg-zinc-900/50 p-3 rounded-2xl">
                            💡 Se creará automáticamente una cuenta de ahorro dedicada para esta meta, así el dinero que deposites se ve reflejado en Cuentas.
                        </p>
                    )}

                    <div>
                        <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase ml-2">Fecha Límite</label>
                        <input aria-label="Fecha Límite" type="date" value={form.deadline} onChange={e => setForm({ ...form, deadline: e.target.value })} className="w-full bg-zinc-50 dark:bg-zinc-900 border-transparent rounded-2xl px-5 py-3 font-bold text-lg mt-1" />
                    </div>
                </div>
        </ModalShell>
    );
}
