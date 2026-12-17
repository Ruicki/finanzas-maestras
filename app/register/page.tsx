'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { register } from '@/app/actions/auth';
import { toast } from 'sonner';
import Link from 'next/link';
import { EyeIcon, EyeOffIcon } from '@animateicons/react/lucide';
import { btnPrimary, fieldLabel, input } from '@/components/ui/styles';

export default function RegisterPage() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    async function handleSubmit(formData: FormData) {
        setLoading(true);
        try {
            const res = await register(formData);
            if (res?.error) {
                toast.error(res.error);
                setLoading(false);
            } else {
                toast.success("¡Bienvenido! Cuenta creada.");
                router.push('/');
            }
        } catch {
            // Antes un fallo de red o del servidor dejaba el botón en
            // "Creando cuenta…" para siempre, sin ningún mensaje.
            toast.error('No se pudo crear la cuenta. Inténtalo de nuevo.');
            setLoading(false);
        }
    }

    return (
        <main className="min-h-dvh flex flex-col items-center justify-center px-4 py-8">
            <div className="w-full max-w-sm sm:max-w-md bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-3xl p-6 sm:p-10 shadow-xl animate-in zoom-in-95 duration-500">
                <div className="text-center mb-8">
                    <div aria-hidden="true" className="inline-flex items-center justify-center size-12 rounded-2xl bg-indigo-600 text-white dark:bg-zinc-50 dark:text-zinc-900 text-2xl font-black mb-4 shadow-sm">$</div>
                    <h1 className="font-title text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">Crear cuenta</h1>
                    <p className="text-sm text-zinc-600 dark:text-zinc-300 mt-2">Únete y toma el control de tu dinero.</p>
                </div>

                <form action={handleSubmit} className="space-y-5">
                    <div>
                        <label htmlFor="reg-name" className={fieldLabel}>Tu nombre</label>
                        <input id="reg-name" name="name" type="text" autoComplete="name" required maxLength={100} placeholder="Ej: Ricardo" className={input} />
                    </div>

                    <div>
                        <label htmlFor="reg-email" className={fieldLabel}>Correo electrónico</label>
                        <input id="reg-email" name="email" type="email" autoComplete="email" inputMode="email" required placeholder="hola@ejemplo.com" className={input} />
                    </div>

                    <div>
                        <label htmlFor="reg-password" className={fieldLabel}>Contraseña</label>
                        <div className="relative">
                            <input
                                id="reg-password"
                                name="password"
                                type={showPassword ? "text" : "password"}
                                autoComplete="new-password"
                                required
                                minLength={8}
                                aria-describedby="reg-password-hint"
                                placeholder="••••••••"
                                className={`${input} pr-14`}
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
                        {/* La política ya existía en el servidor (lib/validators/schemas.ts)
                            pero solo se descubría al fallar el envío. */}
                        <p id="reg-password-hint" className="text-xs text-zinc-600 dark:text-zinc-300 mt-1.5 ml-1">
                            Mínimo 8 caracteres, con una mayúscula, una minúscula y un número.
                        </p>
                    </div>

                    <button type="submit" disabled={loading} aria-busy={loading} className={`${btnPrimary} w-full min-h-12 text-base`}>
                        {loading ? 'Creando cuenta…' : 'Registrarse'}
                    </button>
                </form>

                <div className="mt-8 pt-6 border-t border-zinc-200 dark:border-zinc-800 text-center">
                    <p className="text-sm text-zinc-600 dark:text-zinc-300">
                        ¿Ya tienes cuenta?{' '}
                        <Link href="/login" className="inline-flex min-h-11 items-center font-bold text-zinc-900 dark:text-white underline decoration-2 underline-offset-4">
                            Inicia sesión
                        </Link>
                    </p>
                </div>
            </div>
        </main>
    );
}
