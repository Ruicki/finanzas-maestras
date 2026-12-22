import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTema } from '@/lib/tema';

interface OpcionesProps {
    titulo: string;
    opciones: { id: number | undefined; nombre: string }[];
    elegida: number | undefined;
    onElegir: (id: number | undefined) => void;
}

/** Fila de opciones que se desliza, para elegir con un toque. */
export default function Opciones({ titulo, opciones, elegida, onElegir }: OpcionesProps) {
    const tema = useTema();
    return (
        <View style={{ gap: 8 }}>
            <Text style={[styles.titulo, { color: tema.suave }]}>{titulo}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
                {opciones.map(({ id, nombre }) => {
                    const activa = id === elegida;
                    return (
                        <Pressable key={id ?? 'ninguna'} onPress={() => onElegir(id)} accessibilityRole="radio" accessibilityState={{ checked: activa }}
                            style={[styles.opcion, { backgroundColor: activa ? tema.acento : tema.tarjeta, borderColor: activa ? tema.acento : tema.borde }]}>
                            <Text style={{ color: activa ? tema.sobreAcento : tema.texto, fontSize: 14, fontWeight: '600' }}>{nombre}</Text>
                        </Pressable>
                    );
                })}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    titulo: { fontSize: 13, fontWeight: '600' },
    opcion: { borderWidth: 1, borderRadius: 22, paddingHorizontal: 16, minHeight: 44, justifyContent: 'center' },
});
