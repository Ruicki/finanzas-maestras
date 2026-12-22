'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Check, Copy } from 'lucide-react';
import ModalShell from '@/components/ui/ModalShell';
import { btnGhost, btnPrimary, btnSecondary, fieldLabel, input } from '@/components/ui/styles';
import {
    crearLlaveDeGmail, desenlazarCuenta, enlazarCuenta, revocarLlave, type EstadoDeConexion,
} from '@/app/actions/ingest';
import { MANIFIESTO_GMAIL, scriptDeGmail } from '@/lib/ingest/script-gmail';
import { formatEnTimezonaDeNegocio } from '@/lib/dates';
import { mensajeDeError } from '@/lib/error-usuario';
import { nombreDeFuente } from './nombres';
import SelectorDeCuenta, { leerSeleccion, type CuentasDisponibles } from './SelectorDeCuenta';

interface ConectarBancosModalProps {
    profileId: number;
    estado: EstadoDeConexion;
    cuentas: CuentasDisponibles;
    onClose: () => void;
    onCambio: () => Promise<void>;
}

const titulo = 'text-sm font-bold text-zinc-900 dark:text-white';
const texto = 'text-sm text-zinc-600 dark:text-zinc-300';

export default function ConectarBancosModal({ profileId, estado, cuentas, onClose, onCambio }: ConectarBancosModalProps) {
    const [script, setScript] = useState<string | null>(null);
    const [copiado, setCopiado] = useState<string | null>(null);
    const [ocupado, setOcupado] = useState(false);
    const [banco, setBanco] = useState('BANCO_GENERAL');
    const [terminacion, setTerminacion] = useState('');
    const [destino, setDestino] = useState('');

    async function ejecutar(accion: () => Promise<void>, respaldo: string) {
        setOcupado(true);
        try {
            await accion();
            await onCambio();
        } catch (error) {
            toast.error(mensajeDeError(error, respaldo));
        } finally {
            setOcupado(false);
        }
    }

    async function copiar(que: string, contenido: string) {
        try {
            await navigator.clipboard.writeText(contenido);
            setCopiado(que);
        } catch {
            toast.error('El navegador no permitió copiar. Inténtalo desde una computadora.');
        }
    }

    const generar = () => ejecutar(async () => {
        setScript(scriptDeGmail(window.location.origin, await crearLlaveDeGmail(profileId)));
        setCopiado(null);
    }, 'No se pudo preparar el script');

    const agregar = () => ejecutar(async () => {
        const registrados = await enlazarCuenta(profileId, { bank: banco, last4: terminacion, ...leerSeleccion(destino) });
        toast.success(registrados > 0 ? `Cuenta enlazada. Se registraron ${registrados} movimientos que esperaban.` : 'Cuenta enlazada');
        setTerminacion('');
        setDestino('');
    }, 'No se pudo enlazar la cuenta');

    const nombreDestino = (f: EstadoDeConexion['fuentes'][number]) =>
        cuentas.accounts.find((c) => c.id === f.accountId)?.name
        ?? cuentas.creditCards.find((c) => c.id === f.creditCardId)?.name
        ?? 'Cuenta eliminada';

    const tieneScript = estado.llaves.some((l) => l.kind === 'SCRIPT');

    return (
        <ModalShell onClose={onClose} title="Conectar bancos" subtitle="Tus movimientos llegan solos desde los avisos del banco. Nunca pedimos tus claves.">
            <div className="space-y-6">
                <section className="space-y-3">
                    <h3 className={titulo}>1. Pon tus saldos al día</h3>
                    <p className={texto}>En Cuentas, corrige cada saldo para que coincida con el del banco. Solo se registra lo que ocurra desde la conexión en adelante.</p>
                </section>

                <section className="space-y-3 border-t border-zinc-100 dark:border-zinc-800 pt-5">
                    <h3 className={titulo}>2. Di qué cuenta es cada una</h3>
                    {estado.fuentes.length > 0 && (
                        <ul className="space-y-2">
                            {estado.fuentes.map((f) => (
                                <li key={f.id} className="flex items-center justify-between gap-2 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 pl-4">
                                    <span className="min-w-0 py-2 text-sm text-zinc-900 dark:text-white break-words">
                                        {nombreDeFuente(f.bank, f.last4)} → <strong>{nombreDestino(f)}</strong>
                                    </span>
                                    <button type="button" disabled={ocupado} className={btnGhost}
                                        onClick={() => ejecutar(() => desenlazarCuenta(f.id), 'No se pudo quitar el enlace')}>Quitar</button>
                                </li>
                            ))}
                        </ul>
                    )}
                    <div className="grid sm:grid-cols-3 gap-2">
                        <div>
                            <label htmlFor="enlace-banco" className={fieldLabel}>Banco</label>
                            <select id="enlace-banco" value={banco} onChange={(e) => setBanco(e.target.value)} className={input}>
                                <option value="BANCO_GENERAL">Banco General</option>
                                <option value="BANISTMO">Banistmo</option>
                                <option value="YAPPY">Yappy</option>
                            </select>
                        </div>
                        <div>
                            <label htmlFor="enlace-term" className={fieldLabel}>Últimos 4 números</label>
                            <input id="enlace-term" inputMode="numeric" maxLength={4} value={terminacion} placeholder="Opcional"
                                onChange={(e) => setTerminacion(e.target.value.replace(/\D/g, ''))} className={input} />
                        </div>
                        <SelectorDeCuenta id="enlace-cuenta" label="En la app" valor={destino} onChange={setDestino} cuentas={cuentas} vacio="Elige una" />
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300">
                        Agrega tanto la cuenta como la tarjeta de débito: tienen números distintos. Deja los 4 números vacíos para Yappy y para las recargas, que no dicen de qué cuenta salen.
                    </p>
                    <button type="button" onClick={agregar} disabled={ocupado || !destino || (terminacion !== '' && terminacion.length !== 4)} className={`${btnSecondary} w-full`}>
                        Enlazar cuenta
                    </button>
                </section>

                <section className="space-y-3 border-t border-zinc-100 dark:border-zinc-800 pt-5">
                    <h3 className={titulo}>3. Conecta tu Gmail (Banco General y Yappy)</h3>
                    {!script ? (
                        <>
                            <p className={texto}>Un script tuyo, en tu cuenta de Google, revisa cada 5 minutos si hay avisos del banco. Hazlo desde una computadora.</p>
                            <button type="button" onClick={generar} disabled={ocupado} className={`${btnPrimary} w-full`}>
                                {tieneScript ? 'Generar un script nuevo (el anterior deja de funcionar)' : 'Preparar mi script'}
                            </button>
                        </>
                    ) : (
                        <ol className={`${texto} list-decimal pl-5 space-y-3`}>
                            <li>Abre <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener noreferrer" className="font-bold text-indigo-600 dark:text-indigo-400 underline">script.google.com</a> con la cuenta donde recibes los avisos.</li>
                            <li>
                                Borra lo que haya en <strong>Código.gs</strong> y pega esto:
                                <button type="button" onClick={() => copiar('codigo', script)} className={`${btnSecondary} w-full mt-2`}>
                                    {copiado === 'codigo' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} Copiar código
                                </button>
                            </li>
                            <li>
                                En ⚙ Configuración del proyecto, activa <strong>Mostrar el archivo de manifiesto «appsscript.json»</strong>. Vuelve al editor, abre ese archivo y reemplázalo por esto:
                                <button type="button" onClick={() => copiar('manifiesto', MANIFIESTO_GMAIL)} className={`${btnSecondary} w-full mt-2`}>
                                    {copiado === 'manifiesto' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} Copiar permisos
                                </button>
                            </li>
                            <li>Guarda, vuelve a Código.gs, elige la función <strong>instalar</strong> y pulsa <strong>Ejecutar</strong>.</li>
                            <li>Google avisará que no verificó la app: es tu propio script. Entra en Configuración avanzada, continúa y acepta. Solo pide leer Gmail, conectarse a tu app y programarse.</li>
                        </ol>
                    )}
                    {script && <p className="text-xs text-zinc-600 dark:text-zinc-300">El código lleva tu llave personal: no lo compartas. Solo sirve para anotar movimientos y puedes revocarla abajo.</p>}
                </section>

                <section className="space-y-3 border-t border-zinc-100 dark:border-zinc-800 pt-5">
                    <h3 className={titulo}>4. Instala la app en tu Android (Banistmo)</h3>
                    <p className={texto}>Banistmo solo avisa con notificaciones del teléfono. La app las lee, y además te deja anotar gastos sin conexión desde un botón en la pantalla de inicio.</p>
                </section>

                {estado.llaves.length > 0 && (
                    <section className="space-y-2 border-t border-zinc-100 dark:border-zinc-800 pt-5">
                        <h3 className={titulo}>Conexiones activas</h3>
                        <ul className="space-y-2">
                            {estado.llaves.map((l) => (
                                <li key={l.id} className="flex items-center justify-between gap-2 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 pl-4">
                                    <span className="py-2 text-sm text-zinc-900 dark:text-white">
                                        {l.name}
                                        <span className="block text-xs text-zinc-600 dark:text-zinc-300">
                                            {l.lastUsedAt
                                                ? `Última vez: ${formatEnTimezonaDeNegocio(l.lastUsedAt, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`
                                                : 'Todavía no ha enviado nada'}
                                        </span>
                                    </span>
                                    <button type="button" disabled={ocupado} className={btnGhost}
                                        onClick={() => ejecutar(() => revocarLlave(l.id), 'No se pudo desconectar')}>Desconectar</button>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </div>
        </ModalShell>
    );
}
