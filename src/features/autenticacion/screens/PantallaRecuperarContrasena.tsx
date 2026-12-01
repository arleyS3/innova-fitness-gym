import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Linking from 'expo-linking';
import { Link, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { obtenerClienteSupabase } from '@/services/supabaseClient';
import { colors, fontFamily, radii, spacing, typography } from '@/theme';

import { SupabaseAutenticacionRepository } from '../data/SupabaseAutenticacionRepository';
import { mensajeErrorRecuperacion } from '../domain/mensajeErrorRecuperacion';
import { esquemaSolicitudRecuperacion } from '../domain/recuperacionContrasena';

const ICONOS = {
  volver: require('../../../../assets/icons/registro/back.png'),
  correo: require('../../../../assets/icons/registro/email.png'),
  enviar: require('../../../../assets/icons/registro/cta-arrow.png'),
  seguridad: require('../../../../assets/icons/registro/confirmation.png'),
};

/** Permite solicitar por correo un enlace seguro para recuperar la cuenta. */
export function PantallaRecuperarContrasena() {
  const [correo, setCorreo] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [solicitudEnviada, setSolicitudEnviada] = useState(false);
  const router = useRouter();

  async function enviarEnlace() {
    setError('');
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
    } catch {
      setError(mensajeErrorRecuperacion());
    } finally {
      setCargando(false);
    }
  }

  function actualizarCorreo(valor: string) {
    setCorreo(valor);
    setError('');
    setSolicitudEnviada(false);
  }

  return (
    <SafeAreaView style={estilos.fondo}>
      <Image
        accessible={false}
        source={require('../../../../assets/images/login-orb.png')}
        style={estilos.orbe}
      />
      <KeyboardAvoidingView
        style={estilos.contenedor}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={estilos.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver a iniciar sesión"
            onPress={() => router.replace('/iniciar-sesion')}
            style={estilos.accionHeader}
          >
            <Image accessible={false} source={ICONOS.volver} style={estilos.iconoVolver} />
          </Pressable>
          <Text style={estilos.tituloHeader}>Recuperar contraseña</Text>
          <View accessible={false} style={estilos.accionHeader} />
        </View>

        <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
          <Image
            accessibilityLabel="Innova Fitness Gym"
            source={require('../../../../assets/images/innova-logo-56586a.png')}
            style={estilos.logo}
            resizeMode="contain"
          />

          <View style={estilos.tarjetaIntroduccion}>
            <Text style={estilos.titulo}>RECUPERA TU ACCESO</Text>
            <Text style={estilos.descripcion}>
              Ingresa el correo asociado a tu cuenta. Te enviaremos un enlace seguro para crear una
              nueva contraseña.
            </Text>
          </View>

          <View style={estilos.tarjetaFormulario}>
            <View style={estilos.grupoCampo}>
              <Text style={estilos.etiqueta}>Correo electrónico</Text>
              <View
                dataSet={{ campoFoco: 'true' }}
                style={[estilos.campo, error && estilos.campoError]}
              >
                <Image accessible={false} source={ICONOS.correo} style={estilos.iconoCorreo} />
                <TextInput
                  accessibilityLabel="Correo electrónico"
                  autoCapitalize="none"
                  autoComplete="email"
                  autoCorrect={false}
                  editable={!cargando}
                  keyboardType="email-address"
                  onChangeText={actualizarCorreo}
                  onSubmitEditing={() => void enviarEnlace()}
                  placeholder="ejemplo@correo.com"
                  placeholderTextColor={colors.textSecondary}
                  returnKeyType="send"
                  style={estilos.entradaCorreo}
                  textContentType="emailAddress"
                  value={correo}
                />
              </View>
              {error ? (
                <Text accessibilityLiveRegion="polite" style={estilos.error}>
                  {error}
                </Text>
              ) : null}
            </View>

            {solicitudEnviada ? (
              <Text accessibilityLiveRegion="polite" style={estilos.confirmacion}>
                Si hay una cuenta asociada a este correo, recibirás un enlace para restablecer tu
                contraseña.
              </Text>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: cargando, disabled: cargando || solicitudEnviada }}
              disabled={cargando || solicitudEnviada}
              onPress={() => void enviarEnlace()}
              style={[
                estilos.botonEnviar,
                (cargando || solicitudEnviada) && estilos.botonDeshabilitado,
              ]}
            >
              {cargando ? (
                <ActivityIndicator color={colors.text} />
              ) : (
                <View style={estilos.contenidoBoton}>
                  <Text style={estilos.textoBoton}>ENVIAR ENLACE</Text>
                  <Image accessible={false} source={ICONOS.enviar} style={estilos.iconoEnviar} />
                </View>
              )}
            </Pressable>

            <View style={estilos.notaSeguridad}>
              <Image accessible={false} source={ICONOS.seguridad} style={estilos.iconoSeguridad} />
              <Text style={estilos.textoSeguridad}>El enlace será válido durante 10 minutos.</Text>
            </View>
          </View>

          <View style={estilos.tarjetaAyuda}>
            <Link href="/iniciar-sesion" asChild>
              <Pressable accessibilityRole="link" style={estilos.botonVolver}>
                <Image accessible={false} source={ICONOS.volver} style={estilos.iconoVolverLogin} />
                <Text style={estilos.textoVolver}>VOLVER A INICIAR SESIÓN</Text>
              </Pressable>
            </Link>
            <View style={estilos.notaAyuda}>
              <Text style={estilos.iconoAyuda}>?</Text>
              <Text style={estilos.textoAyuda}>
                ¿No tienes acceso al correo? Contacta a recepción para validar tu identidad.
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  fondo: { backgroundColor: colors.background, flex: 1 },
  orbe: {
    height: 300,
    opacity: 0.42,
    position: 'absolute',
    right: -88,
    top: -36,
    width: 300,
  },
  contenedor: { flex: 1 },
  header: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBarDeep,
    flexDirection: 'row',
    height: 64,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
  },
  accionHeader: { alignItems: 'center', height: 48, justifyContent: 'center', width: 48 },
  iconoVolver: { height: 20, tintColor: colors.text, width: 12 },
  tituloHeader: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 18,
    textAlign: 'center',
  },
  contenido: {
    alignItems: 'center',
    gap: spacing.lg,
    paddingBottom: 26,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
  },
  logo: { height: 74, marginBottom: spacing.xs, width: 196 },
  tarjetaIntroduccion: {
    alignSelf: 'stretch',
    backgroundColor: colors.surfaceBarDeep,
    borderColor: colors.selectionSoft,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.smPlus,
    padding: spacing.md,
    shadowColor: colors.shadow,
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
  },
  titulo: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 28,
    lineHeight: 34,
    textAlign: 'center',
    textShadowColor: colors.selectionGlow,
    textShadowRadius: 10,
  },
  descripcion: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  tarjetaFormulario: {
    alignSelf: 'stretch',
    backgroundColor: colors.surfaceBarDeep,
    borderColor: colors.selectionSoft,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: 18,
    padding: 18,
    shadowColor: colors.shadow,
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 28,
  },
  grupoCampo: { gap: spacing.sm },
  etiqueta: {
    color: colors.supportBlue,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 14,
    lineHeight: 18,
  },
  campo: {
    alignItems: 'center',
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.selectionGlow,
    borderRadius: radii.sm,
    borderWidth: 1,
    flexDirection: 'row',
    height: 50,
    paddingHorizontal: spacing.md,
  },
  campoError: { borderColor: colors.danger },
  iconoCorreo: { height: 18, tintColor: colors.textMuted, width: 18 },
  entradaCorreo: {
    color: colors.text,
    flex: 1,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 14,
    height: '100%',
    marginLeft: spacing.smPlus,
  },
  error: { ...typography.label, color: colors.danger },
  confirmacion: {
    ...typography.body,
    color: colors.successBright,
    textAlign: 'center',
  },
  botonEnviar: {
    alignItems: 'center',
    backgroundColor: colors.action,
    borderRadius: radii.md,
    height: 52,
    justifyContent: 'center',
    shadowColor: colors.actionGlow,
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
  },
  botonDeshabilitado: { opacity: 0.65 },
  contenidoBoton: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  textoBoton: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 18,
    letterSpacing: 1,
  },
  iconoEnviar: { height: 14, tintColor: colors.text, width: 14 },
  notaSeguridad: {
    alignItems: 'center',
    alignSelf: 'stretch',
    backgroundColor: colors.surfaceOverlaySoft,
    borderColor: colors.selectionSoft,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: 10,
  },
  iconoSeguridad: { height: 16, tintColor: colors.supportBlue, width: 16 },
  textoSeguridad: {
    color: colors.supportBlue,
    flex: 1,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  tarjetaAyuda: {
    alignSelf: 'stretch',
    backgroundColor: colors.surfaceBarDeep,
    borderColor: colors.selectionSoft,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: 14,
    padding: spacing.md,
  },
  botonVolver: {
    alignItems: 'center',
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.selectionSoft,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    height: 48,
    justifyContent: 'center',
  },
  iconoVolverLogin: {
    height: 15,
    tintColor: colors.supportBlue,
    transform: [{ rotate: '180deg' }],
    width: 15,
  },
  textoVolver: {
    color: colors.supportBlue,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 14,
    letterSpacing: 0.7,
  },
  notaAyuda: {
    alignItems: 'center',
    backgroundColor: colors.surfaceOverlaySoft,
    borderRadius: radii.md,
    flexDirection: 'row',
    gap: 9,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  iconoAyuda: {
    borderColor: colors.textSecondary,
    borderRadius: 9,
    borderWidth: 1,
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 12,
    height: 18,
    overflow: 'hidden',
    textAlign: 'center',
    width: 18,
  },
  textoAyuda: {
    color: colors.textSecondary,
    flex: 1,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12,
    lineHeight: 17,
  },
});
