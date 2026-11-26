import { useEffect, useRef, useState } from 'react';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';

import { Boton } from '@/components/atoms/Boton';
import { CampoConEtiqueta } from '@/components/molecules/CampoConEtiqueta';
import { obtenerClienteSupabase } from '@/services/supabaseClient';
import { colors, radii, spacing, typography } from '@/theme';

import { VitrinaAccesoWeb } from '../components/VitrinaAccesoWeb';
import { SupabaseAutenticacionRepository } from '../data/SupabaseAutenticacionRepository';
import { esquemaNuevaContrasena } from '../domain/recuperacionContrasena';
import { claveConsultaUsuarioActual } from '../hooks/useUsuarioActual';

type FaseRecuperacion = 'verificando' | 'lista' | 'fallo';

function primerParametro(valor: string | string[] | undefined): string | undefined {
  return Array.isArray(valor) ? valor[0] : valor;
}

/**
 * Nueva contraseña para el navegador.
 *
 * Mismas fases, textos y reglas que `PantallaNuevaContrasena` del móvil, sobre la vitrina
 * editorial (`design/login-web/06-nueva-contrasena.html`): verifica el código del enlace, muestra
 * el formulario o el aviso de enlace vencido, y deja siempre una salida para pedir otro.
 *
 * La pantalla móvil no se modifica; esta versión se resuelve únicamente en web.
 *
 * @returns La pantalla de creación de la contraseña nueva.
 */
export function PantallaNuevaContrasenaWeb() {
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
  const [mostrar, setMostrar] = useState(false);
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
    <VitrinaAccesoWeb
      acento="nueva"
      antetitulo="Enlace verificado"
      cola="contraseña."
      entradilla="Es la última pantalla. Guardás la contraseña y volvés al acceso con la misma cuenta y el mismo correo de siempre."
      titulo="Elegí una"
    >
      <Link asChild href="/iniciar-sesion">
        <Pressable accessibilityRole="link" style={estilos.volver}>
          <Text style={estilos.textoVolver}>← Volver al acceso</Text>
        </Pressable>
      </Link>

      {fase === 'lista' ? (
        <View>
          <Text accessibilityRole="header" style={estilos.tituloTarjeta}>
            Creá una nueva contraseña
          </Text>
          <Text style={estilos.subtituloTarjeta}>
            Elegí una contraseña de al menos 8 caracteres para volver a ingresar a tu cuenta.
          </Text>

          <CampoConEtiqueta etiqueta="Nueva contraseña">
            <View style={estilos.control}>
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
                secureTextEntry={!mostrar}
                style={[estilos.entrada, estilos.entradaConAccion]}
                value={contrasena}
              />
              <Pressable
                accessibilityLabel={mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                accessibilityRole="button"
                onPress={() => setMostrar((visible) => !visible)}
                style={estilos.accionCampo}
              >
                <Image
                  accessible={false}
                  source={require('../../../../assets/icons/mostrar-contrasena.png')}
                  style={estilos.iconoVisibilidad}
                />
                {mostrar ? <View pointerEvents="none" style={estilos.tachaIcono} /> : null}
              </Pressable>
            </View>
          </CampoConEtiqueta>

          <CampoConEtiqueta estilo={estilos.campo} etiqueta="Confirmar contraseña">
            <TextInput
              accessibilityLabel="Confirmar contraseña"
              autoCapitalize="none"
              autoComplete="new-password"
              editable={!cargando}
              onChangeText={(valor) => {
                setConfirmacion(valor);
                setError('');
              }}
              onSubmitEditing={() => void guardarContrasena()}
              placeholder="Repetí tu contraseña"
              placeholderTextColor={colors.textMuted}
              secureTextEntry={!mostrar}
              style={estilos.entrada}
              value={confirmacion}
            />
          </CampoConEtiqueta>

          {error ? (
            <Text accessibilityLiveRegion="polite" style={estilos.error}>
              {error}
            </Text>
          ) : null}

          <Boton
            alPresionar={() => void guardarContrasena()}
            cargando={cargando}
            estilo={estilos.cta}
            titulo="GUARDAR CONTRASEÑA"
          />

          <View style={estilos.pie}>
            <Text style={estilos.textoPie}>¿Venció el enlace?</Text>
            <Link asChild href="/recuperar-contrasena">
              <Pressable accessibilityRole="link" style={estilos.enlacePie}>
                <Text style={estilos.textoEnlacePie}>Pedir otro</Text>
              </Pressable>
            </Link>
          </View>
        </View>
      ) : fase === 'verificando' ? (
        <View>
          <Text accessibilityRole="header" style={estilos.tituloTarjeta}>
            Verificando el enlace
          </Text>
          <Text accessibilityLiveRegion="polite" style={estilos.subtituloTarjeta}>
            Verificando el enlace de recuperación…
          </Text>
        </View>
      ) : (
        <View>
          <Text accessibilityRole="header" style={estilos.tituloTarjeta}>
            El enlace venció o no es válido
          </Text>
          <Text style={estilos.subtituloTarjeta}>
            Solicitá un enlace nuevo para recuperar tu cuenta.
          </Text>

          <Boton
            alPresionar={() => router.replace('/recuperar-contrasena')}
            estilo={estilos.cta}
            titulo="SOLICITAR OTRO ENLACE"
          />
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
  campo: {
    marginTop: spacing.sm,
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
  cta: {
    marginTop: spacing.md,
  },
  pie: {
    alignItems: 'center',
    flexDirection: 'row',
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
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
