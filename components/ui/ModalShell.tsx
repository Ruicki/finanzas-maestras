'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useScrollLock } from '@/hooks/useScrollLock';

interface ModalShellProps {
    onClose: () => void;
    /** Título visible en la cabecera. Si no hay, usa `ariaLabel`. */
    title?: ReactNode;
    /** Nombre accesible del diálogo cuando el título no es texto plano. */
    ariaLabel?: string;
    children: ReactNode;
    /** Ancho máximo en escritorio (clase de Tailwind). */
    maxWidthClass?: string;
    /** Contenido fijo al pie (botones de acción). */
    footer?: ReactNode;
    className?: string;
    /** Línea pequeña bajo el título (p. ej. "Paso 1 de 2"). */
    subtitle?: ReactNode;
    /** Capa: los historiales se abren encima de otro modal (z-60). */
    zIndexClass?: string;
}

/**
 * Contenedor común de los modales y asistentes.
 *
 * - Móvil: hoja que sube desde abajo, al alcance del pulgar, con el área
 *   segura del iPhone respetada. Escritorio: tarjeta centrada.
 * - Cabecera propia con el botón de cerrar (44 px): antes cada modal ponía la
 *   X en posición absoluta y tapaba el final del título en 360 px.
 * - `role="dialog"` + `aria-modal`, cierre con Escape, el fondo no se
 *   desplaza mientras está abierto, y el foco vuelve a donde estaba al cerrar.
 * - Solo tokens del tema: superficie, zinc e indigo. Ningún color nuevo.
 */
export default function ModalShell({
    onClose,
    title,
    ariaLabel,
    children,
    maxWidthClass = 'sm:max-w-lg',
    footer,
    className,
    subtitle,
    zIndexClass = 'z-50',
}: ModalShellProps) {
    const dialogRef = useRef<HTMLDivElement>(null);
    // onClose suele ser una función nueva en cada render; el efecto de Escape
    // no debe reengancharse por eso.
    const onCloseRef = useRef(onClose);
    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    // Mismo bloqueo de scroll que ya usan los modales (hooks/useScrollLock):
    // si el asistente también lo llama, ambos escriben lo mismo.
    useScrollLock(true);

    useEffect(() => {
        const previo = document.activeElement as HTMLElement | null;
        dialogRef.current?.focus();

        function onKey(e: KeyboardEvent) {
            if (e.key === 'Escape') onCloseRef.current();
        }
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            previo?.focus?.();
        };
    }, []);

    const tituloId = 'modal-titulo';

    return (
        <div className={cn('fixed inset-0 flex items-end sm:items-center justify-center sm:p-4', zIndexClass)}>
            <div
                aria-hidden="true"
                onClick={onClose}
                className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
            />
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={title ? tituloId : undefined}
                aria-label={title ? undefined : ariaLabel}
                tabIndex={-1}
                className={cn(
                    'relative w-full flex flex-col max-h-[92dvh] sm:max-h-[88dvh] bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800',
                    'rounded-t-3xl sm:rounded-3xl shadow-2xl outline-none',
                    'animate-in slide-in-from-bottom-8 sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-200',
                    maxWidthClass,
                    className,
                )}
            >
                {/* Asa visual de la hoja en móvil */}
                <div aria-hidden="true" className="sm:hidden mx-auto mt-2 h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />

                <div className="flex items-start justify-between gap-3 px-5 sm:px-7 pt-3 sm:pt-6">
                    <div className="min-w-0 flex-1 pt-2">
                        {title && (
                            <h2 id={tituloId} className="font-title text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
                                {title}
                            </h2>
                        )}
                        {subtitle && <p className="text-sm text-zinc-600 dark:text-zinc-300 mt-0.5">{subtitle}</p>}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Cerrar"
                        className="inline-flex items-center justify-center size-11 shrink-0 rounded-2xl text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-7 py-4 sm:py-5">
                    {children}
                </div>

                {footer && (
                    <div className="border-t border-zinc-200/80 dark:border-zinc-800 px-5 sm:px-7 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                        {footer}
                    </div>
                )}
                {!footer && <div aria-hidden="true" className="pb-[env(safe-area-inset-bottom)]" />}
            </div>
        </div>
    );
}
