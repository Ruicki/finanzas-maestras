/**
 * Correo en su forma canónica: sin espacios alrededor y en minúsculas.
 *
 * Antes no se normalizaba: quien se registraba como "Ana@Correo.com" y luego
 * entraba con "ana@correo.com" recibía "Credenciales inválidas" (Postgres
 * compara mayúsculas), podían existir dos cuentas que solo se diferenciaban
 * en mayúsculas, y el límite de intentos se esquivaba cambiando mayúsculas.
 */
export function normalizarCorreo(correo: string): string {
    return correo.trim().toLowerCase();
}
