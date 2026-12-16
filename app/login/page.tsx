'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { login } from '@/app/actions/auth';
import { toast } from 'sonner';
import { ArrowRightIcon, LockIcon, MailIcon, EyeIcon, EyeOffIcon } from '@animateicons/react/lucide';
import { LoaderIcon } from '@animateicons/react/lucide';
import { btnPrimary, btnSecondary, fieldLabel, input } from '@/components/ui/styles';

export default function LoginPage() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    async function handleSubmit(formData: FormData) {
        setLoading(true);
        try {
            const result = await login(formData);
            if (result?.error) {
                toast.error(result.error);
                setLoading(false);
            } else {
                toast.success('¡Bienvenido!');
                router.refresh(); // Refrescar para actualizar estado de sesión/middleware
                // Usar window.location como respaldo para asegurar recarga completa si es necesario
                window.location.href = '/';
            }
        } catch {
            toast.error('Ocurrió un error inesperado');
            setLoading(false);
        }
    }

    return (
        <main className="min-h-dvh flex items-center justify-center px-4 py-8 relative overflow-hidden">
            {/* Decoración de fondo, derivada del acento del tema */}
            <div aria-hidden="true" className="absolute top-[-10%] left-[-10%] w-[45%] h-[40%] bg-indigo-500/10 rounded-full blur-[100px] pointer-events-none" />
            <div aria-hidden="true" className="absolute bottom-[-10%] right-[-10%] w-[45%] h-[40%] bg-purple-500/10 rounded-full blur-[100px] pointer-events-none" />

            <div className="w-full max-w-sm sm:max-w-md bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-3xl shadow-xl p-6 sm:p-10 relative z-10 animate-in fade-in zoom-in-95 duration-500">
                <div className="text-center mb-8">
                    <div aria-hidden="true" className="inline-flex items-center justify-center size-12 rounded-2xl bg-indigo-600 text-white dark:bg-zinc-50 dark:text-zinc-900 text-2xl font-black mb-4 shadow-sm">$</div>
                    <h1 className="font-title text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
                        Finanzas Maestras
                    </h1>
                    <p className="text-sm text-zinc-600 dark:text-zinc-300 mt-2">
                        Inicia sesión para controlar tu flujo.
                    </p>
                </div>

                <form action={handleSubmit} className="space-y-5">
                    <div>
                        <label htmlFor="login-email" className={fieldLabel}>Correo electrónico</label>
                        <div className="relative">
                            <span aria-hidden="true" className="absolute left-4 inset-y-0 flex items-center text-zinc-400 pointer-events-none"><MailIcon className="w-5 h-5" /></span>
                            <input
                                id="login-email"
                                name="email"
                                type="email"
                                autoComplete="email"
                                inputMode="email"
                                placeholder="tu@correo.com"
                                required
                                className={`${input} pl-12`}
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor="login-password" className={fieldLabel}>Contraseña</label>
                        <div className="relative">
                            <span aria-hidden="true" className="absolute left-4 inset-y-0 flex items-center text-zinc-400 pointer-events-none"><LockIcon className="w-5 h-5" /></span>
                            <input
                                id="login-password"
                                name="password"
                                type={showPassword ? "text" : "password"}
                                autoComplete="current-password"
                                placeholder="••••••••"
                                required
                                className={`${input} pl-12 pr-14`}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                aria-pressed={showPassword}
                                className="absolute right-1 inset-y-0 my-auto inline-flex items-center justify-center size-11 rounded-xl text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                            >
                                {showPassword ? <EyeOffIcon className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
                            </button>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        aria-busy={loading}
                        className={`${btnPrimary} w-full min-h-12 text-base`}
                    >
                        {loading ? (
                            <>
                                <LoaderIcon className="animate-spin w-5 h-5" />
                                <span>Ingresando…</span>
                            </>
                        ) : (
                            <>
                                <span>Ingresar</span>
                                <ArrowRightIcon className="w-5 h-5" />
                            </>
                        )}
                    </button>

                    {/* Antes esto decia solo "contacta al administrador", sin explicar
                        que pasa despues. El camino existe y es concreto: te dan un
                        codigo y eliges tu contraseña nueva tu, no te la dicen. */}
                    <p className="text-center text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                        ¿Olvidaste tu contraseña? Pídele un código de acceso al
                        administrador y úsalo en{' '}
                        <a href="/claim" className="font-bold text-zinc-700 dark:text-zinc-200 underline underline-offset-2">
                            recuperar acceso
                        </a>
                        {' '}para elegir una nueva.
                    </p>
                </form>

                <div className="flex flex-col gap-3 mt-8 pt-6 border-t border-zinc-200 dark:border-zinc-800">
                    <p className="text-center text-xs font-medium text-zinc-600 dark:text-zinc-300">¿No tienes una cuenta aún?</p>
                    <a href="/register" className={`${btnSecondary} w-full`}>
                        Crear cuenta nueva
                    </a>
                    <a
                        href="/claim"
                        className="min-h-11 inline-flex items-center justify-center text-center text-xs text-indigo-700 dark:text-indigo-300 hover:underline font-bold"
                    >
                        ¿Tienes un código de invitación? Canjéalo aquí.
                    </a>
                </div>
            </div>
        </main>
    );
}
