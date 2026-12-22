import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { btnGhost, card, sectionTitle } from '@/components/ui/styles';
import { categoryChipClass } from '@/lib/category-colors';
import { formatEnTimezonaDeNegocio } from '@/lib/dates';
import { nombreCategoria } from '@/lib/expense-category';
import { formatMoney } from '@/lib/utils';
import type { ProfileWithData } from '@/types';

interface MovimientosRecientesProps {
    profile: ProfileWithData;
    onVerGastos: () => void;
}

const CUANTOS = 6;

/** Lo último que entró y salió, ya sea anotado a mano o llegado del banco. */
export default function MovimientosRecientes({ profile, onVerGastos }: MovimientosRecientesProps) {
    const gastos = profile.expenses.filter((e) => !e.isProjected && !e.isRecurring).map((e) => ({
        clave: `g${e.id}`, nombre: e.name, detalle: nombreCategoria(e), monto: -e.amount, fecha: new Date(e.createdAt),
        icono: e.categoryRel?.icon ?? 'HelpCircle', color: e.categoryRel?.color ?? 'text-zinc-500',
    }));
    const ingresos = profile.incomes.filter((i) => i.type === 'ONE_TIME').map((i) => ({
        clave: `i${i.id}`, nombre: i.name, detalle: 'Ingreso', monto: i.amount, fecha: new Date(i.date ?? i.createdAt),
        icono: i.icon, color: 'text-emerald-500',
    }));
    const ultimos = [...gastos, ...ingresos].sort((a, b) => b.fecha.getTime() - a.fecha.getTime()).slice(0, CUANTOS);
    if (ultimos.length === 0) return null;

    return (
        <section aria-label="Movimientos recientes" className="space-y-3 mt-6 md:mt-10">
            <div className="flex items-center justify-between gap-3">
                <h2 className={sectionTitle}>Movimientos recientes</h2>
                <button type="button" onClick={onVerGastos} className={btnGhost}>Ver gastos</button>
            </div>
            <ul className={`${card} divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden`}>
                {ultimos.map((m) => (
                    <li key={m.clave} className="flex items-center gap-3 px-4 py-3">
                        <span aria-hidden="true" className={`size-10 shrink-0 rounded-xl flex items-center justify-center ${categoryChipClass(m.color)}`}>
                            <CategoryIcon iconName={m.icono} size={18} />
                        </span>
                        <div className="flex-1 min-w-0">
                            <p className="font-semibold text-zinc-900 dark:text-white truncate">{m.nombre}</p>
                            <p className="text-xs text-zinc-600 dark:text-zinc-300 truncate">
                                {m.detalle} · {formatEnTimezonaDeNegocio(m.fecha, { day: 'numeric', month: 'short' })}
                            </p>
                        </div>
                        <p className={`shrink-0 font-bold tabular-nums blur-sensitive ${m.monto > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-zinc-900 dark:text-white'}`}>
                            {m.monto > 0 ? '+' : '-'}{formatMoney(Math.abs(m.monto))}
                        </p>
                    </li>
                ))}
            </ul>
        </section>
    );
}
