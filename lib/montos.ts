import { ErrorDeUsuario } from '@/lib/error-usuario';

/**
 * Guardianes de montos para las acciones de servidor.
 *
 * Las acciones de servidor son endpoints públicos: la validación del
 * formulario no basta. Y `if (monto <= 0)` no protege de todo: con `NaN`
 * cualquier comparación es falsa, así que NaN pasaba esas comprobaciones.
 * `createExpense`/`updateExpense` ni siquiera tenían una: un gasto negativo
 * sumaba dinero a la cuenta.
 */
export function assertMontoPositivo(monto: unknown, mensaje = 'El monto debe ser mayor a cero'): asserts monto is number {
    if (typeof monto !== 'number' || !Number.isFinite(monto) || monto <= 0) {
        throw new ErrorDeUsuario(mensaje);
    }
}

export function assertMontoNoNegativo(monto: unknown, mensaje = 'El monto no puede ser negativo'): asserts monto is number {
    if (typeof monto !== 'number' || !Number.isFinite(monto) || monto < 0) {
        throw new ErrorDeUsuario(mensaje);
    }
}

/**
 * Para campos opcionales (tasas, cuotas, cargos): sin valor (`null` o
 * `undefined`) no se comprueba; si lo hay, tiene que ser un número finito
 * dentro del rango. Postgres guarda NaN en columnas numeric sin protestar,
 * así que un NaN que se colaba quedaba guardado.
 */
export function assertOpcionalEnRango(valor: unknown, min: number, max: number, mensaje: string): void {
    if (valor === null || valor === undefined) return;
    if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < min || valor > max) {
        throw new ErrorDeUsuario(mensaje);
    }
}
