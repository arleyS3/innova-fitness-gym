import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Link } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radii, spacing } from '@/theme';

type PropiedadesEncabezado = {
  /** Nombre visible del titular, para la etiqueta accesible y las iniciales. */
  nombre?: string | null;
  /** Indica que los datos del titular todavía están cargando. */
  cargandoPerfil?: boolean;
  /** URL firmada de la foto de perfil, si el titular ya cargó una. */
  avatarUrl?: string | null;
  /** Indica si hay novedades sin leer para señalar la campana. */
  hayNotificacionesSinLeer?: boolean;
};

/**
 * Encabezado común de las pantallas principales.
 *
 * Concentra el acceso al pase QR, la marca, las notificaciones y el acceso al
 * perfil, para que todas las pestañas compartan el mismo tope.
 */
export function EncabezadoPrincipal({
  nombre,
  cargandoPerfil = false,
  avatarUrl = null,
  hayNotificacionesSinLeer = false,
}: PropiedadesEncabezado) {
  const insets = useSafeAreaInsets();
  const iniciales = obtenerIniciales(nombre);
  const anchoPantalla = useWindowDimensions().width;
  const encabezadoCompacto = anchoPantalla < 380;

  return (
    <View style={[estilos.encabezado, { paddingTop: insets.top }]}>
      <View style={[estilos.encabezado, { paddingTop: insets.top }]}>
        <View style={estilos.filaEncabezado}>
          <Link href="/acceso-qr" asChild>
            <Pressable
              accessibilityLabel="Abrir pase QR"
              accessibilityRole="button"
              style={({ pressed }) => [
                estilos.botonIcono,
                encabezadoCompacto && estilos.botonIconoCompacto,
                pressed && estilos.presionado,
              ]}
            >
              <Image
                accessible={false}
                resizeMode="contain"
                source={require('../../../assets/icons/inicio/qr.png')}
                style={estilos.iconoQr}
              />
            </Pressable>
          </Link>

          <View
            accessible
            accessibilityLabel="Innova Fitness"
            pointerEvents="none"
            style={estilos.marcaCentrada}
          >
            <Text style={[estilos.marca, encabezadoCompacto && estilos.marcaCompacta]}>INNOVA</Text>
            <Text style={[estilos.submarca, encabezadoCompacto && estilos.submarcaCompacta]}>
              FITNESS
            </Text>
          </View>

          <View
            style={[
              estilos.accionesEncabezado,
              encabezadoCompacto && estilos.accionesEncabezadoCompactas,
            ]}
          >
            <Link href="/notificaciones" asChild>
              <Pressable
                accessibilityLabel={
                  hayNotificacionesSinLeer
                    ? 'Abrir notificaciones, tenés novedades sin leer'
                    : 'Abrir notificaciones'
                }
                accessibilityRole="button"
                style={({ pressed }) => [
                  estilos.botonIcono,
                  encabezadoCompacto && estilos.botonIconoCompacto,
                  pressed && estilos.presionado,
                ]}
              >
                <Image
                  accessible={false}
                  resizeMode="contain"
                  source={require('../../../assets/icons/inicio/notifications.png')}
                  style={estilos.iconoNotificaciones}
                />
                {hayNotificacionesSinLeer ? (
                  <View accessible={false} style={estilos.puntoNotificaciones} />
                ) : null}
              </Pressable>
            </Link>
            <Link href="/perfil" asChild>
              <Pressable
                accessibilityLabel={nombre ? `Abrir perfil de ${nombre}` : 'Abrir perfil'}
                accessibilityRole="button"
                style={({ pressed }) => [
                  estilos.botonPerfil,
                  encabezadoCompacto && estilos.botonPerfilCompacto,
                  pressed && estilos.presionado,
                ]}
              >
                <View style={estilos.marcoAvatar}>
                  <Image
                    accessible={false}
                    resizeMode="stretch"
                    source={require('../../../assets/icons/inicio/avatar-ring.png')}
                    style={estilos.gradienteAvatar}
                  />
                  <View style={estilos.contenidoAvatar}>
                    {avatarUrl ? (
                      <Image
                        accessibilityLabel="Foto de perfil"
                        source={{ uri: avatarUrl }}
                        style={estilos.fotoAvatar}
                      />
                    ) : cargandoPerfil ? (
                      <ActivityIndicator
                        accessibilityLabel="Cargando perfil"
                        color={colors.text}
                        size="small"
                      />
                    ) : iniciales ? (
                      <Text style={estilos.iniciales}>{iniciales}</Text>
                    ) : (
                      <Image
                        accessible={false}
                        resizeMode="contain"
                        source={require('../../../assets/icons/tab-perfil.png')}
                        style={estilos.iconoPerfil}
                      />
                    )}
                  </View>
                </View>
              </Pressable>
            </Link>
          </View>
        </View>
      </View>
    </View>
  );
}

/** Extrae hasta dos iniciales del nombre visible, o `null` si no hay nombre. */
function obtenerIniciales(nombre?: string | null): string | null {
  const palabras = nombre?.split(/\s+/).filter(Boolean) ?? [];

  if (palabras.length === 0) {
    return null;
  }

  return palabras
    .slice(0, 2)
    .map((palabra) => palabra.charAt(0).toLocaleUpperCase())
    .join('');
}

const estilos = StyleSheet.create({
  encabezado: {
    backgroundColor: colors.surfaceBar,
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
  },
  filaEncabezado: {
    alignItems: 'center',
    flexDirection: 'row',
    height: 64,
    justifyContent: 'space-between',
  },
  marcaCentrada: {
    alignItems: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
  },
  botonIcono: {
    alignItems: 'center',
    borderRadius: radii.md,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  botonIconoCompacto: {
    height: 44,
    width: 44,
  },
  iconoQr: {
    height: 20,
    width: 20,
  },
  marca: {
    color: colors.text,
    fontFamily: 'Outfit_700Bold',
    fontSize: 18,
    letterSpacing: 2,
    lineHeight: 24,
    textAlign: 'center',
  },
  marcaCompacta: {
    fontSize: 16,
    letterSpacing: 1.5,
  },
  submarca: {
    color: colors.textMuted,
    fontFamily: 'Outfit_400Regular',
    fontSize: 10,
    letterSpacing: 3.5,
    lineHeight: 14,
    textAlign: 'center',
  },
  submarcaCompacta: {
    fontSize: 9,
    letterSpacing: 3,
  },
  accionesEncabezado: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
  },
  accionesEncabezadoCompactas: {
    gap: spacing.sm,
  },
  iconoNotificaciones: {
    height: 20,
    width: 16,
  },
  puntoNotificaciones: {
    backgroundColor: colors.supportViolet,
    borderRadius: radii.pill,
    height: 8,
    position: 'absolute',
    right: 16,
    shadowColor: colors.supportViolet,
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
    top: 14,
    width: 8,
  },
  botonPerfil: {
    alignItems: 'center',
    borderRadius: 24,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  botonPerfilCompacto: {
    borderRadius: 22,
    height: 44,
    width: 44,
  },
  marcoAvatar: {
    borderRadius: 18,
    height: 36,
    overflow: 'hidden',
    width: 36,
  },
  gradienteAvatar: {
    height: 36,
    left: 0,
    position: 'absolute',
    top: 0,
    width: 36,
  },
  contenidoAvatar: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    height: 32,
    justifyContent: 'center',
    left: 2,
    position: 'absolute',
    top: 2,
    width: 32,
  },
  fotoAvatar: {
    borderRadius: radii.lg,
    height: 32,
    width: 32,
  },
  iniciales: {
    color: colors.text,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
  },
  iconoPerfil: {
    height: 15,
    tintColor: colors.text,
    width: 15,
  },
  presionado: {
    opacity: 0.72,
  },
});
