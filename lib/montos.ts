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
        throw new Error(mensaje);
    }
}

export function assertMontoNoNegativo(monto: unknown, mensaje = 'El monto no puede ser negativo'): asserts monto is number {
    if (typeof monto !== 'number' || !Number.isFinite(monto) || monto < 0) {
        throw new Error(mensaje);
    }
}
