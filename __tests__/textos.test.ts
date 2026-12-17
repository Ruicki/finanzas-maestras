import { assertLargoMaximo, LARGO } from '@/lib/textos';

describe('assertLargoMaximo', () => {
    it('acepta textos dentro del tope, vacíos y campos no enviados', () => {
        expect(() => assertLargoMaximo('Supermercado', 'El nombre', LARGO.nombre)).not.toThrow();
        expect(() => assertLargoMaximo('x'.repeat(100), 'El nombre', LARGO.nombre)).not.toThrow();
        expect(() => assertLargoMaximo('', 'El nombre', LARGO.nombre)).not.toThrow();
        expect(() => assertLargoMaximo(undefined, 'El nombre', LARGO.nombre)).not.toThrow();
        expect(() => assertLargoMaximo(null, 'Las notas', LARGO.notas)).not.toThrow();
    });

    it('rechaza un texto demasiado largo con un aviso legible', () => {
        expect(() => assertLargoMaximo('x'.repeat(101), 'El nombre', LARGO.nombre))
            .toThrow('El nombre admite como máximo 100 caracteres');
        expect(() => assertLargoMaximo('x'.repeat(1_000_000), 'Las notas', LARGO.notas)).toThrow('500');
    });

    it('rechaza lo que no es texto (las acciones son endpoints públicos)', () => {
        expect(() => assertLargoMaximo({ length: 1 }, 'El nombre', LARGO.nombre)).toThrow('no es válido');
        expect(() => assertLargoMaximo(['a'], 'El nombre', LARGO.nombre)).toThrow('no es válido');
    });
});
