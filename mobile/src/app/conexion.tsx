import { useEffect, useState } from 'react';
import { Alert, AppState, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTema } from '@/lib/tema';
import Captura from '../../modules/captura/src';

export default function ConexionScreen() {
    const tema = useTema();
    const [estado, setEstado] = useState(() => Captura.estado());

    useEffect(() => {
        // Al volver de los ajustes de Android, el permiso pudo haber cambiado.
        const suscripcion = AppState.addEventListener('change', (s) => {
            if (s === 'active') setEstado(Captura.estado());
        });
        return () => suscripcion.remove();
    }, []);

    function salir() {
        const aviso = estado.pendientes > 0
            ? `Hay ${estado.pendientes} sin enviar y se perderán.`
            : 'Dejarán de llegar los movimientos de Banistmo. La llave se revoca desde la web, en Conectar bancos.';
        Alert.alert('¿Desconectar este teléfono?', aviso, [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Desconectar', style: 'destructive', onPress: () => {
                    Captura.desconectar();
                    router.replace('/login');
                },
            },
        ]);
    }

    const tarjeta = [styles.tarjeta, { backgroundColor: tema.tarjeta, borderColor: tema.borde }];
    const titulo = [styles.titulo, { color: tema.texto }];
    const texto = [styles.texto, { color: tema.suave }];

    return (
        <ScrollView style={{ backgroundColor: tema.fondo }} contentContainerStyle={styles.contenido}>
            <View style={tarjeta}>
                <Text style={titulo}>{estado.leeAvisos ? 'Banistmo conectado' : 'Conecta Banistmo'}</Text>
                <Text style={texto}>
                    {estado.leeAvisos
                        ? 'Cada notificación de la app de Banistmo con un monto llega a tus finanzas. Las de otras apps se descartan sin leerlas, y los códigos nunca salen del teléfono.'
                        : 'Activa «Movimientos del banco» en la lista que se abre. Solo se usan las notificaciones de la app de Banistmo.'}
                </Text>
                {!estado.leeAvisos && (
                    <>
                        <Pressable style={[styles.boton, { backgroundColor: tema.acento }]} onPress={() => Captura.abrirPermiso()} accessibilityRole="button">
                            <Text style={{ color: tema.sobreAcento, fontSize: 16, fontWeight: '700' }}>Dar permiso</Text>
                        </Pressable>
                        <Text style={texto}>
                            Si Android dice «Ajuste restringido», abre la información de la app, toca ⋮ arriba a la derecha, elige «Permitir ajustes restringidos» y vuelve a intentarlo.
                        </Text>
                        <Pressable style={styles.enlace} onPress={() => Linking.openSettings()} accessibilityRole="button">
                            <Text style={{ color: tema.texto, fontSize: 15, fontWeight: '700' }}>Abrir información de la app</Text>
                        </Pressable>
                    </>
                )}
            </View>

            <View style={tarjeta}>
                <Text style={titulo}>{estado.pendientes === 0 ? 'Todo enviado' : `${estado.pendientes} sin enviar`}</Text>
                <Text style={texto}>
                    {estado.pendientes > 0
                        ? 'Están guardados en el teléfono y saldrán solos cuando haya internet.'
                        : estado.ultimoEnvio > 0 ? `Último envío: ${new Date(estado.ultimoEnvio).toLocaleString('es-PA')}` : 'Todavía no has enviado nada.'}
                </Text>
                {estado.fallidos > 0 && (
                    <Text style={[styles.texto, { color: tema.aviso }]}>El servidor no aceptó {estado.fallidos}. Revisa en la web si falta alguno.</Text>
                )}
            </View>

            <View style={tarjeta}>
                <Text style={titulo}>Anota sin abrir la app</Text>
                <Text style={texto}>
                    {'• Widget: mantén pulsada la pantalla de inicio → Widgets → Alta rápida.\n• Ajustes rápidos: baja el panel, edítalo y arrastra «Anotar gasto».\n• Icono: mantenlo pulsado y elige gasto o ingreso.'}
                </Text>
            </View>

            <Pressable style={[styles.boton, { backgroundColor: tema.acento }]} onPress={() => router.replace('/quick-add')} accessibilityRole="button">
                <Text style={{ color: tema.sobreAcento, fontSize: 16, fontWeight: '700' }}>Anotar un movimiento</Text>
            </Pressable>
            <Pressable style={styles.enlace} onPress={salir} accessibilityRole="button">
                <Text style={{ color: tema.suave, fontSize: 14, fontWeight: '600' }}>Desconectar este teléfono</Text>
            </Pressable>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    contenido: { padding: 20, paddingTop: 56, gap: 16 },
    tarjeta: { borderWidth: 1, borderRadius: 20, padding: 18, gap: 10 },
    titulo: { fontSize: 18, fontWeight: '700' },
    texto: { fontSize: 15, lineHeight: 22 },
    boton: { borderRadius: 16, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
    enlace: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
