import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Link } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useUsuarioActual } from '@/features/autenticacion/hooks/useUsuarioActual';
import { useMembresiaActual, type Membresia } from '@/features/membresia';
import { colors } from '@/theme';

/** Muestra el inicio con información real disponible y estados explícitos para lo pendiente. */
export function PantallaInicio() {
  const insets = useSafeAreaInsets();
  const anchoPantalla = useWindowDimensions().width;
  const encabezadoCompacto = anchoPantalla < 380;
  const usuarioQuery = useUsuarioActual();
  const nombre = usuarioQuery.data?.nombreVisible?.trim();
  const iniciales = obtenerIniciales(nombre);
  const mostrarError = usuarioQuery.isError;
  const membresiaQuery = useMembresiaActual();
  const membresia = membresiaQuery.data ?? null;
  const cargandoMembresia = membresiaQuery.isPending;
  const nombrePlan = membresia?.condiciones.nombre.toUpperCase();
  const vencimiento = membresia ? formatearFechaCorta(membresia.fechaFin) : undefined;
  const insignia = obtenerInsigniaMembresia(membresia);

  return (
    <View style={estilos.pantalla}>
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
                source={require('../../../../assets/icons/inicio/qr.png')}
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
                accessibilityLabel="Abrir notificaciones"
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
                  source={require('../../../../assets/icons/inicio/notifications.png')}
                  style={estilos.iconoNotificaciones}
                />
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
                    source={require('../../../../assets/icons/inicio/avatar-ring.png')}
                    style={estilos.gradienteAvatar}
                  />
                  <View style={estilos.contenidoAvatar}>
                    {usuarioQuery.isPending ? (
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
                        source={require('../../../../assets/icons/tab-perfil.png')}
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

      <ScrollView contentContainerStyle={estilos.contenido} showsVerticalScrollIndicator={false}>
        {usuarioQuery.isPending ? (
          <View accessibilityLiveRegion="polite" style={estilos.estadoSesion}>
            <ActivityIndicator accessibilityLabel="Cargando tu cuenta" color={colors.supportBlue} />
            <Text style={estilos.textoEstadoSesion}>Cargando tu cuenta…</Text>
          </View>
        ) : null}

        {mostrarError ? (
          <View
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
            style={estilos.errorSesion}
          >
            <View style={estilos.contenidoError}>
              <Text style={estilos.tituloError}>No pudimos cargar tu cuenta</Text>
              <Text style={estilos.textoError}>
                Tus datos personales no están disponibles por ahora.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => void usuarioQuery.refetch()}
              style={({ pressed }) => [estilos.botonReintentar, pressed && estilos.presionado]}
            >
              <Text style={estilos.textoReintentar}>Reintentar</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={estilos.tarjetaMembresia}>
          <View pointerEvents="none" style={estilos.capaGradiente}>
            <Svg height="100%" width="100%">
              <Defs>
                <LinearGradient id="gradienteMembresia" x1="0" x2="0.35" y1="0" y2="1">
                  <Stop offset="0" stopColor="#1A3BFF" />
                  <Stop offset="0.5" stopColor="#4E22CC" />
                  <Stop offset="1" stopColor="#6D11AD" />
                </LinearGradient>
              </Defs>
              <Rect fill="url(#gradienteMembresia)" height="100%" rx={16} ry={16} width="100%" />
            </Svg>
          </View>
          <Image
            accessible={false}
            resizeMode="stretch"
            source={require('../../../../assets/icons/inicio/membership-wave.png')}
            style={estilos.ondaMembresia}
          />
          <View style={estilos.cabeceraMembresia}>
            <Text style={estilos.etiquetaMembresia}>MEMBRESÍA</Text>
            {insignia ? (
              <View style={estilos.insigniaEstado}>
                <View style={[estilos.puntoInsignia, { backgroundColor: insignia.color }]} />
                <Text style={[estilos.textoInsignia, { color: insignia.color }]}>
                  {insignia.texto}
                </Text>
              </View>
            ) : null}
          </View>
          <View
            accessibilityLiveRegion="polite"
            accessibilityState={{ busy: cargandoMembresia }}
            style={estilos.detalleMembresia}
          >
            <Text style={estilos.tituloMembresia}>{nombrePlan ?? 'Tu plan'}</Text>
            <Text style={estilos.descripcionMembresia}>
              {vencimiento
                ? `Vence ${vencimiento}`
                : cargandoMembresia
                  ? 'Consultando tu membresía…'
                  : 'Datos de membresía pendientes.'}
            </Text>
          </View>
          <View style={estilos.divisorMembresia} />
          <Link href="/membresia" asChild>
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [estilos.botonMembresia, pressed && estilos.presionado]}
            >
              <Text style={estilos.textoBotonMembresia}>Ver membresía</Text>
              <Image
                accessible={false}
                resizeMode="contain"
                source={require('../../../../assets/icons/inicio/chevron.png')}
                style={estilos.chevronMembresia}
              />
            </Pressable>
          </Link>
        </View>

        <View style={estilos.seccionMetricas}>
          <TarjetaMetrica
            etiqueta="ASISTENCIAS"
            icono={require('../../../../assets/icons/inicio/attendance.png')}
            periodo="MES"
            subtitulo="El resumen se mostrará aquí"
          />
          <TarjetaMetrica
            etiqueta="CLASES"
            icono={require('../../../../assets/icons/inicio/reserved-classes.png')}
            periodo="SEMANA"
            subtitulo="Tus reservas aparecerán aquí"
          />
        </View>

        <View style={estilos.seccionClase}>
          <View style={estilos.cabeceraSeccion}>
            <Text style={estilos.tituloSeccion}>TU PRÓXIMA CLASE</Text>
            <Link href="/reservas" asChild>
              <Pressable
                accessibilityRole="link"
                style={({ pressed }) => [estilos.enlaceAgenda, pressed && estilos.presionado]}
              >
                <Text style={estilos.textoEnlaceAgenda}>Ver reservas</Text>
              </Pressable>
            </Link>
          </View>
          <View style={estilos.tarjetaClase}>
            <View style={estilos.marcaClase}>
              <Image
                accessible={false}
                resizeMode="contain"
                source={require('../../../../assets/icons/inicio/reserved-classes.png')}
                style={estilos.iconoClase}
              />
            </View>
            <View style={estilos.detalleClase}>
              <Text style={estilos.tituloVacio}>Tu agenda aparecerá aquí</Text>
              <Text style={estilos.descripcionVacia}>
                Consultá tus reservas para ver la información de tu próxima clase.
              </Text>
            </View>
            <Image
              accessible={false}
              resizeMode="contain"
              source={require('../../../../assets/icons/inicio/chevron.png')}
              style={estilos.chevronClase}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

type TarjetaMetricaProps = {
  etiqueta: string;
  icono: number;
  periodo: string;
  subtitulo: string;
};

function TarjetaMetrica({ etiqueta, icono, periodo, subtitulo }: TarjetaMetricaProps) {
  return (
    <View style={estilos.tarjetaMetrica}>
      <View style={estilos.filaMetrica}>
        <View style={estilos.fondoIconoMetrica}>
          <Image
            accessible={false}
            resizeMode="contain"
            source={icono}
            style={estilos.iconoMetrica}
          />
        </View>
        <View style={estilos.insigniaPeriodo}>
          <Text style={estilos.textoPeriodo}>{periodo}</Text>
        </View>
      </View>
      <Text style={estilos.valorNoDisponible}>—</Text>
      <Text style={estilos.etiquetaMetrica}>{etiqueta}</Text>
      <Text style={estilos.subtituloMetrica}>{subtitulo}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: {
    backgroundColor: colors.background,
    flex: 1,
  },
  encabezado: {
    backgroundColor: 'rgba(19, 24, 54, 0.75)',
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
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
    borderRadius: 12,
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
    gap: 4,
  },
  accionesEncabezadoCompactas: {
    gap: 8,
  },
  iconoNotificaciones: {
    height: 20,
    width: 16,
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
    borderRadius: 16,
    height: 32,
    justifyContent: 'center',
    left: 2,
    position: 'absolute',
    top: 2,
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
  contenido: {
    gap: 20,
    paddingBottom: 32,
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  estadoSesion: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    padding: 16,
  },
  textoEstadoSesion: {
    color: colors.textSecondary,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    lineHeight: 20,
  },
  errorSesion: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.danger,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    padding: 16,
  },
  contenidoError: {
    flex: 1,
    gap: 4,
  },
  tituloError: {
    color: colors.text,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
  },
  textoError: {
    color: colors.textSecondary,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
  },
  botonReintentar: {
    alignItems: 'center',
    borderRadius: 8,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 8,
  },
  textoReintentar: {
    color: colors.supportBlue,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
  },
  tarjetaMembresia: {
    backgroundColor: colors.action,
    borderRadius: 16,
    gap: 12,
    overflow: 'hidden',
    padding: 20,
  },
  capaGradiente: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  ondaMembresia: {
    bottom: 0,
    left: 0,
    opacity: 0.15,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  cabeceraMembresia: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 28,
  },
  etiquetaMembresia: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 13,
    letterSpacing: 0.65,
    lineHeight: 20,
  },
  insigniaEstado: {
    alignItems: 'center',
    backgroundColor: 'rgba(11, 13, 29, 0.85)',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  puntoInsignia: {
    borderRadius: 999,
    height: 7,
    width: 7,
  },
  textoInsignia: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    letterSpacing: 0.3,
    lineHeight: 16,
  },
  detalleMembresia: {
    gap: 4,
  },
  tituloMembresia: {
    color: colors.surfaceLight,
    fontFamily: 'Outfit_700Bold',
    fontSize: 30,
    letterSpacing: -0.75,
    lineHeight: 37.5,
  },
  descripcionMembresia: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    maxWidth: 280,
  },
  divisorMembresia: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    height: StyleSheet.hairlineWidth,
  },
  botonMembresia: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  textoBotonMembresia: {
    color: colors.text,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
  },
  chevronMembresia: {
    height: 12,
    opacity: 0.8,
    width: 8,
  },
  seccionMetricas: {
    flexDirection: 'row',
    gap: 16,
  },
  tarjetaMetrica: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    gap: 4,
    minHeight: 180,
    padding: 16,
  },
  filaMetrica: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  fondoIconoMetrica: {
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderRadius: 8,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  iconoMetrica: {
    height: 18,
    width: 18,
  },
  insigniaPeriodo: {
    backgroundColor: colors.surfaceOverlay,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  textoPeriodo: {
    color: colors.textMuted,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 9,
    letterSpacing: 0.8,
  },
  valorNoDisponible: {
    color: colors.text,
    fontFamily: 'Outfit_700Bold',
    fontSize: 32,
    lineHeight: 38,
  },
  etiquetaMetrica: {
    color: colors.textSecondary,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 11,
    letterSpacing: 0.4,
    minHeight: 30,
  },
  subtituloMetrica: {
    color: colors.textMuted,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 11,
    lineHeight: 16,
  },
  seccionClase: {
    gap: 12,
    paddingTop: 4,
  },
  cabeceraSeccion: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  tituloSeccion: {
    color: colors.text,
    flexShrink: 1,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 17,
    letterSpacing: 0.4,
  },
  enlaceAgenda: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingLeft: 8,
  },
  textoEnlaceAgenda: {
    color: colors.supportBlue,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
  },
  tarjetaClase: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    minHeight: 104,
    padding: 16,
  },
  marcaClase: {
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderRadius: 10,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  iconoClase: {
    height: 20,
    width: 18,
  },
  detalleClase: {
    flex: 1,
    gap: 4,
  },
  tituloVacio: {
    color: colors.text,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 14,
    lineHeight: 20,
  },
  descripcionVacia: {
    color: colors.textMuted,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 11,
    lineHeight: 16,
  },
  chevronClase: {
    height: 12,
    opacity: 0.65,
    width: 8,
  },
});

/** Formatea una fecha ISO como DD/MM/AAAA sin depender de la zona horaria. */
function formatearFechaCorta(fecha: string): string {
  const [anio, mes, dia] = fecha.slice(0, 10).split('-');
  return `${dia}/${mes}/${anio}`;
}

/** Traduce el estado de la membresía a la insignia que muestra la tarjeta. */
function obtenerInsigniaMembresia(membresia: Membresia | null) {
  if (!membresia) {
    return null;
  }
  if (membresia.estado === 'activa') {
    return { color: colors.successBright, texto: 'ACTIVA' };
  }
  if (membresia.estado === 'proxima') {
    return { color: colors.supportBlue, texto: 'PRÓXIMA' };
  }
  return { color: colors.danger, texto: 'VENCIDA' };
}

function obtenerIniciales(nombre?: string): string | null {
  const palabras = nombre?.split(/\s+/).filter(Boolean) ?? [];

  if (palabras.length === 0) {
    return null;
  }

  return palabras
    .slice(0, 2)
    .map((palabra) => palabra.charAt(0).toLocaleUpperCase())
    .join('');
}
