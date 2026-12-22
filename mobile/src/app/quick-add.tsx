import { useEffect, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, ToastAndroid, View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import Opciones from '@/components/Opciones';
import { actualizarContexto, anotar, ApiError, contextoGuardado, type AltaRapida } from '@/lib/api';
import { useTema } from '@/lib/tema';
import Captura from '../../modules/captura/src';

type Tipo = AltaRapida['tipo'];
const MAXIMO_DIGITOS = 10;

const formatear = (centavos: number) =>
    `$${Math.floor(centavos / 100).toString().replace(/\B(?=(\d{3})+$)/g, ',')}.${(centavos % 100).toString().padStart(2, '0')}`;

export default function QuickAddScreen() {
    const params = useLocalSearchParams<{ tipo?: string }>();
    const tipo: Tipo = params.tipo === 'ingreso' ? 'ingreso' : 'gasto';
    // La pantalla también se abre desde el widget, sin pasar por el inicio.
    if (!Captura.estado().conectado) return <Redirect href="/login" />;
    // La key la reinicia si ya estaba abierta y se toca el otro botón del widget.
    return <Formulario key={tipo} tipoInicial={tipo} />;
}

function Formulario({ tipoInicial }: { tipoInicial: Tipo }) {
    const tema = useTema();
    const [tipo, setTipo] = useState<Tipo>(tipoInicial);
    const [centavos, setCentavos] = useState(0);
    const [nombre, setNombre] = useState('');
    const [contexto, setContexto] = useState(contextoGuardado);
    const [cuentaElegida, setCuentaElegida] = useState<number | undefined>();
    const [categoryId, setCategoryId] = useState<number | undefined>();
    const [error, setError] = useState('');

    useEffect(() => {
        actualizarContexto().then(setContexto).catch((e: unknown) => {
            // Sin internet se sigue con lo guardado; solo una llave revocada obliga a entrar.
            if (e instanceof ApiError && e.status === 401) router.replace('/login');
        });
    }, []);

    const cuentas = contexto?.accounts ?? [];
    const accountId = cuentaElegida ?? (cuentas.find((c) => c.isDefault) ?? cuentas[0])?.id;

    function guardar() {
        if (centavos === 0) {
            setError('Escribe el monto.');
            return;
        }
        try {
            anotar({ tipo, centavos, nombre, accountId, categoryId });
        } catch {
            setError('No se pudo guardar en el teléfono. Revisa la conexión en la pantalla de abajo.');
            return;
        }
        ToastAndroid.show(`${tipo === 'gasto' ? 'Gasto' : 'Ingreso'} de ${formatear(centavos)} anotado`, ToastAndroid.SHORT);
        setCentavos(0);
        setNombre('');
        // Devuelve a lo que se estaba haciendo: la app ya cumplió.
        BackHandler.exitApp();
    }

    const campo = { backgroundColor: tema.tarjeta, borderColor: tema.borde, color: tema.texto };

    return (
        <KeyboardAvoidingView style={{ flex: 1, backgroundColor: tema.fondo }} behavior="padding">
            <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
                <View style={[styles.selector, { backgroundColor: tema.tarjeta, borderColor: tema.borde }]}>
                    {(['gasto', 'ingreso'] as const).map((t) => (
                        <Pressable key={t} onPress={() => setTipo(t)} accessibilityRole="radio" accessibilityState={{ checked: tipo === t }}
                            style={[styles.tipo, tipo === t && { backgroundColor: tema.acento }]}>
                            <Text style={{ fontSize: 16, fontWeight: '700', color: tipo === t ? tema.sobreAcento : tema.suave }}>
                                {t === 'gasto' ? 'Gasto' : 'Ingreso'}
                            </Text>
                        </Pressable>
                    ))}
                </View>

                <TextInput
                    style={[styles.monto, campo, tipo === 'ingreso' && { color: tema.ingreso }]}
                    value={formatear(centavos)}
                    onChangeText={(t) => {
                        setCentavos(Number(t.replace(/\D/g, '').slice(0, MAXIMO_DIGITOS)));
                        setError('');
                    }}
                    selection={{ start: formatear(centavos).length, end: formatear(centavos).length }}
                    keyboardType="number-pad" autoFocus accessibilityLabel="Monto"
                />
                <TextInput style={[styles.nombre, campo]} value={nombre} onChangeText={setNombre} maxLength={200}
                    placeholder={tipo === 'gasto' ? '¿En qué? (opcional)' : '¿De dónde? (opcional)'} placeholderTextColor={tema.suave} accessibilityLabel="Nombre" />

                {cuentas.length > 0 && (
                    <Opciones titulo="Cuenta" elegida={accountId} onElegir={setCuentaElegida} opciones={cuentas.map((c) => ({ id: c.id, nombre: c.name }))} />
                )}
                {tipo === 'gasto' && contexto && contexto.categories.length > 0 && (
                    <Opciones titulo="Categoría" elegida={categoryId} onElegir={setCategoryId}
                        opciones={[{ id: undefined, nombre: 'Automática' }, ...contexto.categories.map((c) => ({ id: c.id, nombre: c.name }))]} />
                )}

                {error !== '' && <Text accessibilityRole="alert" style={{ color: tema.aviso, fontSize: 14 }}>{error}</Text>}
                <Pressable style={[styles.guardar, { backgroundColor: tema.acento }]} onPress={guardar} accessibilityRole="button">
                    <Text style={{ color: tema.sobreAcento, fontSize: 17, fontWeight: '700' }}>Guardar {tipo}</Text>
                </Pressable>
                <Pressable style={styles.enlace} onPress={() => router.push('/conexion')} accessibilityRole="button">
                    <Text style={{ color: tema.suave, fontSize: 14, fontWeight: '600' }}>Conexión y Banistmo</Text>
                </Pressable>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    contenido: { padding: 20, paddingTop: 56, gap: 16 },
    selector: { flexDirection: 'row', borderWidth: 1, borderRadius: 18, padding: 4 },
    tipo: { flex: 1, minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    monto: { borderWidth: 1, borderRadius: 20, paddingVertical: 20, fontSize: 40, fontWeight: '700', textAlign: 'center' },
    nombre: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, minHeight: 52, fontSize: 16 },
    guardar: { borderRadius: 16, minHeight: 56, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
    enlace: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
