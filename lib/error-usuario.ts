/**
 * Avisos para el usuario que sobreviven a producción.
 *
 * En producción, React/Next no mandan al navegador el mensaje de un error
 * lanzado en una acción del servidor: solo un `digest` (un código). Así, un
 * "Saldo insuficiente en Banco: tienes $5.14 disponibles" llegaba como
 * "An error occurred in the Server Components render…" en inglés, o como el
 * texto de respaldo del toast. En desarrollo sí llega el mensaje, por eso no
 * se notaba al probar.
 *
 * Next respeta el `digest` que ya trae un error (create-error-handler.js:
 * "If the error already has a digest, respect the original digest") y el
 * cliente de React lo copia al Error que recibe la página. Por eso
 * `ErrorDeUsuario` guarda el mensaje en su `digest` con un prefijo propio, y
 * `mensajeDeError` lo lee del otro lado.
 *
 * Solo para mensajes pensados para la persona (validaciones, saldo, permisos).
 * Un error técnico (base de datos, variables de entorno) debe seguir siendo un
 * Error normal, que en producción no enseña sus detalles.
 */
export const PREFIJO_AVISO = 'FM_AVISO:';

export class ErrorDeUsuario extends Error {
    readonly digest: string;

    constructor(mensaje: string) {
        super(mensaje);
        this.name = 'ErrorDeUsuario';
        this.digest = PREFIJO_AVISO + mensaje;
    }
}

/** El texto genérico que pone React en producción en lugar del mensaje real. */
const MENSAJE_OCULTO_POR_NEXT = /omitted in production|Server Components render/i;

/**
 * El mensaje que se le puede enseñar a la persona por un error capturado en el
 * cliente: el aviso de un `ErrorDeUsuario` (también en producción), el mensaje
 * del error si es legible, o `respaldo`.
 */
export function mensajeDeError(error: unknown, respaldo: string): string {
    if (error && typeof error === 'object') {
        const digest = (error as { digest?: unknown }).digest;
        if (typeof digest === 'string' && digest.startsWith(PREFIJO_AVISO)) {
            return digest.slice(PREFIJO_AVISO.length) || respaldo;
        }
        if (error instanceof Error && error.message && !MENSAJE_OCULTO_POR_NEXT.test(error.message)) {
            return error.message;
        }
    }
    return respaldo;
}
