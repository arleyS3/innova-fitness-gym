import { useState } from 'react';
import * as Linking from 'expo-linking';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Boton } from '@/components/atoms/Boton';
import { CampoConEtiqueta } from '@/components/molecules/CampoConEtiqueta';
import { obtenerClienteSupabase } from '@/services/supabaseClient';
import { colors, radii, spacing, typography } from '@/theme';

import { VitrinaAccesoWeb } from '../components/VitrinaAccesoWeb';
import { SupabaseAutenticacionRepository } from '../data/SupabaseAutenticacionRepository';
import { mensajeErrorRecuperacion } from '../domain/mensajeErrorRecuperacion';
import { esquemaSolicitudRecuperacion } from '../domain/recuperacionContrasena';

/**
 * Recuperación de contraseña para el navegador.
 *
 * Sigue la vitrina editorial (`design/login-web/05-recuperar.html`) con los textos y las reglas del
 * móvil: una sola decisión por pantalla y una respuesta que no confirma si la cuenta existe.
 *
 * La pantalla móvil no se modifica; esta versión se resuelve únicamente en web.
 *
 * @returns La pantalla de solicitud del enlace de recuperación.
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
    <VitrinaAccesoWeb
      acento="entrar"
      antetitulo="Recuperar acceso"
      cola="sin drama."
      entradilla="Ingresá el correo de tu cuenta y te mandamos un enlace seguro para crear una contraseña nueva."
      titulo="Volvé a"
    >
      <Link asChild href="/iniciar-sesion">
        <Pressable accessibilityRole="link" style={estilos.volver}>
          <Text style={estilos.textoVolver}>← Volver al acceso</Text>
        </Pressable>
      </Link>

      {solicitudEnviada ? (
        <View>
          <Text accessibilityRole="header" style={estilos.tituloTarjeta}>
            Revisá tu correo
          </Text>
          <Text accessibilityLiveRegion="polite" style={estilos.subtituloTarjeta}>
            Si hay una cuenta asociada a este correo, recibirás un enlace para restablecer tu
            contraseña.
          </Text>
          <Text style={estilos.nota}>El enlace será válido durante 10 minutos.</Text>

          <Boton
            alPresionar={usarOtroCorreo}
            estilo={estilos.cta}
            titulo="USAR OTRO CORREO"
            variante="secundario"
          />

          {reenviado ? (
            <Text accessibilityLiveRegion="polite" style={estilos.aviso}>
              Pediste un enlace nuevo: revisá la última vez que llegó.
            </Text>
          ) : null}
        </View>
      ) : (
        <View>
          <Text accessibilityRole="header" style={estilos.tituloTarjeta}>
            Recuperá tu acceso
          </Text>
          <Text style={estilos.subtituloTarjeta}>
            Ingresá el correo asociado a tu cuenta. Te enviamos un enlace seguro para crear una
            contraseña nueva.
          </Text>

          <CampoConEtiqueta etiqueta="Correo electrónico">
            <TextInput
              accessibilityLabel="Correo electrónico"
              autoCapitalize="none"
              autoComplete="email"
              editable={!cargando}
              inputMode="email"
              onChangeText={(valor) => {
                setCorreo(valor);
                setError('');
              }}
              onSubmitEditing={() => void enviarEnlace()}
              placeholder="ejemplo@correo.com"
              placeholderTextColor={colors.textMuted}
              style={estilos.entrada}
              value={correo}
            />
          </CampoConEtiqueta>

          {error ? (
            <Text accessibilityLiveRegion="polite" style={estilos.error}>
              {error}
            </Text>
          ) : null}

          <Boton
            alPresionar={() => void enviarEnlace()}
            cargando={cargando}
            estilo={estilos.cta}
            titulo="ENVIAR ENLACE"
          />

          <Text style={estilos.nota}>El enlace será válido durante 10 minutos.</Text>
        </View>
      )}
    </VitrinaAccesoWeb>
  );
}

const estilos = StyleSheet.create({
  volver: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    marginBottom: spacing.sm,
    minHeight: 44,
  },
  textoVolver: {
    ...typography.label,
    color: colors.textMuted,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  tituloTarjeta: {
    ...typography.subtitle,
    color: colors.text,
  },
  subtituloTarjeta: {
    ...typography.body,
    color: colors.textMuted,
    marginBottom: spacing.md,
    marginTop: spacing.xs,
  },
  entrada: {
    ...typography.body,
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    height: 48,
    paddingHorizontal: spacing.md,
  },
  error: {
    ...typography.label,
    color: colors.danger,
    marginTop: spacing.sm,
  },
  aviso: {
    ...typography.label,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  cta: {
    marginTop: spacing.md,
  },
  nota: {
    ...typography.label,
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.textMuted,
    marginTop: spacing.md,
    padding: spacing.smPlus,
  },
});
