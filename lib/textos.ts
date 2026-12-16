import { ErrorDeUsuario } from '@/lib/error-usuario';

/**
 * Tope de largo para los textos que llegan a las acciones de servidor.
 *
 * Las acciones son endpoints públicos y los esquemas de
 * `lib/validators/schemas.ts` (con sus `.max(100)`) no se usaban en ellas:
 * nada impedía guardar un nombre de un megabyte, que luego viaja en cada
 * carga del dashboard. Solo limita el largo; no vuelve obligatorio nada que
 * hoy pueda ir vacío. `null`/`undefined` pasan (campo no enviado).
 */
export function assertLargoMaximo(valor: unknown, campo: string, max: number): void {
    if (valor === null || valor === undefined) return;
    if (typeof valor !== 'string') throw new ErrorDeUsuario(`${campo} no es válido`);
    if (valor.length > max) throw new ErrorDeUsuario(`${campo} admite como máximo ${max} caracteres`);
}

export const LARGO = {
    nombre: 100,
    nombreDeGasto: 200,
    notas: 500,
    simbolo: 10,
    corto: 50,
} as const;
