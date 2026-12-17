import { toMoney } from '@/lib/decimal';
import { ErrorDeUsuario } from '@/lib/error-usuario';

/** Tasa de cambio máxima aceptada (1 unidad de origen → como mucho 1,000,000 de destino). */
export const TASA_MAXIMA = 1_000_000;

/**
 * Montos de una transferencia, calculados en el servidor.
 *
 * Antes, en una transferencia entre monedas, el monto que entraba a la cuenta
 * destino era el `destAmount` que mandaba el cliente, sin comprobarlo: un
 * valor negativo, NaN o inflado cambiaba el saldo destino a voluntad. Ahora
 * el destino es `monto × tasa` redondeado a centavos, y si el cliente manda
 * sus propias cifras deben coincidir (±1 centavo) o se rechaza.
 */
export function montosDeTransferencia(
    monto: number,
    tasa?: number,
    montoOrigenCliente?: number,
    montoDestinoCliente?: number,
): { entreMonedas: boolean; montoOrigen: number; montoDestino: number } {
    const entreMonedas = tasa != null && tasa !== 0;
    if (!entreMonedas) {
        return { entreMonedas: false, montoOrigen: monto, montoDestino: monto };
    }
    if (typeof tasa !== 'number' || !Number.isFinite(tasa) || tasa <= 0 || tasa > TASA_MAXIMA) {
        throw new ErrorDeUsuario('El tipo de cambio no es válido');
    }
    const montoDestino = toMoney(monto * tasa);
    if (!(montoDestino > 0)) {
        throw new ErrorDeUsuario('El monto convertido es demasiado pequeño');
    }
    const coincide = (valor: number | undefined, esperado: number) =>
        valor == null || (Number.isFinite(valor) && Math.abs(valor - esperado) <= 0.01);
    if (!coincide(montoOrigenCliente, monto) || !coincide(montoDestinoCliente, montoDestino)) {
        throw new ErrorDeUsuario('Los montos de la transferencia no cuadran con el tipo de cambio');
    }
    return { entreMonedas: true, montoOrigen: monto, montoDestino };
}
