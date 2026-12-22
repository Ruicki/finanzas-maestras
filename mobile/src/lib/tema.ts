import { useColorScheme } from 'react-native';

const claro = {
    fondo: '#F4F7FA', tarjeta: '#FFFFFF', borde: '#D5DEE7', texto: '#0F1F2E', suave: '#4A5D6E',
    acento: '#2F6699', sobreAcento: '#FFFFFF', ingreso: '#047857', aviso: '#B45309',
};
const oscuro: typeof claro = {
    fondo: '#000D26', tarjeta: '#00193D', borde: '#0B3358', texto: '#FFFFFF', suave: '#C3CDD6',
    acento: '#F4F4F5', sobreAcento: '#0B1B30', ingreso: '#34D399', aviso: '#FBBF24',
};

export type Tema = typeof claro;

export function useTema(): Tema {
    return useColorScheme() === 'dark' ? oscuro : claro;
}
