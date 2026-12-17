import { etiquetaFrecuencia } from '@/lib/frecuencia';

describe('etiquetaFrecuencia', () => {
    it('traduce sin importar mayúsculas', () => {
        expect(etiquetaFrecuencia('MONTHLY')).toBe('Mensual');
        expect(etiquetaFrecuencia('monthly')).toBe('Mensual');
        expect(etiquetaFrecuencia('biweekly')).toBe('Quincenal');
        expect(etiquetaFrecuencia('WEEKLY')).toBe('Semanal');
        expect(etiquetaFrecuencia('ANNUAL')).toBe('Anual');
    });

    it('sin frecuencia es un pago único', () => {
        expect(etiquetaFrecuencia(null)).toBe('Pago único');
        expect(etiquetaFrecuencia(undefined)).toBe('Pago único');
        expect(etiquetaFrecuencia('')).toBe('Pago único');
    });

    it('un valor desconocido se muestra tal cual en vez de perderse', () => {
        expect(etiquetaFrecuencia('CADA_LUNA')).toBe('CADA_LUNA');
    });
});
