import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, StyleSheet, Text, TextInput } from 'react-native';
import { router } from 'expo-router';
import { ApiError, conectar } from '@/lib/api';
import { useTema } from '@/lib/tema';

export default function LoginScreen() {
    const tema = useTema();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [cargando, setCargando] = useState(false);
    const campo = [styles.campo, { backgroundColor: tema.tarjeta, borderColor: tema.borde, color: tema.texto }];

    async function entrar() {
        if (!email.trim() || !password) {
            setError('Escribe tu correo y tu contraseña.');
            return;
        }
        setCargando(true);
        setError('');
        try {
            await conectar(email.trim(), password);
            router.replace('/conexion');
        } catch (e) {
            setError(e instanceof ApiError ? e.message : 'No hay conexión. Inténtalo de nuevo.');
            setCargando(false);
        }
    }

    return (
        <KeyboardAvoidingView style={[styles.pantalla, { backgroundColor: tema.fondo }]} behavior="padding">
            <Text style={[styles.titulo, { color: tema.texto }]}>Finanzas Maestras</Text>
            <Text style={[styles.subtitulo, { color: tema.suave }]}>Entra una sola vez. Después anotas sin abrir sesión, incluso sin internet.</Text>
            <TextInput style={campo} placeholder="Correo" placeholderTextColor={tema.suave} autoCapitalize="none" autoCorrect={false}
                autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} accessibilityLabel="Correo" />
            <TextInput style={campo} placeholder="Contraseña" placeholderTextColor={tema.suave} secureTextEntry autoComplete="current-password"
                value={password} onChangeText={setPassword} onSubmitEditing={entrar} accessibilityLabel="Contraseña" />
            {error !== '' && <Text accessibilityRole="alert" style={{ color: tema.aviso, fontSize: 14 }}>{error}</Text>}
            <Pressable style={[styles.boton, { backgroundColor: tema.acento }]} onPress={entrar} disabled={cargando} accessibilityRole="button">
                {cargando ? <ActivityIndicator color={tema.sobreAcento} /> : <Text style={[styles.botonTexto, { color: tema.sobreAcento }]}>Entrar</Text>}
            </Pressable>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    pantalla: { flex: 1, justifyContent: 'center', padding: 24, gap: 12 },
    titulo: { fontSize: 28, fontWeight: '700' },
    subtitulo: { fontSize: 15, lineHeight: 22, marginBottom: 12 },
    campo: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, minHeight: 52, fontSize: 16 },
    boton: { borderRadius: 16, minHeight: 52, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
    botonTexto: { fontSize: 16, fontWeight: '700' },
});
