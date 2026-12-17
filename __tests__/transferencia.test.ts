import { montosDeTransferencia } from '@/lib/transferencia';

describe('montosDeTransferencia', () => {
    it('misma moneda: entra lo mismo que sale', () => {
        expect(montosDeTransferencia(150)).toEqual({ entreMonedas: false, montoOrigen: 150, montoDestino: 150 });
    });

    it('entre monedas: destino = monto × tasa redondeado a centavos', () => {
        expect(montosDeTransferencia(100, 0.92).montoDestino).toBe(92);
        expect(montosDeTransferencia(10, 1 / 3).montoDestino).toBe(3.33);
    });

    it('acepta el destino sin redondear que manda el modal', () => {
        expect(montosDeTransferencia(10, 1 / 3, 10, 10 / 3).montoDestino).toBe(3.33);
    });

    it('rechaza un destino del cliente que no cuadra (negativo o inflado)', () => {
        expect(() => montosDeTransferencia(100, 0.92, 100, -92)).toThrow('no cuadran');
        expect(() => montosDeTransferencia(100, 0.92, 100, 9200)).toThrow('no cuadran');
        expect(() => montosDeTransferencia(100, 0.92, 100, NaN)).toThrow('no cuadran');
    });

    it('rechaza un origen del cliente distinto del monto', () => {
        expect(() => montosDeTransferencia(100, 0.92, 1, 92)).toThrow('no cuadran');
    });

    it('rechaza tasas no válidas', () => {
        for (const tasa of [-1, NaN, Infinity, 2_000_000]) {
            expect(() => montosDeTransferencia(100, tasa)).toThrow('tipo de cambio');
        }
    });

    it('rechaza una conversión que da menos de un centavo', () => {
        expect(() => montosDeTransferencia(0.01, 0.1)).toThrow('demasiado pequeño');
    });
});
