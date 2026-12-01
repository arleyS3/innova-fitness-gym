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
  type ImageSourcePropType,
} from 'react-native';
import * as Linking from 'expo-linking';
import { Link, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { colors, fontFamily, radii, spacing, typography } from '@/theme';
import { obtenerClienteSupabase } from '@/services/supabaseClient';
import { CamposObjetivoPeso } from '../components/CamposObjetivoPeso';
import { SupabaseAutenticacionRepository } from '../data/SupabaseAutenticacionRepository';
import {
  esquemaDatosRegistro,
  interpretarPesoInicial,
  interpretarTalla,
  obtenerEstadosCamposRegistro,
  type ObjetivoPeso,
} from '../domain/credencialesRegistro';
import { mensajeErrorRegistro } from '../domain/mensajeErrorRegistro';
import { claveConsultaUsuarioActual } from '../hooks/useUsuarioActual';

const ICONOS = {
  volver: require('../../../../assets/icons/registro/back.png'),
  nombre: require('../../../../assets/icons/registro/name.png'),
  correo: require('../../../../assets/icons/registro/email.png'),
  contrasena: require('../../../../assets/icons/registro/password-visibility.png'),
  confirmacion: require('../../../../assets/icons/registro/confirmation.png'),
  crearCuenta: require('../../../../assets/icons/registro/cta-arrow.png'),
};

/** Formulario de creación de cuenta por correo. */
export function PantallaRegistro() {
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [nombreTocado, setNombreTocado] = useState(false);
  const [intentoEnvio, setIntentoEnvio] = useState(false);
  const [objetivo, setObjetivo] = useState<ObjetivoPeso>('bajar');
  const [peso, setPeso] = useState('');
  const [talla, setTalla] = useState('');
  const router = useRouter();
  const cache = useQueryClient();
  const estados = obtenerEstadosCamposRegistro({
    nombreCompleto: nombre,
    correo,
    contrasena,
    confirmarContrasena: confirmacion,
    nombreTocado,
    intentoEnvio,
  });
  async function registrar() {
    setIntentoEnvio(true);
    setError('');
    setAviso('');
    const resultado = esquemaDatosRegistro.safeParse({
      nombreCompleto: nombre,
      correo,
      contrasena,
      confirmarContrasena: confirmacion,
      objetivoPeso: objetivo,
      pesoKg: interpretarPesoInicial(peso),
      tallaCm: interpretarTalla(talla),
    });
    if (!resultado.success) {
      setError(resultado.error.issues[0]?.message ?? 'Revisá tus datos.');
      return;
    }
    setCargando(true);
    try {
      const registro = await new SupabaseAutenticacionRepository(
        obtenerClienteSupabase(),
      ).registrarConCorreo(
        resultado.data.nombreCompleto,
        resultado.data.correo,
        resultado.data.contrasena,
        Linking.createURL('auth/email-confirmation'),
        {
          objetivoPeso: resultado.data.objetivoPeso,
          pesoKg: resultado.data.pesoKg,
          tallaCm: resultado.data.tallaCm,
        },
      );
      if (registro.requiereConfirmacion)
        setAviso('Revisá tu correo para confirmar tu cuenta antes de iniciar sesión.');
      else {
        cache.setQueryData(claveConsultaUsuarioActual, registro.usuario);
        router.replace('/(socio)/(tabs)');
      }
    } catch (errorRegistro) {
      setError(mensajeErrorRegistro(errorRegistro));
    } finally {
      setCargando(false);
    }
  }
  function campo(
    label: string,
    hint: string | null,
    placeholder: string,
    value: string,
    change: (v: string) => void,
    icono: { source: ImageSourcePropType; width: number; height: number },
    secreto?: {
      visible: boolean;
      alternar: () => void;
      accessibilityLabel: string;
    },
    onBlur?: () => void,
    hintEsError = false,
  ) {
    return (
      <View style={s.grupo}>
        <View style={s.meta}>
          <Text style={s.etiqueta}>{label}</Text>
          {hint ? <Text style={[s.hint, hintEsError && s.hintError]}>{hint}</Text> : null}
        </View>
        <View dataSet={{ campoFoco: 'true' }} style={s.control}>
          <TextInput
            accessibilityLabel={label}
            autoCapitalize={secreto || label === 'Correo electrónico' ? 'none' : 'words'}
            autoCorrect={false}
            editable={!cargando}
            onBlur={onBlur}
            secureTextEntry={Boolean(secreto && !secreto.visible)}
            onChangeText={change}
            placeholder={placeholder}
            placeholderTextColor={colors.textMuted}
            style={s.input}
            value={value}
          />
          {secreto ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={secreto.accessibilityLabel}
              onPress={secreto.alternar}
              style={s.iconButton}
            >
              <Image
                accessible={false}
                source={icono.source}
                style={{ width: icono.width, height: icono.height }}
              />
            </Pressable>
          ) : (
            <Image
              accessible={false}
              source={icono.source}
              style={[
                s.inputIcon,
                {
                  width: icono.width,
                  height: icono.height,
                  top: (48 - icono.height) / 2,
                },
              ]}
            />
          )}
        </View>
      </View>
    );
  }
  return (
    <SafeAreaView style={s.fondo}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={s.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver"
            onPress={() => router.back()}
            style={s.back}
          >
            <Image accessible={false} source={ICONOS.volver} style={s.flechaVolver} />
          </Pressable>
          <Text style={s.titulo}>REGISTRO</Text>
          <View style={s.back} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.contenido}>
          <View style={s.encabezadoContenido}>
            <View pointerEvents="none" style={s.resplandor} />
            <Text style={s.kicker}>CREAR CUENTA</Text>
            <Text style={s.heading}>Comienza tu viaje en Innova Fitness</Text>
          </View>
          {campo(
            'Nombre completo',
            estados.nombre,
            'Ej. Valeria Morales',
            nombre,
            setNombre,
            { source: ICONOS.nombre, width: 13, height: 13 },
            undefined,
            () => setNombreTocado(true),
            Boolean(estados.nombre),
          )}
          {campo('Correo electrónico', estados.correo, 'ejemplo@correo.com', correo, setCorreo, {
            source: ICONOS.correo,
            width: 16,
            height: 16,
          })}
          {campo(
            'Contraseña',
            estados.contrasena,
            'Mínimo 8 caracteres',
            contrasena,
            setContrasena,
            { source: ICONOS.contrasena, width: 18, height: 12 },
            {
              visible: mostrarContrasena,
              alternar: () => setMostrarContrasena(!mostrarContrasena),
              accessibilityLabel: mostrarContrasena ? 'Ocultar contraseña' : 'Mostrar contraseña',
            },
          )}
          {campo(
            'Confirmar contraseña',
            estados.confirmarContrasena,
            'Repite tu contraseña',
            confirmacion,
            setConfirmacion,
            { source: ICONOS.confirmacion, width: 13, height: 17 },
            {
              visible: mostrarConfirmacion,
              alternar: () => setMostrarConfirmacion(!mostrarConfirmacion),
              accessibilityLabel: mostrarConfirmacion
                ? 'Ocultar confirmación de contraseña'
                : 'Mostrar confirmación de contraseña',
            },
          )}

          <CamposObjetivoPeso
            alCambiarObjetivo={setObjetivo}
            alCambiarPeso={setPeso}
            deshabilitado={cargando}
            alCambiarTalla={setTalla}
            objetivo={objetivo}
            peso={peso}
            talla={talla}
          />

          {error ? (
            <Text accessibilityLiveRegion="polite" style={s.error}>
              {error}
            </Text>
          ) : null}
          {aviso ? (
            <Text accessibilityLiveRegion="polite" style={s.aviso}>
              {aviso}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={cargando}
            onPress={registrar}
            style={s.cta}
          >
            {cargando ? (
              <ActivityIndicator color="white" />
            ) : (
              <View style={s.ctaContent}>
                <Text style={s.ctaText}>CREAR CUENTA</Text>
                <Image accessible={false} source={ICONOS.crearCuenta} style={s.ctaIcon} />
              </View>
            )}
          </Pressable>
          <View style={s.footer}>
            <Text style={s.pie}>¿Ya tienes cuenta? </Text>
            <Link href="/iniciar-sesion" asChild>
              <Pressable accessibilityRole="link">
                <Text style={s.link}>Inicia sesión</Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colors.background },
  header: {
    height: 64,
    backgroundColor: colors.surfaceBar,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  back: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  flechaVolver: { width: 12, height: 20 },

  titulo: { fontFamily: fontFamily.outfit.semiBold, fontSize: 18, color: colors.text },
  contenido: { paddingHorizontal: 30, paddingTop: 28, paddingBottom: spacing.lg },
  encabezadoContenido: { position: 'relative' },
  resplandor: {
    position: 'absolute',
    top: -28,
    left: 18,
    width: 190,
    height: 58,
    borderRadius: 100,
    backgroundColor: colors.infoLink,
    opacity: 0.3,
    shadowColor: colors.infoLink,
    shadowOpacity: 0.9,
    shadowRadius: 32,
    elevation: 12,
  },
  kicker: { fontFamily: fontFamily.outfit.semiBold, fontSize: 22, color: colors.text },
  heading: { ...typography.body, color: colors.textMuted, marginTop: spacing.xs, marginBottom: 22 },
  grupo: { marginBottom: spacing.md },
  meta: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 7 },
  etiqueta: { fontFamily: fontFamily.outfit.semiBold, fontSize: 12, color: colors.text },
  hint: {
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 10,
    color: colors.successBright,
  },
  hintError: { color: colors.danger },
  control: { position: 'relative', borderRadius: radii.sm },
  inputIcon: { position: 'absolute', right: 16 },
  iconButton: {
    position: 'absolute',
    right: 5,
    top: 4,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    height: 48,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceElevated,
    paddingHorizontal: 14,
    paddingRight: spacing.xxl,
    color: colors.text,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 14,
  },
  error: { ...typography.label, color: colors.danger, marginBottom: 10 },
  aviso: { ...typography.label, color: colors.successBright, marginBottom: 10 },
  cta: {
    height: 52,
    borderRadius: radii.md,
    backgroundColor: colors.action,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  ctaContent: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  ctaText: { fontFamily: fontFamily.outfit.semiBold, fontSize: 18, color: colors.onPrimary },
  ctaIcon: { width: 14, height: 14 },
  footer: { marginTop: spacing.lg, flexDirection: 'row', justifyContent: 'center' },
  pie: { ...typography.body, color: colors.textMuted },
  link: {
    ...typography.body,
    color: colors.onPrimary,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    textDecorationLine: 'underline',
  },
});
