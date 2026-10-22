import { useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link } from 'expo-router';

import { colors, fontFamily, spacing, typography } from '@/theme';

import { esquemaCredencialesInicioSesion } from '../domain/credencialesInicioSesion';
import { useIniciarSesion } from '../hooks/useIniciarSesion';

type ErroresFormulario = {
  correo?: string;
  contrasena?: string;
};

/** Presenta el formulario de acceso y sus opciones de autenticación. */
export function FormularioInicioSesion() {
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [errores, setErrores] = useState<ErroresFormulario>({});
  const referenciaContrasena = useRef<ComponentRef<typeof TextInput>>(null);
  const inicioSesion = useIniciarSesion();

  function manejarInicioSesion() {
    Keyboard.dismiss();
    inicioSesion.reiniciar();

    const resultado = esquemaCredencialesInicioSesion.safeParse({ correo, contrasena });
    if (!resultado.success) {
      const nuevosErrores: ErroresFormulario = {};

      for (const problema of resultado.error.issues) {
        if (problema.path[0] === 'correo') nuevosErrores.correo ??= problema.message;
        if (problema.path[0] === 'contrasena') nuevosErrores.contrasena ??= problema.message;
      }

      setErrores(nuevosErrores);
      return;
    }

    setErrores({});
    inicioSesion.iniciarConCorreo(resultado.data);
  }

  function manejarGoogle() {
    Keyboard.dismiss();
    setErrores({});
    inicioSesion.reiniciar();
    inicioSesion.iniciarConGoogle();
  }

  function actualizarCorreo(valor: string) {
    setCorreo(valor);
    setErrores((actuales) => ({ ...actuales, correo: undefined }));
    inicioSesion.reiniciar();
  }

  function actualizarContrasena(valor: string) {
    setContrasena(valor);
    setErrores((actuales) => ({ ...actuales, contrasena: undefined }));
    inicioSesion.reiniciar();
  }

  return (
    <View style={estilos.contenedor}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: inicioSesion.estaEnProceso }}
        disabled={inicioSesion.estaEnProceso}
        onPress={manejarGoogle}
        style={estilos.botonGoogle}
      >
        <Image
          accessible={false}
          source={require('../../../../assets/icons/google.png')}
          style={estilos.iconoGoogle}
        />
        <Text style={estilos.textoGoogle}>CONTINUAR CON GOOGLE</Text>
      </Pressable>

      <View style={estilos.separador}>
        <View style={estilos.lineaSeparadora} />
        <Text style={estilos.textoSeparador}>O INGRESAR CON CORREO</Text>
        <View style={estilos.lineaSeparadora} />
      </View>

      <View>
        <Text style={estilos.etiqueta}>Correo electrónico</Text>
        <View style={estilos.campo}>
          <Image
            accessible={false}
            source={require('../../../../assets/icons/correo.png')}
            style={estilos.iconoCorreo}
          />
          <TextInput
            accessibilityLabel="Correo electrónico"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            editable={!inicioSesion.estaEnProceso}
            keyboardType="email-address"
            onChangeText={actualizarCorreo}
            onSubmitEditing={() => referenciaContrasena.current?.focus()}
            placeholder="ejemplo@correo.com"
            placeholderTextColor={colors.textMuted}
            returnKeyType="next"
            style={estilos.entradaCorreo}
            textContentType="emailAddress"
            value={correo}
          />
        </View>
        {errores.correo ? <Text style={estilos.errorCampo}>{errores.correo}</Text> : null}
      </View>

      <View style={estilos.campoContrasena}>
        <Text style={estilos.etiqueta}>Contraseña</Text>
        <View style={estilos.campo}>
          <TextInput
            ref={referenciaContrasena}
            accessibilityLabel="Contraseña"
            autoCapitalize="none"
            autoComplete="current-password"
            autoCorrect={false}
            editable={!inicioSesion.estaEnProceso}
            onChangeText={actualizarContrasena}
            onSubmitEditing={manejarInicioSesion}
            placeholder="••••••••••••"
            placeholderTextColor={colors.textMuted}
            returnKeyType="done"
            secureTextEntry={!mostrarContrasena}
            style={estilos.entradaContrasena}
            textContentType="password"
            value={contrasena}
          />
          <Pressable
            accessibilityLabel={mostrarContrasena ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            accessibilityRole="button"
            accessibilityState={{ selected: mostrarContrasena }}
            onPress={() => setMostrarContrasena((visible) => !visible)}
            style={estilos.botonVisibilidad}
          >
            <Image
              accessible={false}
              source={require('../../../../assets/icons/mostrar-contrasena.png')}
              style={estilos.iconoVisibilidad}
            />
            {mostrarContrasena ? <View pointerEvents="none" style={estilos.tachaIcono} /> : null}
          </Pressable>
        </View>
        {errores.contrasena ? <Text style={estilos.errorCampo}>{errores.contrasena}</Text> : null}
        <Link href="/recuperar-contrasena" asChild>
          <Pressable accessibilityRole="link" style={estilos.enlaceRecuperacion}>
            <Text style={estilos.textoEnlaceRecuperacion}>¿Olvidaste tu contraseña?</Text>
          </Pressable>
        </Link>
      </View>

      {inicioSesion.error ? (
        <Text accessibilityLiveRegion="polite" style={estilos.errorAutenticacion}>
          No pudimos iniciar sesión. Revisá tus datos e intentá de nuevo.
        </Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: inicioSesion.estaEnProceso }}
        disabled={inicioSesion.estaEnProceso}
        onPress={manejarInicioSesion}
        style={[estilos.botonIngresar, inicioSesion.estaEnProceso && estilos.botonDeshabilitado]}
      >
        {inicioSesion.estaEnProceso ? (
          <ActivityIndicator color={colors.onPrimary} />
        ) : (
          <Text style={estilos.textoIngresar}>INICIAR SESIÓN</Text>
        )}
      </Pressable>

      <View style={estilos.pie}>
        <Text style={estilos.textoPie}>¿No tienes cuenta?</Text>
        <Link href="/registro" asChild>
          <Pressable accessibilityRole="link">
            <Text style={estilos.textoRegistro}>Regístrate</Text>
          </Pressable>
        </Link>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  botonDeshabilitado: { opacity: 0.65 },
  botonGoogle: {
    alignItems: 'center',
    backgroundColor: colors.surfaceOverlay,
    borderRadius: 12,
    flexDirection: 'row',
    height: 48,
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  botonIngresar: {
    alignItems: 'center',
    backgroundColor: colors.action,
    borderRadius: 12,
    elevation: 8,
    height: 52,
    justifyContent: 'center',
    marginTop: spacing.lg,
    shadowColor: '#9D4EDD',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
  },
  botonVisibilidad: {
    alignItems: 'center',
    height: 48,
    justifyContent: 'center',
    position: 'absolute',
    right: 16,
    top: 0,
    width: 24,
  },
  campo: {
    alignItems: 'center',
    backgroundColor: colors.surfaceOverlay,
    borderRadius: 8,
    flexDirection: 'row',
    height: 48,
    position: 'relative',
  },
  campoContrasena: { marginTop: spacing.md },
  contenedor: { width: '100%' },
  enlaceRecuperacion: { alignSelf: 'flex-end', marginTop: spacing.sm },
  entradaContrasena: {
    ...typography.body,
    color: colors.text,
    flex: 1,
    height: '100%',
    paddingHorizontal: spacing.md,
    paddingRight: 52,
  },
  entradaCorreo: {
    ...typography.body,
    color: colors.text,
    flex: 1,
    height: '100%',
    paddingLeft: 48,
    paddingRight: spacing.md,
  },
  errorAutenticacion: {
    ...typography.label,
    color: colors.danger,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  errorCampo: {
    ...typography.label,
    color: colors.danger,
    marginTop: spacing.xs,
  },
  etiqueta: {
    ...typography.label,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  iconoCorreo: {
    height: 13,
    left: spacing.md,
    position: 'absolute',
    tintColor: colors.textMuted,
    width: 17,
  },
  iconoGoogle: { height: 20, marginRight: 12, width: 20 },
  iconoVisibilidad: {
    height: 13,
    tintColor: colors.textMuted,
    width: 18,
  },
  lineaSeparadora: { backgroundColor: colors.divider, flex: 1, height: 1 },
  pie: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
    justifyContent: 'center',
    marginTop: spacing.xl,
    paddingBottom: spacing.md,
  },
  separador: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
    marginTop: spacing.lg,
  },
  tachaIcono: {
    backgroundColor: colors.textMuted,
    height: 1,
    position: 'absolute',
    transform: [{ rotate: '-35deg' }],
    width: 20,
  },
  textoEnlaceRecuperacion: {
    ...typography.label,
    color: colors.onPrimary,
    textDecorationLine: 'underline',
  },
  textoGoogle: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 14,
    letterSpacing: 0.35,
    lineHeight: 20,
  },
  textoIngresar: {
    color: colors.onPrimary,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 18,
    letterSpacing: 1,
    lineHeight: 26,
  },
  textoPie: { ...typography.body, color: colors.textMuted },
  textoRegistro: {
    ...typography.body,
    color: colors.onPrimary,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    textDecorationLine: 'underline',
  },
  textoSeparador: {
    ...typography.label,
    color: colors.textMuted,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
});
