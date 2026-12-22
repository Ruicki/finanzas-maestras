import type { ReactNode } from 'react';
import { PlusIcon } from '@animateicons/react/lucide';
import { btnPrimary, btnSecondary, card, eyebrow, skeleton } from '@/components/ui/styles';
import { cn, formatMoney } from '@/lib/utils';

interface ResumenInicioProps {
    disponible: number;
    banco: number;
    efectivo: number;
    billetera: number;
    ingresosDelMes: number;
    gastosDelMes: number;
    patrimonio: number;
    deuda: number;
    /** Hasta conocer el mes en el navegador, sus cifras no son fiables. */
    cargandoMes: boolean;
    /** En móvil, fuera del inicio, solo el saldo: el contenido queda más cerca. */
    compacto: boolean;
    onNuevoGasto: () => void;
    onNuevoIngreso: () => void;
}

interface CifraProps {
    label: string;
    value: string;
    tono: string;
    cargando?: boolean;
}

function Cifra({ label, value, tono, cargando = false }: CifraProps) {
    return (
        <div className="min-w-0 bg-surface dark:bg-zinc-900 p-4 md:px-6">
            <dt className={eyebrow}>{label}</dt>
            <dd className={cn('mt-1.5 text-lg min-[400px]:text-xl md:text-2xl font-bold tabular-nums leading-none blur-sensitive', tono)}>
                {cargando ? <span role="status" aria-label={`Cargando ${label.toLowerCase()}`} className={cn(skeleton, 'block h-5 w-24')} /> : value}
            </dd>
        </div>
    );
}

function Parte({ nombre, monto }: { nombre: string; monto: number }): ReactNode {
    if (monto <= 0) return null;
    return <span>{nombre} <span className="font-bold text-zinc-900 dark:text-white blur-sensitive">{formatMoney(monto)}</span></span>;
}

/** Cabecera del panel: cuánto hay, cómo va el mes y anotar con un toque. Solo presentación. */
export default function ResumenInicio({
    disponible, banco, efectivo, billetera, ingresosDelMes, gastosDelMes, patrimonio, deuda,
    cargandoMes, compacto, onNuevoGasto, onNuevoIngreso,
}: ResumenInicioProps) {
    const rojo = 'text-red-700 dark:text-red-400';
    const verde = 'text-emerald-700 dark:text-emerald-400';
    const neutro = 'text-zinc-900 dark:text-white';

    return (
        <section aria-label="Resumen" className={cn(card, 'overflow-hidden lg:grid lg:grid-cols-2')}>
            <div className={cn('md:p-7 flex flex-col gap-5 justify-between', compacto ? 'px-5 py-3' : 'p-5')}>
                <div className={cn(compacto && 'max-md:flex max-md:items-center max-md:justify-between max-md:gap-3')}>
                    <p className={eyebrow}>Dinero disponible</p>
                    <p className={cn('font-accent md:mt-2 md:text-6xl tabular-nums leading-none blur-sensitive', compacto ? 'text-2xl' : 'mt-2 text-5xl', disponible >= 0 ? neutro : rojo)}>
                        {formatMoney(disponible)}
                    </p>
                    <div className={cn('mt-3 flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums text-zinc-600 dark:text-zinc-300', compacto ? 'hidden md:flex' : 'flex')}>
                        <Parte nombre="Banco" monto={banco} />
                        <Parte nombre="Efectivo" monto={efectivo} />
                        <Parte nombre="Billetera" monto={billetera} />
                    </div>
                </div>
                <div className={cn('grid-cols-2 gap-2', compacto ? 'hidden md:grid' : 'grid')}>
                    <button type="button" onClick={onNuevoGasto} className={btnPrimary}><PlusIcon className="w-5 h-5" /> Gasto</button>
                    <button type="button" onClick={onNuevoIngreso} className={btnSecondary}><PlusIcon className="w-5 h-5" /> Ingreso</button>
                </div>
            </div>
            <dl className={cn(
                'grid-cols-2 gap-px bg-zinc-200/80 dark:bg-zinc-800 border-t lg:border-t-0 lg:border-l border-zinc-200/80 dark:border-zinc-800 lg:*:flex lg:*:flex-col lg:*:justify-center',
                compacto ? 'hidden md:grid' : 'grid',
            )}>
                <Cifra label="Ingresos del mes" value={`+${formatMoney(ingresosDelMes)}`} tono={verde} cargando={cargandoMes} />
                <Cifra label="Gastos del mes" value={formatMoney(gastosDelMes)} tono={neutro} cargando={cargandoMes} />
                <Cifra label="Patrimonio neto" value={formatMoney(patrimonio)} tono={patrimonio >= 0 ? neutro : rojo} />
                <Cifra label="Deuda total" value={formatMoney(deuda)} tono={deuda > 0 ? rojo : neutro} />
            </dl>
        </section>
    );
}
