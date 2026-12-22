import { requireNativeModule } from 'expo';

export interface EstadoDeCaptura {
    conectado: boolean;
    /** Movimientos guardados en el teléfono que aún no llegan al servidor. */
    pendientes: number;
    /** Movimientos que el servidor rechazó por datos inválidos. */
    fallidos: number;
    /** Milisegundos; 0 si nunca se ha enviado nada. */
    ultimoEnvio: number;
    /** Android tiene activado el acceso a notificaciones. */
    leeAvisos: boolean;
    dispositivo: string;
}

interface CapturaModule {
    conectar(url: string, llave: string, perfil: number): void;
    /** Borra la llave, la cola y todo lo guardado. */
    desconectar(): void;
    estado(): EstadoDeCaptura;
    llave(): string;
    encolar(item: string): void;
    contexto(): string;
    guardarContexto(json: string): void;
    abrirPermiso(): void;
}

export default requireNativeModule<CapturaModule>('Captura');
