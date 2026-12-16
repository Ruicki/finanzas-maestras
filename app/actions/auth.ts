'use server';

import { cookies } from 'next/headers';
import { generarCodigo, codigoVigente, normalizarCodigo } from '@/lib/access-code';
import { datosInicialesDelPerfil } from '@/lib/perfil-nuevo';
import { reportError } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { signSession, verifySession, requireAuth, requireOwnership } from '@/lib/auth-utils';
import { checkRateLimit } from '@/lib/rate-limit';
import { contrasenaValida } from '@/lib/contrasena';
import { normalizarCorreo } from '@/lib/email';
import { buscarPerfilPorCorreo, correoEnUso } from '@/lib/perfil-por-correo';
import { validate, authSchema, claimSchema } from '@/lib/validators/schemas';
import { z } from 'zod';

const SESSION_COOKIE = 'auth_session';
const IMPERSONATE_COOKIE = 'impersonate_id';
const BCRYPT_ROUNDS = 12;

const SIETE_DIAS = 60 * 60 * 24 * 7;
const UNA_HORA = 60 * 60;

/**
 * Las mismas opciones para las cookies de sesión y de suplantación (estaban
 * copiadas cuatro veces). `sameSite: 'lax'` explícito: sin él, el valor por
 * defecto depende del navegador; con `lax` la cookie no viaja en peticiones
 * POST iniciadas desde otro sitio.
 */
function opcionesDeCookie(maxAge: number) {
    return {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax' as const,
        maxAge,
        path: '/',
    };
}

export async function login(formData: FormData) {
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;

    if (!email || !password) {
        return { error: 'Por favor ingrese correo y contraseña' };
    }

    const rateLimit = await checkRateLimit(`login:${normalizarCorreo(email)}`);
    if (!rateLimit.allowed) {
        return { error: `Demasiados intentos. Intenta de nuevo en ${Math.ceil(rateLimit.retryAfterMs / 60000)} minutos` };
    }

    try {
        const profile = await buscarPerfilPorCorreo(email);

        // Mismo tiempo exista o no el correo (ver lib/contrasena.ts).
        const isValid = await contrasenaValida(password, profile?.password);

        if (!profile || !isValid) {
            return { error: 'Credenciales inválidas' };
        }

        // Crear sesión segura con JWT
        const token = await signSession({
            userId: profile.id.toString(),
            role: profile.role
        });

        const cookieStore = await cookies();
        cookieStore.set(SESSION_COOKIE, token, opcionesDeCookie(SIETE_DIAS));

        return { success: true };

    } catch (error) {
        reportError(error, { accion: 'iniciar sesion' });
        return { error: 'Error interno del servidor' };
    }
}

export async function logout() {
    const cookieStore = await cookies();
    cookieStore.delete(SESSION_COOKIE);
    // También la de suplantación, como hace /login?salir=1 (proxy.ts): si no,
    // seguía viva hasta una hora y el siguiente admin que entrara en este
    // navegador empezaba viendo el perfil que suplantaba el anterior.
    cookieStore.delete(IMPERSONATE_COOKIE);
    redirect('/login');
}

export async function register(formData: FormData) {
    const name = formData.get('name') as string;
    const email = normalizarCorreo((formData.get('email') as string) ?? '');
    const password = formData.get('password') as string;

    const validation = validate(authSchema, { name, email, password });
    if (!validation.success) return { error: validation.error };

    const rateLimit = await checkRateLimit(`register:${email}`);
    if (!rateLimit.allowed) {
        return { error: `Demasiados intentos. Intenta de nuevo en ${Math.ceil(rateLimit.retryAfterMs / 60000)} minutos` };
    }

    try {
        if (await correoEnUso(email)) return { error: 'Este correo ya está registrado' };

        const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

        const newProfile = await prisma.profile.create({
            data: {
                name,
                email,
                password: hashedPassword,
                // Cuenta de Efectivo y categorias en el mismo create: anidado es
                // una sola escritura atomica, asi que no existe el perfil a
                // medio montar que antes reparaba el render de la pagina.
                ...datosInicialesDelPerfil,
            }
        });

        // Crear sesión segura
        const token = await signSession({
            userId: newProfile.id.toString(),
            role: newProfile.role
        });

        const cookieStore = await cookies();
        cookieStore.set(SESSION_COOKIE, token, opcionesDeCookie(SIETE_DIAS));

        return { success: true };

    } catch (error) {
        reportError(error, { accion: 'registrar cuenta' });
        return { error: 'Error al registrar usuario' };
    }
}

export async function updateProfile(profileId: number, formData: FormData) {
    const name = formData.get('name') as string;
    const correoEscrito = formData.get('email') as string;
    const email = correoEscrito ? normalizarCorreo(correoEscrito) : correoEscrito;
    const password = formData.get('password') as string;
    const currentPassword = formData.get('currentPassword') as string;

    try {
        await requireOwnership(profileId);

        // Mismas reglas que el registro: antes aquí no se validaba nada, y el
        // medidor de Ajustes dejaba pasar "abcdefgh1" (sin mayúscula).
        if (email) {
            const v = validate(authSchema.shape.email, email);
            if (!v.success) return { error: v.error };
        }
        if (password) {
            const v = validate(authSchema.shape.password, password);
            if (!v.success) return { error: v.error };
        }
        // Mismo tope que el registro (100): antes el nombre no tenía límite aquí.
        if (name) {
            const v = validate(authSchema.shape.name, name);
            if (!v.success) return { error: v.error };
        }

        const data: { name?: string; email?: string; password?: string } = {};
        if (name) data.name = name;

        // Cambiar la contraseña **o el correo** (que es con lo que se entra)
        // exige confirmar la contraseña actual. Sin esto, cualquiera con la
        // sesión abierta (p. ej. un dispositivo compartido) podía cambiar el
        // correo y dejar al dueño sin poder entrar; antes solo se pedía para
        // la contraseña.
        const actual = email || password
            ? await prisma.profile.findUnique({ where: { id: profileId } })
            : null;
        if ((email || password) && !actual) return { error: 'Perfil no encontrado' };
        const cambiaCorreo = Boolean(email) && email !== actual?.email;
        if ((cambiaCorreo || password) && actual?.password) {
            const isValid = currentPassword && await bcrypt.compare(currentPassword, actual.password);
            if (!isValid) return { error: 'La contraseña actual no es correcta' };
        }

        if (cambiaCorreo) {
            // Verificar unicidad si el correo cambia
            if (await correoEnUso(email, profileId)) return { error: 'Este correo ya está en uso' };
            data.email = email;
        }
        if (password) {
            data.password = await bcrypt.hash(password, BCRYPT_ROUNDS);
        }

        await prisma.profile.update({
            where: { id: profileId },
            data
        });

        return { success: true };
    } catch (error) {
        reportError(error, { accion: 'actualizar perfil', profileId });
        return { error: 'Error actualizando perfil' };
    }
}

/**
 * Emite un codigo de un solo uso para un perfil.
 *
 * Sirve para estrenar un perfil creado por un administrador y, desde ahora,
 * para recuperar el acceso de quien olvido su contraseña: antes esto solo se
 * ofrecia a perfiles sin correo, asi que el unico camino para el resto era que
 * un administrador le pusiera una contraseña nueva y se la dijera —y esa
 * contraseña la sigue sabiendo el administrador—. Con el codigo, la elige la
 * persona.
 *
 * Emitir uno nuevo invalida el anterior: solo hay un `accessCode` por perfil.
 */
export async function generateAccessCode(profileId: number) {
    try {
        const { role } = await requireAuth();
        if (role !== 'ADMIN') return { error: 'Acceso denegado: solo administradores' };

        const { codigo, expira } = generarCodigo();

        await prisma.profile.update({
            where: { id: profileId },
            data: { accessCode: codigo }
        });

        revalidatePath('/');
        return { success: true, code: codigo, expiresAt: expira.toISOString() };
    } catch (error) {
        reportError(error, { accion: 'generar codigo de acceso', targetId: profileId });
        return { error: 'Error generando código' };
    }
}

export async function claimProfile(formData: FormData) {
    const rawCode = formData.get('code') as string;
    const correoEscrito = formData.get('email') as string;
    const email = correoEscrito ? normalizarCorreo(correoEscrito) : correoEscrito;
    const password = formData.get('password') as string;

    if (!rawCode || !email || !password) {
        return { error: 'Todos los campos son obligatorios' };
    }

    const datosValidos = validate(claimSchema, { email, password });
    if (!datosValidos.success) return { error: datosValidos.error };

    const rateLimit = await checkRateLimit(`claim:${email}`);
    if (!rateLimit.allowed) {
        return { error: `Demasiados intentos. Intenta de nuevo en ${Math.ceil(rateLimit.retryAfterMs / 60000)} minutos` };
    }

    const code = normalizarCodigo(rawCode);

    try {
        // verificar código
        const profile = await prisma.profile.findUnique({
            where: { accessCode: code }
        });

        // El mismo mensaje para "no existe" y "caducado": distinguirlos le diria
        // a quien prueba codigos cuales llegaron a ser validos alguna vez.
        if (!profile || !codigoVigente(code)) {
            return { error: 'Código inválido o expirado. Pide uno nuevo al administrador.' };
        }

        // verificar unicidad del correo (a menos que sea el mismo perfil)
        if (await correoEnUso(email, profile.id)) {
            return { error: 'Este correo ya está en uso por otro usuario.' };
        }

        const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

        // Consumir el código en la misma sentencia que lo comprueba: con
        // leer y luego escribir, dos personas con el mismo código pasaban las
        // dos, la última sobrescribía correo y contraseña y ambas recibían
        // sesión. Ahora solo la primera encuentra el código todavía puesto.
        const { count } = await prisma.profile.updateMany({
            where: { id: profile.id, accessCode: code },
            data: {
                email,
                password: hashedPassword,
                accessCode: null,
            },
        });
        if (count === 0) {
            return { error: 'Código inválido o expirado. Pide uno nuevo al administrador.' };
        }

        // Inicio de sesión automático seguro
        const token = await signSession({
            userId: profile.id.toString(),
            role: profile.role
        });

        const cookieStore = await cookies();
        cookieStore.set(SESSION_COOKIE, token, opcionesDeCookie(SIETE_DIAS));

        return { success: true };

    } catch (error) {
        reportError(error, { accion: 'canjear codigo de acceso' });
        return { error: 'Error reclamando perfil' };
    }
}

export async function resetPassword(profileId: number, newPassword: string) {
    const pwdValidation = validate(z.object({ password: z.string().min(8).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/) }), { password: newPassword });
    if (!pwdValidation.success) return { error: pwdValidation.error };

    try {
        const { role } = await requireAuth();
        if (role !== 'ADMIN') return { error: 'Acceso denegado: solo administradores' };

        const hashedPassword = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
        await prisma.profile.update({
            where: { id: profileId },
            data: { password: hashedPassword }
        });
        return { success: true };
    } catch (error) {
        reportError(error, { accion: 'restablecer contrasena' });
        return { error: 'Error al restablecer la contraseña' };
    }
}

export async function startImpersonation(targetId: number) {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;

    if (!token) return { error: 'No autorizado' };

    const payload = await verifySession(token);
    if (!payload || payload.role !== 'ADMIN') {
        return { error: 'Solo los administradores pueden realizar esta acción' };
    }

    cookieStore.set(IMPERSONATE_COOKIE, targetId.toString(), opcionesDeCookie(UNA_HORA));

    revalidatePath('/');
    // Dynamic import to break circular dependency auth ↔ audit
    const { registrarAuditoria } = await import('@/lib/auditoria');
    await registrarAuditoria('IMPERSONATE_START', `Impersonación iniciada para ID: ${targetId}`, targetId);
    return { success: true };
}

export async function stopImpersonation() {
    const cookieStore = await cookies();
    cookieStore.delete(IMPERSONATE_COOKIE);
    revalidatePath('/');
    return { success: true };
}
