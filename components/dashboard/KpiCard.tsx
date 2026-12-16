import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface KpiCardProps {
    label: string;
    /** Cifra ya formateada (el cálculo vive en quien la usa). */
    value: string;
    /** Clase de color semántico de la cifra (indigo/emerald/red…). */
    valueClassName?: string;
    icon: ReactNode;
    /** Desglose opcional bajo la cifra. */
    children?: ReactNode;
    /** Cifra principal más grande (la tarjeta ocupa el ancho en móvil). */
    hero?: boolean;
    className?: string;
    /**
     * La cifra aún no es fiable (p. ej. depende del mes y el mes todavía no se
     * conoce): se muestra un esqueleto en vez de un número que luego cambia.
     */
    loading?: boolean;
}

/**
 * Tarjeta de indicador del dashboard. Solo presentación: recibe la cifra ya
 * calculada y formateada, así el rediseño no toca ninguna lógica de dinero.
 */
export default function KpiCard({ label, value, valueClassName, icon, children, hero = false, className, loading = false }: KpiCardProps) {
    return (
        <section
            aria-label={label}
            className={cn(
                'bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-3xl shadow-sm p-4 md:p-5 flex flex-col gap-2 min-w-0',
                className,
            )}
        >
            <div className="flex items-start justify-between gap-2">
                <p className="text-[11px] leading-tight font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">{label}</p>
                <div aria-hidden="true" className="hidden min-[400px]:inline-flex items-center justify-center size-8 shrink-0 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">
                    {icon}
                </div>
            </div>
            {loading ? (
                <div role="status" aria-label={`Cargando ${label.toLowerCase()}`} className="space-y-2">
                    <div className={cn('animate-pulse rounded-xl bg-zinc-200/70 dark:bg-zinc-800', hero ? 'h-8 w-40' : 'h-7 w-28')} />
                    {children && <div className="animate-pulse rounded-lg bg-zinc-200/70 dark:bg-zinc-800 h-3 w-20" />}
                </div>
            ) : (<>
            <p
                className={cn(
                    'font-accent tabular-nums leading-none blur-sensitive whitespace-nowrap',
                    hero ? 'text-[2rem] md:text-4xl lg:text-3xl xl:text-4xl' : 'text-[1.4rem] min-[400px]:text-2xl md:text-4xl lg:text-3xl xl:text-4xl',
                    valueClassName,
                )}
            >
                {value}
            </p>
            {children && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold tabular-nums">
                    {children}
                </div>
            )}
            </>)}
        </section>
    );
}
