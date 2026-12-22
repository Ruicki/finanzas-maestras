import { CheckIcon, ClockIcon, PencilIcon, Trash2Icon } from '@animateicons/react/lucide';
import { ChevronDown } from 'lucide-react';
import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { btnDanger, btnPrimary, btnSecondary } from '@/components/ui/styles';
import { categoryChipClass } from '@/lib/category-colors';
import { nombreCategoria } from '@/lib/expense-category';
import { cn, formatMoney } from '@/lib/utils';
import type { ProfileWithData } from '@/types';

type Gasto = ProfileWithData['expenses'][number];

interface FilaDeGastoProps {
    gasto: Gasto;
    icono: string;
    color: string;
    /** Cuenta o tarjeta con la que se pagó. */
    origen: string;
    /** Solo si la lista no está agrupada por día. */
    fecha?: string;
    abierta: boolean;
    ocupada: boolean;
    onAlternar: () => void;
    onConfirmar: () => void;
    onEditar: () => void;
    onEliminar: () => void;
}

/** Una línea por gasto; al tocarla aparecen sus acciones. */
export default function FilaDeGasto({
    gasto, icono, color, origen, fecha, abierta, ocupada, onAlternar, onConfirmar, onEditar, onEliminar,
}: FilaDeGastoProps) {
    return (
        <li>
            <button type="button" onClick={onAlternar} aria-expanded={abierta}
                className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                <span aria-hidden="true" className={`size-10 shrink-0 rounded-xl flex items-center justify-center ${categoryChipClass(color)}`}>
                    <CategoryIcon iconName={icono} size={18} />
                </span>
                <span className="flex-1 min-w-0">
                    <span className={cn('block font-semibold text-zinc-900 dark:text-white', abierta ? 'wrap-break-word' : 'truncate')}>{gasto.name}</span>
                    <span className="block text-xs text-zinc-600 dark:text-zinc-300 truncate">
                        {[fecha, nombreCategoria(gasto), origen].filter(Boolean).join(' · ')}
                    </span>
                    {gasto.isProjected && (
                        <span className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-400"><ClockIcon size={12} /> Sin confirmar</span>
                    )}
                </span>
                <span className={cn('shrink-0 font-bold tabular-nums blur-sensitive', gasto.isProjected ? 'text-amber-700 dark:text-amber-400' : 'text-zinc-900 dark:text-white')}>
                    -{formatMoney(gasto.amount)}
                </span>
                <ChevronDown aria-hidden="true" className={cn('w-4 h-4 shrink-0 text-zinc-500 transition-transform', abierta && 'rotate-180')} />
            </button>
            {abierta && (
                <div className="flex flex-wrap gap-2 px-4 pb-4">
                    {gasto.isProjected && (
                        <button type="button" onClick={onConfirmar} disabled={ocupada} className={`${btnPrimary} flex-1`}><CheckIcon size={18} /> Ya lo pagué</button>
                    )}
                    <button type="button" onClick={onEditar} disabled={ocupada} className={`${btnSecondary} flex-1`}><PencilIcon size={18} /> Editar</button>
                    <button type="button" onClick={onEliminar} disabled={ocupada} className={`${btnDanger} flex-1`}><Trash2Icon size={18} /> Eliminar</button>
                </div>
            )}
        </li>
    );
}
