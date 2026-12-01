import { useState } from 'react';
import { Link, useRouter } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Linking from 'expo-linking';
import { useQueryClient } from '@tanstack/react-query';

import { Boton } from '@/components/atoms/Boton';
import { CampoConEtiqueta } from '@/components/molecules/CampoConEtiqueta';
import { obtenerClienteSupabase } from '@/services/supabaseClient';
import { colors, fontFamily, radii, spacing, typography } from '@/theme';

import { VitrinaAccesoWeb } from '../components/VitrinaAccesoWeb';
import { CamposObjetivoPeso } from '../components/CamposObjetivoPeso';
import { SupabaseAutenticacionRepository } from '../data/SupabaseAutenticacionRepository';
import {
  esquemaDatosRegistro,
  interpretarPesoInicial,
  interpretarTalla,
  type ObjetivoPeso,
} from '../domain/credencialesRegistro';
import { mensajeErrorRegistro } from '../domain/mensajeErrorRegistro';
import { claveConsultaUsuarioActual } from '../hooks/useUsuarioActual';

const AVISO_CONFIRMACION = 'Revisá tu correo para confirmar tu cuenta antes de iniciar sesión.';

/**
 * Alta de socio en el navegador.
 *
 * Misma validación, mismos textos y mismo destino que `PantallaRegistro` del móvil, con la
 * composición de la vitrina editorial (`design/login-web/04-registro.html`). Pide los mismos
 * datos corporales opcionales que el alta móvil —objetivo, peso inicial y talla— para que el
 * progreso y el IMC funcionen desde el primer día. El alta por correo es solo para socios: las
 * cuentas de coach, administración y personal las crea el gimnasio.
 *
 * La pantalla móvil no se modifica; esta versión se resuelve únicamente en web.
 *
 * @returns La pantalla de registro para el navegador.
 */
export function PantallaRegistroWeb() {
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [objetivo, setObjetivo] = useState<ObjetivoPeso | null>(null);
  const [peso, setPeso] = useState('');
  const [talla, setTalla] = useState('');
  const router = useRouter();
  const cache = useQueryClient();
  // Mismo esquema que valida el envío: si falta algo, la acción queda deshabilitada. Los datos
  // corporales no entran acá para que un valor opcional inválido no apague el botón sin explicar
  // por qué: el envío los valida y muestra su mensaje.
  const formularioCompleto = esquemaDatosRegistro.safeParse({
    nombreCompleto: nombre,
    correo,
    contrasena,
    confirmarContrasena: confirmacion,
  }).success;

  async function registrar() {
    setError('');
    setAviso('');

    const resultado = esquemaDatosRegistro.safeParse({
      nombreCompleto: nombre,
      correo,
      contrasena,
      confirmarContrasena: confirmacion,
      objetivoPeso: objetivo ?? undefined,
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

      if (registro.requiereConfirmacion) {
        setAviso(AVISO_CONFIRMACION);
        return;
      }

      cache.setQueryData(claveConsultaUsuarioActual, registro.usuario);
      router.replace('/(socio)/(tabs)');
    } catch (errorRegistro) {
      setError(mensajeErrorRegistro(errorRegistro));
    } finally {
      setCargando(false);
    }
  }

  return (
    <VitrinaAccesoWeb
      acento="viaje"
      antetitulo="Alta de socio"
      cola="en Innova Fitness."
      entradilla="Creás tu cuenta con tu correo y desde ahí reservás clases, seguís tu progreso y entrás al gimnasio con tu código QR."
      titulo="Empezá tu"
    >
      <Link asChild href="/iniciar-sesion">
        <Pressable accessibilityRole="link" style={estilos.volver}>
          <Text style={estilos.textoVolver}>← Volver al acceso</Text>
        </Pressable>
      </Link>

      <Text accessibilityRole="header" style={estilos.tituloTarjeta}>
        Creá tu cuenta
      </Text>

      <CampoConEtiqueta etiqueta="Nombre completo">
        <TextInput
          accessibilityLabel="Nombre completo"
          autoCapitalize="words"
          autoComplete="name"
          editable={!cargando}
          onChangeText={setNombre}
          placeholder="Ej. Valeria Morales"
          placeholderTextColor={colors.textMuted}
          style={estilos.entrada}
          value={nombre}
        />
      </CampoConEtiqueta>

      <CampoConEtiqueta estilo={estilos.campo} etiqueta="Correo electrónico">
        <TextInput
          accessibilityLabel="Correo electrónico"
          autoCapitalize="none"
          autoComplete="email"
          editable={!cargando}
          inputMode="email"
          onChangeText={setCorreo}
          placeholder="ejemplo@correo.com"
          placeholderTextColor={colors.textMuted}
          style={estilos.entrada}
          value={correo}
        />
      </CampoConEtiqueta>

      <CampoConEtiqueta estilo={estilos.campo} etiqueta="Contraseña">
        <View style={estilos.control}>
          <TextInput
            accessibilityLabel="Contraseña"
            autoCapitalize="none"
            autoComplete="new-password"
            editable={!cargando}
            onChangeText={setContrasena}
            placeholder="Mínimo 8 caracteres"
            placeholderTextColor={colors.textMuted}
            secureTextEntry={!mostrarContrasena}
            style={[estilos.entrada, estilos.entradaConAccion]}
            value={contrasena}
          />
          <Pressable
            accessibilityLabel={mostrarContrasena ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            accessibilityRole="button"
            onPress={() => setMostrarContrasena((visible) => !visible)}
            style={estilos.accionCampo}
          >
            <Image
              accessible={false}
              source={require('../../../../assets/icons/mostrar-contrasena.png')}
              style={estilos.iconoVisibilidad}
            />
            {mostrarContrasena ? <View pointerEvents="none" style={estilos.tachaIcono} /> : null}
          </Pressable>
        </View>
      </CampoConEtiqueta>

      <CampoConEtiqueta estilo={estilos.campo} etiqueta="Confirmar contraseña">
        <View style={estilos.control}>
          <TextInput
            accessibilityLabel="Confirmar contraseña"
            autoCapitalize="none"
            autoComplete="new-password"
            editable={!cargando}
            onChangeText={setConfirmacion}
            onSubmitEditing={() => void registrar()}
            placeholder="Repetí tu contraseña"
            placeholderTextColor={colors.textMuted}
            secureTextEntry={!mostrarConfirmacion}
            style={[estilos.entrada, estilos.entradaConAccion]}
            value={confirmacion}
          />
          <Pressable
            accessibilityLabel={
              mostrarConfirmacion
                ? 'Ocultar confirmación de contraseña'
                : 'Mostrar confirmación de contraseña'
            }
            accessibilityRole="button"
            onPress={() => setMostrarConfirmacion((visible) => !visible)}
            style={estilos.accionCampo}
          >
            <Image
              accessible={false}
              source={require('../../../../assets/icons/mostrar-contrasena.png')}
              style={estilos.iconoVisibilidad}
            />
            {mostrarConfirmacion ? <View pointerEvents="none" style={estilos.tachaIcono} /> : null}
          </Pressable>
        </View>
      </CampoConEtiqueta>

      <View style={estilos.camposCorporales}>
        <CamposObjetivoPeso
          alCambiarObjetivo={setObjetivo}
          alCambiarPeso={setPeso}
          alCambiarTalla={setTalla}
          deshabilitado={cargando}
          objetivo={objetivo}
          peso={peso}
          talla={talla}
        />
      </View>

      {error ? (
        <Text accessibilityLiveRegion="polite" style={estilos.error}>
          {error}
        </Text>
      ) : null}

      <Boton
        alPresionar={() => void registrar()}
        cargando={cargando}
        deshabilitado={!formularioCompleto}
        estilo={estilos.cta}
        titulo="CREAR CUENTA"
      />

      {aviso ? (
        <Text accessibilityLiveRegion="polite" style={estilos.aviso}>
          {aviso}
        </Text>
      ) : (
        <Text style={estilos.nota}>
          Después de crearla te llega un correo para confirmar la cuenta antes de iniciar sesión.
        </Text>
      )}

      <View style={estilos.pie}>
        <Text style={estilos.textoPie}>¿Ya tenés cuenta?</Text>
        <Link asChild href="/iniciar-sesion">
          <Pressable accessibilityRole="link" style={estilos.enlacePie}>
            <Text style={estilos.textoEnlacePie}>Iniciá sesión</Text>
          </Pressable>
        </Link>
      </View>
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
    marginBottom: spacing.md,
  },
  campo: {
    marginTop: spacing.sm,
  },
  camposCorporales: {
    marginTop: spacing.lg,
  },
  control: {
    position: 'relative',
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
  entradaConAccion: {
    paddingRight: 52,
  },
  accionCampo: {
    alignItems: 'center',
    height: 44,
    justifyContent: 'center',
    position: 'absolute',
    right: 8,
    top: 2,
    width: 24,
  },
  iconoVisibilidad: {
    height: 13,
    tintColor: colors.textMuted,
    width: 18,
  },
  tachaIcono: {
    backgroundColor: colors.textMuted,
    height: 1,
    position: 'absolute',
    transform: [{ rotate: '-35deg' }],
    width: 20,
  },
  error: {
    ...typography.label,
    color: colors.danger,
    marginTop: spacing.sm,
  },
  aviso: {
    ...typography.body,
    backgroundColor: colors.successVeil,
    borderColor: colors.successChip,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.textSecondary,
    marginTop: spacing.md,
    padding: spacing.smPlus,
  },
  nota: {
    ...typography.label,
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.textMuted,
    marginTop: spacing.md,
    paddingBottom: spacing.smPlus,
    paddingHorizontal: spacing.smPlus,
    paddingTop: spacing.smPlus,
  },
  cta: {
    marginTop: spacing.md,
  },
  pie: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  textoPie: {
    ...typography.body,
    color: colors.textMuted,
  },
  enlacePie: {
    justifyContent: 'center',
    minHeight: 44,
  },
  textoEnlacePie: {
    ...typography.body,
    color: colors.supportBlue,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    textDecorationLine: 'underline',
  },
});
