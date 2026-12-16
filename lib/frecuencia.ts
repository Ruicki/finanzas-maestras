/**
 * Nombre en español de la frecuencia de un ingreso. En la base se guarda en
 * inglés y con mayúsculas o minúsculas según quién lo escribió ("MONTHLY",
 * "monthly", "BIWEEKLY"…), y el historial lo mostraba tal cual: "MONTHLY".
 */
const ETIQUETAS: Record<string, string> = {
    DAILY: 'Diario',
    WEEKLY: 'Semanal',
    BIWEEKLY: 'Quincenal',
    MONTHLY: 'Mensual',
    YEARLY: 'Anual',
    ANNUAL: 'Anual',
};

export function etiquetaFrecuencia(frecuencia: string | null | undefined): string {
    if (!frecuencia) return 'Pago único';
    return ETIQUETAS[frecuencia.trim().toUpperCase()] ?? frecuencia;
}
