'use client';

import { useState } from 'react';
import { HORAS_DE_VIGENCIA } from '@/lib/access-code';
import { useRouter } from 'next/navigation';
import { claimProfile } from '@/app/actions/auth';
import { toast } from 'sonner';
import { ArrowRightIcon, LockIcon, MailIcon, KeyRoundIcon, EyeIcon, EyeOffIcon } from '@animateicons/react/lucide';
import { LoaderIcon } from '@animateicons/react/lucide';
import Link from 'next/link';
import { btnPrimary, fieldLabel, input } from '@/components/ui/styles';

export default function ClaimPage() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    async function handleSubmit(formData: FormData) {
        setLoading(true);
        // try/catch: si la acción lanza (red caída), sin esto el botón se
        // quedaba girando para siempre.
        try {
            const res = await claimProfile(formData);
            if (res?.error) {
                toast.error(res.error);
                setLoading(false);
                return;
            }
            toast.success('Listo. Ya entraste con tu contraseña nueva.');
            router.push('/');
        } catch {
            toast.error('No se pudo completar. Revisa tu conexión e inténtalo de nuevo.');
            setLoading(false);
        }
    }

    const icono = 'absolute left-4 inset-y-0 flex items-center text-zinc-400 pointer-events-none';

    return (
        <main className="min-h-dvh flex items-center justify-center px-4 py-8 relative overflow-hidden">
            <div aria-hidden="true" className="absolute top-[-10%] left-[-10%] w-[45%] h-[40%] bg-emerald-500/10 rounded-full blur-[100px] pointer-events-none" />
            <div aria-hidden="true" className="absolute bottom-[-10%] right-[-10%] w-[45%] h-[40%] bg-cyan-500/10 rounded-full blur-[100px] pointer-events-none" />

            <div className="w-full max-w-sm sm:max-w-md bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-3xl shadow-xl p-6 sm:p-10 relative z-10 animate-in fade-in zoom-in-95 duration-500">
                <div className="text-center mb-8">
                    <div aria-hidden="true" className="inline-flex items-center justify-center size-12 rounded-2xl bg-indigo-600 text-white dark:bg-zinc-50 dark:text-zinc-900 mb-4 shadow-sm">
                        <KeyRoundIcon className="w-6 h-6" />
                    </div>
                    {/* La misma pantalla sirve para estrenar un perfil y para recuperar
                        el acceso: en los dos casos presentas el codigo y eliges correo y
                        contraseña. El titulo lo dice, porque desde el login se llega aqui
                        buscando lo segundo. */}
                    <h1 className="font-title text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
                        Recuperar acceso
                    </h1>
                    <p className="text-sm text-zinc-600 dark:text-zinc-300 mt-2">
                        Escribe el código que te dio el administrador y elige tu
                        contraseña nueva. El código sirve una sola vez y caduca a las {HORAS_DE_VIGENCIA} horas.
                    </p>
                </div>

                <form action={handleSubmit} className="space-y-5">
                    <div>
                        <label htmlFor="claim-codigo" className={fieldLabel}>Código de acceso</label>
                        <div className="relative">
                            <span aria-hidden="true" className={icono}><KeyRoundIcon className="w-5 h-5" /></span>
                            <input
                                id="claim-codigo"
                                name="code"
                                type="text"
                                placeholder="XXXXXXXXXX-XXXXXX"
                                autoComplete="one-time-code"
                                autoCapitalize="characters"
                                spellCheck={false}
                                required
                                className={`${input} pl-12 uppercase tracking-widest font-mono`}
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor="claim-email" className={fieldLabel}>Tu correo electrónico</label>
                        <div className="relative">
                            <span aria-hidden="true" className={icono}><MailIcon className="w-5 h-5" /></span>
                            <input
                                id="claim-email"
                                name="email"
                                type="email"
                                placeholder="tu@correo.com"
                                autoComplete="email"
                                inputMode="email"
                                required
                                className={`${input} pl-12`}
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor="claim-password" className={fieldLabel}>Contraseña nueva</label>
                        <div className="relative">
                            <span aria-hidden="true" className={icono}><LockIcon className="w-5 h-5" /></span>
                            <input
                                id="claim-password"
                                name="password"
                                type={showPassword ? 'text' : 'password'}
                                autoComplete="new-password"
                                minLength={8}
                                aria-describedby="claim-password-regla"
                                required
                                className={`${input} pl-12 pr-14`}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(v => !v)}
                                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                aria-pressed={showPassword}
                                className="absolute right-1 inset-y-0 my-auto inline-flex items-center justify-center size-11 rounded-xl text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                            >
                                {showPassword ? <EyeOffIcon className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
                            </button>
                        </div>
                        <p id="claim-password-regla" className="mt-1.5 ml-1 text-xs text-zinc-600 dark:text-zinc-300">
                            Mínimo 8 caracteres, con una mayúscula, una minúscula y un número.
                        </p>
                    </div>

                    <button type="submit" disabled={loading} className={`${btnPrimary} w-full min-h-12 text-base`}>
                        {loading ? (
                            <>
                                <LoaderIcon className="animate-spin w-5 h-5" />
                                <span>Comprobando…</span>
                            </>
                        ) : (
                            <>
                                <span>Recuperar acceso</span>
                                <ArrowRightIcon className="w-5 h-5" />
                            </>
                        )}
                    </button>

                    <div className="text-center">
                        <Link href="/login" className="inline-flex items-center min-h-11 px-3 text-sm font-bold text-zinc-600 dark:text-zinc-300 hover:text-zinc-800 dark:hover:text-zinc-200 transition-colors">
                            Volver a iniciar sesión
                        </Link>
                    </div>
                </form>
            </div>
        </main>
    );
}
