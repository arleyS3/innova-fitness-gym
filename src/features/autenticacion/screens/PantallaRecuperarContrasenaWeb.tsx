import { useState } from 'react';
import * as Linking from 'expo-linking';
import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Boton } from '@/components/atoms/Boton';
import { CampoConEtiqueta } from '@/components/molecules/CampoConEtiqueta';
import { obtenerClienteSupabase } from '@/services/supabaseClient';
import { colors, radii, spacing, typography } from '@/theme';

import { SupabaseAutenticacionRepository } from '../data/SupabaseAutenticacionRepository';
import { mensajeErrorRecuperacion } from '../domain/mensajeErrorRecuperacion';
import { esquemaSolicitudRecuperacion } from '../domain/recuperacionContrasena';

/**
 * Recuperación de contraseña para el navegador: una sola columna, un campo y una acción.
 * La pantalla móvil conserva su composición propia; acá solo cambia la presentación web.
 */
export function PantallaRecuperarContrasenaWeb() {
  const [correo, setCorreo] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [solicitudEnviada, setSolicitudEnviada] = useState(false);
  const [reenviado, setReenviado] = useState(false);

  async function enviarEnlace() {
    setError('');
    setReenviado(false);

    const resultado = esquemaSolicitudRecuperacion.safeParse({ correo });
    if (!resultado.success) {
      setError(resultado.error.issues[0]?.message ?? 'Ingresá un correo electrónico válido.');
      return;
    }

    setCargando(true);
    try {
      await new SupabaseAutenticacionRepository(
        obtenerClienteSupabase(),
      ).solicitarRecuperacionContrasena(
        resultado.data.correo,
        Linking.createURL('auth/password-recovery'),
      );
      setSolicitudEnviada(true);
      if (resultado.data.correo === correo.trim().toLowerCase() && solicitudEnviada) {
        setReenviado(true);
      }
    } catch {
      setError(mensajeErrorRecuperacion());
    } finally {
      setCargando(false);
    }
  }

  function usarOtroCorreo() {
    setCorreo('');
    setError('');
    setReenviado(false);
    setSolicitudEnviada(false);
  }

  return (
    <ScrollView
      contentContainerStyle={estilos.pagina}
      style={estilos.fondo}
      keyboardShouldPersistTaps="handled"
    >
      <View style={estilos.columna}>
        <View style={estilos.marca} accessible accessibilityLabel="Innova Fitness">
          <View style={estilos.puntoMarca} />
          <Text style={estilos.palabraMarca}>INNOVA</Text>
        </View>

        {solicitudEnviada ? (
          <View>
            <Text accessibilityRole="header" style={estilos.titulo}>
              Revisá tu correo
            </Text>
            <Text style={estilos.entradilla}>
              Enviamos un enlace a <Text style={estilos.correoEnviado}>{correo}</Text> para crear
              una nueva contraseña.
            </Text>
            {error ? (
              <Text accessibilityLiveRegion="polite" style={estilos.error}>
                {error}
              </Text>
            ) : null}
            <View style={estilos.acciones}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ busy: cargando }}
                disabled={cargando}
                onPress={() => void enviarEnlace()}
                style={({ pressed }) => [estilos.accionTexto, pressed && estilos.accionPresionada]}
              >
                <Text style={estilos.textoAccion}>¿No te llegó? Reenviar enlace</Text>
              </Pressable>
              {reenviado ? (
                <Text accessibilityLiveRegion="polite" style={estilos.estado}>
                  Te enviamos un nuevo enlace.
                </Text>
              ) : null}
              <Pressable
                accessibilityRole="button"
                onPress={usarOtroCorreo}
                style={({ pressed }) => [estilos.accionTexto, pressed && estilos.accionPresionada]}
              >
                <Text style={estilos.textoAccion}>Usar otro correo</Text>
              </Pressable>
              <EnlaceVolver />
            </View>
          </View>
        ) : (
          <View>
            <Text accessibilityRole="header" style={estilos.titulo}>
              ¿Olvidaste tu contraseña?
            </Text>
            <Text style={estilos.entradilla}>
              Si hay una cuenta con ese correo, te enviamos un enlace para crear una nueva.
            </Text>
            <CampoConEtiqueta etiqueta="Correo" error={error} estilo={estilos.campo}>
              <TextInput
                accessibilityLabel="Correo"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                editable={!cargando}
                keyboardType="email-address"
                onChangeText={(valor) => {
                  setCorreo(valor);
                  setError('');
                }}
                onSubmitEditing={() => void enviarEnlace()}
                placeholder="nombre@correo.com"
                placeholderTextColor={colors.textMuted}
                returnKeyType="send"
                style={[estilos.entrada, error ? estilos.entradaError : null]}
                textContentType="emailAddress"
                value={correo}
              />
            </CampoConEtiqueta>
            <Boton
              titulo="ENVIAR ENLACE"
              etiquetaAccesible="Enviar enlace"
              alPresionar={() => void enviarEnlace()}
              cargando={cargando}
              estilo={estilos.boton}
            />
            <View style={estilos.acciones}>
              <EnlaceVolver />
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

function EnlaceVolver() {
  return (
    <Link href="/iniciar-sesion" asChild>
      <Pressable
        accessibilityRole="link"
        style={({ pressed }) => [estilos.accionTexto, pressed && estilos.accionPresionada]}
      >
        <Text style={estilos.textoAccion}>← Volver al acceso</Text>
      </Pressable>
    </Link>
  );
}

const estilos = StyleSheet.create({
  fondo: { backgroundColor: colors.background, flex: 1 },
  pagina: {
    alignItems: 'center',
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xxl,
  },
  columna: { maxWidth: 400, width: '100%' },
  marca: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: 64,
  },
  puntoMarca: {
    backgroundColor: colors.action,
    borderRadius: 2,
    height: 8,
    width: 8,
  },
  palabraMarca: {
    ...typography.label,
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 3,
  },
  titulo: {
    ...typography.title,
    color: colors.text,
    fontSize: 32,
    lineHeight: 38,
    marginBottom: spacing.smPlus,
  },
  entradilla: {
    ...typography.body,
    color: colors.textMuted,
    marginBottom: 36,
  },
  correoEnviado: { color: colors.textSecondary, fontWeight: '600' },
  campo: { marginBottom: spacing.xs },
  entrada: {
    backgroundColor: 'transparent',
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    height: 52,
    paddingHorizontal: spacing.md,
    ...typography.body,
  },
  entradaError: { borderColor: colors.danger },
  error: {
    ...typography.label,
    color: colors.danger,
    marginTop: spacing.sm,
  },
  boton: { marginTop: spacing.md },
  acciones: { alignItems: 'flex-start', gap: spacing.sm, marginTop: 28 },
  accionTexto: {
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 2,
  },
  accionPresionada: { opacity: 0.7 },
  textoAccion: { ...typography.label, color: colors.supportBlue },
  estado: { ...typography.label, color: colors.successBright },
});
