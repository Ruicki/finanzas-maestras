import Constants from 'expo-constants';
import Captura from '../../modules/captura/src';

const API_BASE_URL = (Constants.expoConfig?.extra?.apiBaseUrl as string | undefined) ?? 'https://finanzas-maestras.vercel.app';

export class ApiError extends Error {
    constructor(message: string, readonly status: number) {
        super(message);
    }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const res = await fetch(`${API_BASE_URL}${path}`, options);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(data?.error || 'Algo salió mal. Inténtalo de nuevo.', res.status);
    return data as T;
}

interface LoginResponse {
    deviceToken?: string;
    profile: { id: number };
}

/** Inicia sesión y deja el teléfono conectado con una llave propia, que no caduca. */
export async function conectar(email: string, password: string): Promise<void> {
    const { deviceToken, profile } = await request<LoginResponse>('/api/mobile/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Device-Name': Captura.estado().dispositivo },
        body: JSON.stringify({ email, password }),
    });
    if (!deviceToken) throw new ApiError('El servidor todavía no admite esta versión de la app.', 426);
    Captura.conectar(API_BASE_URL, deviceToken, profile.id);
}

export interface MobileContext {
    accounts: { id: number; name: string; balance: number; isDefault: boolean }[];
    categories: { id: number; name: string }[];
}

/** Las cuentas y categorías de la última vez, para abrir al instante y sin conexión. */
export function contextoGuardado(): MobileContext | null {
    const guardado = Captura.contexto();
    return guardado ? (JSON.parse(guardado) as MobileContext) : null;
}

export async function actualizarContexto(): Promise<MobileContext> {
    const contexto = await request<MobileContext>('/api/mobile/context', {
        headers: { Authorization: `Bearer ${Captura.llave()}` },
    });
    Captura.guardarContexto(JSON.stringify(contexto));
    return contexto;
}

export interface AltaRapida {
    tipo: 'gasto' | 'ingreso';
    centavos: number;
    nombre: string;
    accountId?: number;
    categoryId?: number;
}

/** Guarda en el teléfono; el envío lo hace Android en cuanto haya internet. */
export function anotar({ tipo, centavos, nombre, accountId, categoryId }: AltaRapida): void {
    Captura.encolar(JSON.stringify({
        type: 'manual',
        clientId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`,
        kind: tipo === 'gasto' ? 'GASTO' : 'INGRESO',
        amount: centavos / 100,
        name: nombre.trim() || undefined,
        accountId,
        categoryId: tipo === 'gasto' ? categoryId : undefined,
        occurredAt: new Date().toISOString(),
    }));
}
