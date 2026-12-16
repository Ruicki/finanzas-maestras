'use client';

import React, { useState } from 'react';
import ModalShell from '@/components/ui/ModalShell';
import { btnDanger, btnGhost, btnPrimary, btnSecondary, fieldLabel, input } from '@/components/ui/styles';
import { ProfileWithData } from '@/types';
import { toast } from 'sonner';
import { EyeIcon, EyeOffIcon, ShieldCheckIcon } from '@animateicons/react/lucide';
import { resetProfileData, updateColorTheme } from '@/app/actions/budget';
import { resetOnboarding } from '@/app/actions/onboarding';
import { updateProfile } from '@/app/actions/auth';
import { confirmDelete } from '@/components/shared/DeleteConfirmation';
import { useColorTheme } from '@/components/color-theme-provider';
import { COLOR_THEMES, type ColorThemeId } from '@/lib/color-themes';

interface UserSettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    profile: ProfileWithData;
    onUpdate: () => void;
}

export default function UserSettingsModal({ isOpen, onClose, profile, onUpdate }: UserSettingsModalProps) {
    // El bloqueo de scroll lo pone ModalShell mientras está montado.
    const { colorTheme, setColorTheme } = useColorTheme();
    const [showPassword, setShowPassword] = useState(false);
    const [passwords, setPasswords] = useState({ current: '', new: '', confirm: '' });
    const [strength, setStrength] = useState(0);
    const [saving, setSaving] = useState(false);
    const [reabriendoIntro, setReabriendoIntro] = useState(false);

    /**
     * El provider del tema vive en el layout raiz y no conoce la sesion —eso es
     * lo que le permite servir tambien a /login y /register—, asi que quien
     * persiste es este modal, que si tiene profile.id.
     *
     * El cambio visual se aplica primero y la escritura va detras: si la red
     * falla, el usuario ya ve su tema y solo se pierde que viaje a otro
     * dispositivo, que es lo menos grave de los dos.
     */
    async function elegirTema(theme: ColorThemeId) {
        setColorTheme(theme);
        try {
            await updateColorTheme(profile.id, theme);
        } catch (error) {
            // Se conserva el detalle real —la sesion caducada, un tema invalido—
            // pero siempre con el contexto de que el cambio SI se aplico aqui:
            // "No autenticado" a secas, al pulsar un color, no le dice nada al
            // usuario sobre lo que acaba de pasar.
            const detalle = error instanceof Error ? error.message : null;
            toast.error(
                detalle
                    ? `El tema se aplicó en este dispositivo, pero no se pudo guardar en tu cuenta: ${detalle}`
                    : 'El tema se aplicó en este dispositivo, pero no se pudo guardar en tu cuenta',
            );
        }
    }

    async function verIntroOtraVez() {
        if (reabriendoIntro) return;
        setReabriendoIntro(true);
        try {
            await resetOnboarding(profile.id);
            onClose();
            // El dashboard decide si mostrar la introduccion a partir del perfil
            // que le llega del servidor, asi que hay que recargar para que la vea
            // con onboardingSeenAt ya en null.
            window.location.reload();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'No se pudo reabrir la introducción');
            setReabriendoIntro(false);
        }
    }

    const checkStrength = (pass: string) => {
        let s = 0;
        if (pass.length > 7) s += 1;
        if (/[A-Z]/.test(pass)) s += 1;
        if (/[0-9]/.test(pass)) s += 1;
        if (/[^a-zA-Z0-9]/.test(pass)) s += 1;
        setStrength(s); // 0-4
    };

    const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        setPasswords({ ...passwords, new: val });
        checkStrength(val);
    };

    const handleSave = async () => {
        if (!passwords.new) {
            onClose();
            return;
        }

        if (passwords.new !== passwords.confirm) {
            toast.error("Las contraseñas no coinciden");
            return;
        }
        // La misma regla que aplica el servidor (authSchema). Antes bastaba
        // con 2 de 4 barras, así que "abcdefgh1" pasaba aquí y no allí.
        if (passwords.new.length < 8 || !/[A-Z]/.test(passwords.new) || !/[a-z]/.test(passwords.new) || !/[0-9]/.test(passwords.new)) {
            toast.error("La contraseña necesita 8 caracteres o más, con una mayúscula, una minúscula y un número");
            return;
        }
        if (!passwords.current) {
            toast.error("Escribe tu contraseña actual para confirmar el cambio");
            return;
        }

        setSaving(true);
        try {
            const formData = new FormData();
            formData.set('password', passwords.new);
            formData.set('currentPassword', passwords.current);
            const res = await updateProfile(profile.id, formData);
            if (res?.error) {
                toast.error(res.error);
                return;
            }
            toast.success("Contraseña actualizada");
            onUpdate();
            onClose();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Error al guardar los ajustes");
        } finally {
            setSaving(false);
        }
    };

    const handleResetProfile = async () => {
        try {
            await resetProfileData(profile.id);
            toast.success("Perfil reseteado exitosamente");
            onUpdate();
            onClose();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Error al resetear el perfil");
        }
    };

    // Helper for bar coloring logic
    const getBarColor = (barIndex: number) => {
        if (strength === 0) return 'bg-zinc-200 dark:bg-zinc-700';
        // 1: Red (1 bar)
        if (strength === 1 && barIndex === 0) return 'bg-red-500';
        if (strength === 1) return 'bg-zinc-200 dark:bg-zinc-700';

        // 2: Yellow (2 bars)
        if (strength === 2 && barIndex <= 1) return 'bg-yellow-500';
        if (strength === 2) return 'bg-zinc-200 dark:bg-zinc-700';

        // 3: Blue (3 bars)
        if (strength === 3 && barIndex <= 2) return 'bg-blue-500';
        if (strength === 3) return 'bg-zinc-200 dark:bg-zinc-700';

        // 4: Green (4 bars)
        if (strength === 4) return 'bg-emerald-500';

        return 'bg-zinc-200 dark:bg-zinc-700';
    }


    if (!isOpen) return null;

    const seccion = 'space-y-3 border-t border-zinc-100 dark:border-zinc-800 pt-5';
    const tituloSeccion = 'text-sm font-bold text-zinc-900 dark:text-white';

    return (
        <ModalShell
            onClose={onClose}
            title="Ajustes"
            subtitle={profile.name}
            footer={
                <div className="flex gap-2">
                    <button type="button" onClick={onClose} disabled={saving} className={`${btnSecondary} flex-1`}>Cancelar</button>
                    <button type="button" onClick={handleSave} disabled={saving} className={`${btnPrimary} flex-1`}>
                        {saving ? 'Guardando…' : 'Guardar'}
                    </button>
                </div>
            }
        >
            <div className="space-y-5">
                <section aria-labelledby="ajustes-tema" className="space-y-3">
                    <div>
                        <h3 id="ajustes-tema" className={tituloSeccion}>Tema de color</h3>
                        <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5">Se aplica al instante y se guarda en tu cuenta.</p>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                        {COLOR_THEMES.map((theme) => {
                            const activo = colorTheme === theme.id;
                            return (
                                <button
                                    key={theme.id}
                                    type="button"
                                    onClick={() => elegirTema(theme.id)}
                                    aria-pressed={activo}
                                    title={`${theme.label} · títulos en ${theme.fontLabel}`}
                                    className={`flex flex-col items-center gap-1.5 rounded-2xl p-1.5 border-2 transition-colors ${activo ? 'border-indigo-500 bg-zinc-50 dark:bg-zinc-800/60' : 'border-transparent hover:border-zinc-200 dark:hover:border-zinc-700'}`}
                                >
                                    <div className="w-full h-10 rounded-xl overflow-hidden flex flex-col shadow-inner" aria-hidden="true">
                                        {[theme.accent, theme.secondary, theme.surface, theme.background].map((hex, i) => (
                                            <div key={i} className="flex-1" style={{ backgroundColor: hex }} />
                                        ))}
                                    </div>
                                    <span className={`text-[11px] font-bold truncate w-full text-center ${activo ? 'text-zinc-900 dark:text-white' : 'text-zinc-600 dark:text-zinc-300'}`}>
                                        {theme.label}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </section>

                <section aria-labelledby="ajustes-seguridad" className={seccion}>
                    <div className="flex items-center justify-between gap-2">
                        <h3 id="ajustes-seguridad" className={`${tituloSeccion} flex items-center gap-2`}>
                            <ShieldCheckIcon size={16} className="text-indigo-500" />
                            Cambiar contraseña
                        </h3>
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            aria-pressed={showPassword}
                            className={`${btnGhost} min-h-11 px-3 text-xs`}
                        >
                            {showPassword ? <EyeOffIcon size={14} /> : <EyeIcon size={14} />}
                            {showPassword ? 'Ocultar' : 'Mostrar'}
                        </button>
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 -mt-1">
                        Déjalo vacío si no quieres cambiarla. Mínimo 8 caracteres, con una mayúscula, una minúscula y un número.
                    </p>

                    <div>
                        <label htmlFor="ajustes-pass-actual" className={fieldLabel}>Contraseña actual</label>
                        <input
                            id="ajustes-pass-actual"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            value={passwords.current}
                            onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
                            className={input}
                        />
                    </div>
                    <div>
                        <label htmlFor="ajustes-pass-nueva" className={fieldLabel}>Nueva contraseña</label>
                        <input
                            id="ajustes-pass-nueva"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={passwords.new}
                            onChange={handlePasswordChange}
                            aria-describedby={passwords.new ? 'ajustes-pass-fuerza' : undefined}
                            className={input}
                        />
                        {passwords.new && (
                            <div className="mt-2 flex items-center gap-2">
                                <div className="flex h-1.5 flex-1 gap-1" aria-hidden="true">
                                    {[0, 1, 2, 3].map((i) => (
                                        <div key={i} className={`flex-1 rounded-full transition-colors duration-300 ${getBarColor(i)}`} />
                                    ))}
                                </div>
                                <span id="ajustes-pass-fuerza" className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 w-16 text-right">
                                    {['Muy débil', 'Débil', 'Aceptable', 'Buena', 'Fuerte'][strength]}
                                </span>
                            </div>
                        )}
                    </div>
                    <div>
                        <label htmlFor="ajustes-pass-confirmar" className={fieldLabel}>Confirmar nueva contraseña</label>
                        <input
                            id="ajustes-pass-confirmar"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={passwords.confirm}
                            onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                            aria-invalid={passwords.confirm.length > 0 && passwords.confirm !== passwords.new}
                            className={input}
                        />
                        {passwords.confirm.length > 0 && passwords.confirm !== passwords.new && (
                            <p className="mt-1.5 ml-1 text-xs font-medium text-red-600 dark:text-red-400">No coincide con la nueva contraseña.</p>
                        )}
                    </div>
                </section>

                <section aria-labelledby="ajustes-intro" className={seccion}>
                    <h3 id="ajustes-intro" className="sr-only">Introducción</h3>
                    <button
                        type="button"
                        onClick={verIntroOtraVez}
                        disabled={reabriendoIntro}
                        className="w-full min-h-11 text-left px-4 py-3 rounded-2xl bg-zinc-50 dark:bg-zinc-800/50 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50"
                    >
                        <span className="block text-sm font-bold text-zinc-800 dark:text-zinc-100">
                            {reabriendoIntro ? 'Abriendo…' : 'Ver la introducción otra vez'}
                        </span>
                        <span className="block text-xs text-zinc-600 dark:text-zinc-300 mt-0.5">
                            Repasa los pasos de bienvenida. No borra ninguno de tus datos.
                        </span>
                    </button>
                </section>

                <section aria-labelledby="ajustes-peligro" className="space-y-3 border-t border-red-100 dark:border-red-900/30 pt-5">
                    <h3 id="ajustes-peligro" className="text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">Zona de peligro</h3>
                    <div className="rounded-2xl border border-red-200 dark:border-red-900/40 bg-red-50 dark:bg-red-900/10 p-4">
                        <p className="font-bold text-zinc-900 dark:text-red-200">Borrar todos mis datos</p>
                        <p className="text-xs text-zinc-600 dark:text-red-300/80 mt-1 mb-4">
                            Elimina para siempre tus cuentas, gastos, metas y tarjetas de este perfil. No se puede deshacer.
                        </p>
                        <button
                            type="button"
                            className={`${btnDanger} w-full`}
                            onClick={() => confirmDelete(
                                handleResetProfile,
                                '¿Borrar todos tus datos?',
                                'Esta acción borrará TODOS tus datos financieros de este perfil (Cuentas, Gastos, Tarjetas, Metas) y no se puede deshacer.',
                            )}
                        >
                            Borrar todos mis datos
                        </button>
                    </div>
                </section>
            </div>
        </ModalShell>
    );
}
