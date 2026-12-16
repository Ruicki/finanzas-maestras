import { debeIrAlFinal, montoParaMostrar, montoDesdeDigitos } from '@/components/shared/SmartMoneyInput';

// Lo que hace handleChange con el texto del input: todos los dígitos en orden, /100.
function montoDe(texto: string): string {
    const raw = texto.replace(/\D/g, '');
    return raw ? (parseInt(raw, 10) / 100).toFixed(2) : '0.00';
}

// Inserta un carácter en la posición del cursor, como hace el navegador.
function teclear(valor: string, cursor: number, ch: string): { valor: string } {
    return { valor: montoDe(valor.slice(0, cursor) + ch + valor.slice(cursor)) };
}

describe('SmartMoneyInput: el cursor va siempre al final', () => {
    it('reproduce el error: con el cursor en medio, 1-2-3 daba 100.23', () => {
        // Tocó entre "0." y "00": el primer dígito entra ahí. Después React
        // reescribe el valor y el cursor queda al final (visto en Chrome:
        // 1.00 → 10.02 → 100.23).
        let v = teclear('0.00', 2, '1').valor;
        expect(v).toBe('1.00');
        v = teclear(v, v.length, '2').valor;
        expect(v).toBe('10.02');
        v = teclear(v, v.length, '3').valor;
        expect(v).toBe('100.23');
    });

    it('con el cursor al final, 1-2-3 da 1.23', () => {
        let v = '0.00';
        for (const ch of ['1', '2', '3']) v = teclear(v, v.length, ch).valor;
        expect(v).toBe('1.23');
    });

    it('un cursor suelto que no está al final se mueve al final', () => {
        expect(debeIrAlFinal(2, 2, 4)).toBe(true);
        expect(debeIrAlFinal(0, 0, 4)).toBe(true);
    });

    it('no toca un cursor que ya está al final ni una selección hecha a propósito', () => {
        expect(debeIrAlFinal(4, 4, 4)).toBe(false);
        expect(debeIrAlFinal(0, 4, 4)).toBe(false); // seleccionar todo para reemplazar
        expect(debeIrAlFinal(null, null, 4)).toBe(false);
    });
});

describe('montoParaMostrar', () => {
    it('dos decimales y separador de miles, como el resto de la app', () => {
        expect(montoParaMostrar('0.00')).toBe('0.00');
        expect(montoParaMostrar('1.23')).toBe('1.23');
        expect(montoParaMostrar('123456.78')).toBe('123,456.78');
        expect(montoParaMostrar(1500)).toBe('1,500.00');
    });

    it('vacío o inválido muestra 0.00', () => {
        expect(montoParaMostrar('')).toBe('0.00');
        expect(montoParaMostrar(undefined)).toBe('0.00');
        expect(montoParaMostrar('abc')).toBe('0.00');
        expect(montoParaMostrar(NaN)).toBe('0.00');
    });
});

describe('montoDesdeDigitos', () => {
    it('cada dígito desplaza los anteriores, como un cajero', () => {
        expect(montoDesdeDigitos('123')).toBe('1.23');
        expect(montoDesdeDigitos('1,234.567')).toBe('12345.67');
        expect(montoDesdeDigitos('')).toBe('0.00');
    });

    it('admite montos grandes hasta el tope del servidor', () => {
        // Una hipoteca de $1.2 M (antes se cortaba en $999,999.99).
        expect(montoDesdeDigitos('120000000')).toBe('1200000.00');
        expect(montoDesdeDigitos('9999999999')).toBe('99999999.99');
        expect(montoDesdeDigitos('99999999999')).toBe('99999999.99');
    });
});
