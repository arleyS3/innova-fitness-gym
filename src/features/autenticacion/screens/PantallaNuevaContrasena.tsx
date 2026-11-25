import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';

import { obtenerClienteSupabase } from '@/services/supabaseClient';
import { colors, fontFamily, radii, spacing, typography } from '@/theme';

import { SupabaseAutenticacionRepository } from '../data/SupabaseAutenticacionRepository';
import { esquemaNuevaContrasena } from '../domain/recuperacionContrasena';
import { claveConsultaUsuarioActual } from '../hooks/useUsuarioActual';

type FaseRecuperacion = 'verificando' | 'lista' | 'fallo';

function primerParametro(valor: string | string[] | undefined): string | undefined {
  return Array.isArray(valor) ? valor[0] : valor;
}

/** Verifica el enlace de recuperación y permite establecer una contraseña nueva. */
export function PantallaNuevaContrasena() {
  const parametros = useLocalSearchParams<{
    code?: string | string[];
    flow_id?: string | string[];
    error?: string | string[];
    error_code?: string | string[];
  }>();
  const codigo = primerParametro(parametros.code);
  const flowId = primerParametro(parametros.flow_id);
  const errorDeSupabase =
    primerParametro(parametros.error) || primerParametro(parametros.error_code);
  const codigoIniciado = useRef<string | null>(null);
  const [fase, setFase] = useState<FaseRecuperacion>(() =>
    errorDeSupabase || !codigo ? 'fallo' : 'verificando',
  );
  const [contrasena, setContrasena] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const cache = useQueryClient();
  const router = useRouter();

  useEffect(() => {
    if (errorDeSupabase || !codigo) return;
    if (codigoIniciado.current === codigo) return;
    codigoIniciado.current = codigo;

    void new SupabaseAutenticacionRepository(obtenerClienteSupabase())
      .confirmarRecuperacionConCodigo(codigo, flowId)
      .then(() => setFase('lista'))
      .catch(() => setFase('fallo'));
  }, [codigo, errorDeSupabase, flowId]);

  async function guardarContrasena() {
    setError('');
    const resultado = esquemaNuevaContrasena.safeParse({
      contrasena,
      confirmarContrasena: confirmacion,
    });
    if (!resultado.success) {
      setError(resultado.error.issues[0]?.message ?? 'Revisá la contraseña e intentá de nuevo.');
      return;
    }

    setCargando(true);
    try {
      const usuario = await new SupabaseAutenticacionRepository(
        obtenerClienteSupabase(),
      ).actualizarContrasena(resultado.data.contrasena);
      cache.setQueryData(claveConsultaUsuarioActual, usuario);
      router.replace('/(socio)/(tabs)');
    } catch {
      setError('No pudimos actualizar la contraseña. Solicitá un enlace nuevo e intentá de nuevo.');
    } finally {
      setCargando(false);
    }
  }

  return (
    <SafeAreaView style={estilos.fondo}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={estilos.contenedor}
      >
        {fase === 'verificando' ? (
          <View style={estilos.estado}>
            <ActivityIndicator color={colors.selection} size="large" />
            <Text accessibilityLiveRegion="polite" style={estilos.mensaje}>
              Verificando el enlace de recuperación…
            </Text>
          </View>
        ) : fase === 'fallo' ? (
          <View style={estilos.estado}>
            <Text style={estilos.titulo}>El enlace venció o no es válido</Text>
            <Text style={estilos.mensaje}>Solicitá un enlace nuevo para recuperar tu cuenta.</Text>
            <Link href="/recuperar-contrasena" asChild>
              <Pressable accessibilityRole="link" style={estilos.botonSecundario}>
                <Text style={estilos.textoSecundario}>SOLICITAR OTRO ENLACE</Text>
              </Pressable>
            </Link>
          </View>
        ) : (
          <View style={estilos.formulario}>
            <Text style={estilos.titulo}>CREÁ UNA NUEVA CONTRASEÑA</Text>
            <Text style={estilos.mensaje}>
              Elegí una contraseña de al menos 8 caracteres para volver a ingresar a tu cuenta.
            </Text>

            <View style={estilos.grupoCampo}>
              <Text style={estilos.etiqueta}>Nueva contraseña</Text>
              <TextInput
                accessibilityLabel="Nueva contraseña"
                autoCapitalize="none"
                autoComplete="new-password"
                editable={!cargando}
                onChangeText={(valor) => {
                  setContrasena(valor);
                  setError('');
                }}
                placeholder="Mínimo 8 caracteres"
                placeholderTextColor={colors.textMuted}
                secureTextEntry
                style={estilos.entrada}
                textContentType="newPassword"
                value={contrasena}
              />
            </View>
            <View style={estilos.grupoCampo}>
              <Text style={estilos.etiqueta}>Confirmar contraseña</Text>
              <TextInput
                accessibilityLabel="Confirmar contraseña"
                autoCapitalize="none"
                autoComplete="new-password"
                editable={!cargando}
                onChangeText={(valor) => {
                  setConfirmacion(valor);
                  setError('');
                }}
                placeholder="Repetí tu contraseña"
                placeholderTextColor={colors.textMuted}
                returnKeyType="done"
                secureTextEntry
                style={estilos.entrada}
                textContentType="newPassword"
                value={confirmacion}
                onSubmitEditing={() => void guardarContrasena()}
              />
            </View>

            {error ? (
              <Text accessibilityLiveRegion="polite" style={estilos.error}>
                {error}
              </Text>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: cargando, disabled: cargando }}
              disabled={cargando}
              onPress={() => void guardarContrasena()}
              style={[estilos.botonPrimario, cargando && estilos.botonDeshabilitado]}
            >
              {cargando ? (
                <ActivityIndicator color={colors.text} />
              ) : (
                <Text style={estilos.textoPrimario}>GUARDAR CONTRASEÑA</Text>
              )}
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  fondo: { backgroundColor: colors.background, flex: 1 },
  contenedor: { flex: 1, justifyContent: 'center', padding: spacing.lg },
  estado: { alignItems: 'center', gap: spacing.md },
  formulario: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.selectionSoft,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: 18,
    padding: 20,
  },
  titulo: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 24,
    lineHeight: 30,
    textAlign: 'center',
  },
  mensaje: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  grupoCampo: { gap: spacing.sm },
  etiqueta: {
    color: colors.text,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 14,
  },
  entrada: {
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    color: colors.text,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 14,
    height: 50,
    paddingHorizontal: 14,
  },
  error: { ...typography.label, color: colors.danger },
  botonPrimario: {
    alignItems: 'center',
    backgroundColor: colors.action,
    borderRadius: radii.md,
    height: 52,
    justifyContent: 'center',
  },
  botonDeshabilitado: { opacity: 0.65 },
  textoPrimario: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 16,
    letterSpacing: 0.5,
  },
  botonSecundario: {
    alignItems: 'center',
    backgroundColor: colors.action,
    borderRadius: radii.md,
    justifyContent: 'center',
    marginTop: spacing.sm,
    minHeight: 48,
    paddingHorizontal: 20,
  },
  textoSecundario: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 14,
  },
});
