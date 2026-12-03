import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useUsuarioActual } from '@/features/autenticacion';
import { useMembresiaActual } from '@/features/membresia';
import QRCode from 'react-native-qrcode-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarraSuperiorSocio } from '@/components/organisms/BarraSuperiorSocio';
import {
  colors,
  radii,
  spacing,
  typography,
  useDispositivoSocio,
  useEstiloContenidoSocio,
} from '@/theme';

import { MENSAJE_PASE_NO_EMITIDO } from '../data/SupabasePaseAccesoRepository';
import { usePaseAcceso } from '../hooks/usePaseAcceso';

const RECURSOS = {
  volver: require('../../../../assets/icons/registro/back.png'),
  resplandor: require('../../../../assets/images/login-orb.png'),
};

/** Lado del código: la tarjeta de 320 px menos su relleno horizontal de 28 px. */
const TAMANO_CODIGO = 264;

type PropiedadesCodigoPase = {
  token?: string;
  mensajeError?: string;
  alReintentar: () => void;
};

/**
 * Dibuja el código QR vigente o el estado que lo reemplaza mientras tanto.
 *
 * El hueco del código conserva su alto para que la tarjeta no salte entre estados.
 */
function CodigoPase({ token, mensajeError, alReintentar }: PropiedadesCodigoPase) {
  if (!token) {
    if (!mensajeError) {
      return (
        <View
          accessibilityLabel="Generando el código de acceso"
          accessibilityLiveRegion="polite"
          accessibilityState={{ busy: true }}
          style={estilos.estadoCodigo}
        >
          <View accessible={false} style={estilos.hueso} />
        </View>
      );
    }

    return (
      <View style={estilos.estadoCodigo}>
        <Text accessibilityLiveRegion="polite" style={estilos.mensajeError}>
          {mensajeError}
        </Text>
        <Pressable
          accessibilityLabel="Reintentar la emisión del pase"
          accessibilityRole="button"
          onPress={alReintentar}
          style={({ pressed }) => [estilos.botonReintentar, pressed && estilos.botonPresionado]}
        >
          <Text style={estilos.textoReintentar}>Reintentar</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View accessible accessibilityLabel="Código QR de acceso al gimnasio" accessibilityRole="image">
      <QRCode
        backgroundColor={colors.surfaceLight}
        color={colors.background}
        size={TAMANO_CODIGO}
        value={token}
      />
    </View>
  );
}

/**
 * Muestra el pase QR de acceso al gimnasio.
 *
 * El código se emite contra Supabase y se renueva solo antes de vencer; el personal
 * lo valida en el torniquete con `validar_pase_acceso`.
 */
export function PantallaAccesoQR() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const paseQuery = usePaseAcceso();
  const anchoContenido = useEstiloContenidoSocio();
  const { esEscritorio } = useDispositivoSocio();

  function volver() {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(socio)/(tabs)');
  }

  // Un pase vencido nunca se muestra: si la renovación falla, se muestra el motivo.
  const token = paseQuery.isError ? undefined : paseQuery.data?.token;
  const mensajeError = paseQuery.isError
    ? (paseQuery.error?.message ?? MENSAJE_PASE_NO_EMITIDO)
    : paseQuery.isPending
      ? undefined
      : MENSAJE_PASE_NO_EMITIDO;

  return (
    <View style={estilos.pantalla}>
      {esEscritorio ? (
        <BarraSuperiorSocio subtitulo="Mostralo en recepción para ingresar" titulo="Pase QR" />
      ) : (
        <View style={[estilos.encabezado, { paddingTop: insets.top }]}>
          <View style={estilos.filaEncabezado}>
            <Pressable
              accessibilityLabel="Volver"
              accessibilityRole="button"
              onPress={volver}
              style={({ pressed }) => [estilos.botonVolver, pressed && estilos.presionado]}
            >
              <Image
                accessible={false}
                resizeMode="contain"
                source={RECURSOS.volver}
                style={estilos.iconoVolver}
              />
            </Pressable>

            <Text accessibilityRole="header" style={estilos.titulo}>
              CÓDIGO QR
            </Text>

            <View accessible={false} style={estilos.marcadorEncabezado} />
          </View>
        </View>
      )}
      <ScrollView
        contentContainerStyle={[estilos.contenido, anchoContenido]}
        showsVerticalScrollIndicator={false}
      >
        <View style={estilos.zonaPase}>
          <View style={estilos.marcoPase}>
            <Image
              accessible={false}
              pointerEvents="none"
              source={RECURSOS.resplandor}
              style={estilos.resplandor}
            />
            <View style={estilos.tarjetaPase}>
              <CodigoPase
                alReintentar={() => {
                  void paseQuery.refetch();
                }}
                mensajeError={mensajeError}
                token={token}
              />
            </View>
          </View>

          <Text style={estilos.ayuda}>
            {'Muestra este código en el torniquete de\ningreso para acceder al gimnasio'}
          </Text>

          {esEscritorio ? <TitularDelPase /> : null}
        </View>

        <View accessible={false} style={estilos.espacioInferior} />
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: {
    backgroundColor: colors.background,
    flex: 1,
  },
  encabezado: {
    backgroundColor: colors.surfaceBar,
    borderBottomColor: colors.divider,
    borderBottomWidth: StyleSheet.hairlineWidth,
    elevation: 8,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
  },
  filaEncabezado: {
    alignItems: 'center',
    flexDirection: 'row',
    height: 64,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
  },
  botonVolver: {
    alignItems: 'center',
    borderRadius: radii.md,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  presionado: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  iconoVolver: {
    height: 20,
    width: 12,
  },
  titulo: {
    ...typography.subtitle,
    color: colors.text,
    letterSpacing: -0.45,
    lineHeight: 26,
    textAlign: 'center',
  },
  marcadorEncabezado: {
    height: 48,
    width: 48,
  },
  contenido: {
    flexGrow: 1,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.md,
  },
  titular: {
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  nombreTitular: {
    ...typography.subtitle,
    color: colors.text,
  },
  planTitular: {
    ...typography.body,
    color: colors.textMuted,
  },
  zonaPase: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  marcoPase: {
    alignItems: 'center',
    maxWidth: 320,
    width: '100%',
  },
  resplandor: {
    height: 288,
    left: 0,
    opacity: 0.25,
    position: 'absolute',
    top: 51,
    width: 288,
  },
  tarjetaPase: {
    backgroundColor: colors.surfaceLight,
    borderRadius: radii.lg,
    elevation: 16,
    paddingBottom: spacing.md,
    paddingHorizontal: 28,
    paddingTop: 28,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    width: '100%',
  },
  estadoCodigo: {
    alignItems: 'center',
    aspectRatio: 1,
    gap: spacing.md,
    justifyContent: 'center',
    width: '100%',
  },
  // Hueso de carga: conserva el hueco del código con la superficie del tema, sin brillo.
  hueso: {
    backgroundColor: colors.background,
    borderRadius: radii.sm,
    flex: 1,
    opacity: 0.08,
    width: '100%',
  },
  mensajeError: {
    ...typography.body,
    color: colors.background,
    textAlign: 'center',
  },
  botonReintentar: {
    backgroundColor: colors.action,
    borderRadius: radii.md,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  botonPresionado: {
    opacity: 0.75,
  },
  textoReintentar: {
    ...typography.button,
    color: colors.surfaceLight,
  },
  ayuda: {
    ...typography.body,
    color: colors.textMuted,
    lineHeight: 23,
    marginTop: spacing.lg,
    maxWidth: 279,
    textAlign: 'center',
  },
  espacioInferior: {
    height: 64,
  },
});

/**
 * Titular y plan del pase, sólo en escritorio.
 *
 * Reutiliza las consultas que ya usan el Inicio y el Perfil: no agrega datos ni acciones, sólo
 * dice de quién es el código que se está mostrando en la pantalla grande.
 */
function TitularDelPase() {
  const usuarioQuery = useUsuarioActual();
  const membresiaQuery = useMembresiaActual();

  const nombre = usuarioQuery.data?.nombreVisible?.trim();
  const plan = membresiaQuery.data?.condiciones.nombre;

  if (!nombre && !plan) {
    return null;
  }

  return (
    <View style={estilos.titular}>
      <Text style={estilos.nombreTitular}>{nombre ?? 'Tu cuenta'}</Text>
      {plan ? <Text style={estilos.planTitular}>{plan}</Text> : null}
    </View>
  );
}
