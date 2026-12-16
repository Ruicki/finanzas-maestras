/**
 * Retención de ISR que toca en UN pago, a partir de la retención mensual.
 *
 * `calculateISR` (app/actions/salary.ts) devuelve la retención de un mes
 * completo: proyecta el bruto mensual ×13, aplica los tramos y divide entre
 * 12. En quincenal hay dos pagos al mes, así que cada uno retiene la mitad.
 * Antes cada quincena retenía el mes entero: el doble de ISR al mes.
 * (El Seguro Social y el Educativo ya se calculaban sobre el monto del
 * período, así que no cambian.)
 */
export function isrDelPeriodo(isrMensual: number, frecuencia: 'monthly' | 'biweekly'): number {
    return frecuencia === 'biweekly' ? isrMensual / 2 : isrMensual;
}
