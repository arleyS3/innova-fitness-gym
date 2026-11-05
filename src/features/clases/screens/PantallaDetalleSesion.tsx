import { useRef } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Boton } from '@/components/atoms/Boton';
import { AvisoModal, useMensajeModal } from '@/components/organisms/ModalDialogo';
import { useUsuarioActual } from '@/features/autenticacion/hooks/useUsuarioActual';
import { mensajeErrorReserva } from '@/features/reservas/domain/mensajeErrorReserva';
import { useMisReservas } from '@/features/reservas/hooks/useMisReservas';
import { useReservarSesion } from '@/features/reservas/hooks/useReservarSesion';
import { colors, fontFamily, radii, spacing } from '@/theme';

import { formatearSesionEnLima } from '../domain/filtrarSesionesPorFecha';
import { esSesionIdValido, useDetalleSesion } from '../hooks/useDetalleSesion';
import { useDetalleSesionInstructor } from '../hooks/useDetalleSesionInstructor';

/** Medidas del frame `89:3233`, que está a escala real (390 × 844). */
const ALTO_HERO = 218;
const ALTO_BARRA = 84;
/** El frame inset la columna de detalles 33 px y le suma 20 px de padding. */
const MARGEN_DETALLES = 53;
/** El frame deja 47 px entre el encabezado y el hero, igual que el frame de Inicio. */
const ESPACIO_SOBRE_HERO = 47;

/** Portada por código de clase; las clases sin foto dejan el fondo liso. */
const PORTADAS_CLASE: Partial<Record<string, ImageSourcePropType>> = {
  CROSS: require('../../../../assets/images/clases/cross-training-44f176.png'),
  SPINNING: require('../../../../assets/images/clases/spinning-44f176.png'),
};

const ICONOS = {
  volver: require('../../../../assets/icons/clase-detalle/volver.png'),
  compartir: require('../../../../assets/icons/clase-detalle/compartir.png'),
  calendario: require('../../../../assets/icons/clase-detalle/calendario.png'),
  ubicacion: require('../../../../assets/icons/clase-detalle/ubicacion.png'),
  persona: require('../../../../assets/icons/clase-detalle/persona.png'),
  personasCupo: require('../../../../assets/icons/clase-detalle/personas-cupo.png'),
  reservarCupo: require('../../../../assets/icons/clase-detalle/reservar-cupo.png'),
  agua: require('../../../../assets/icons/clase-detalle/agua.png'),
  ropa: require('../../../../assets/icons/clase-detalle/ropa.png'),
  reloj: require('../../../../assets/icons/clase-detalle/reloj-tip.png'),
};

const CONSEJOS: { icono: ImageSourcePropType; texto: string }[] = [
  { icono: ICONOS.agua, texto: 'Lleva agua' },
  { icono: ICONOS.ropa, texto: 'Ropa cómoda' },
  { icono: ICONOS.reloj, texto: 'Llega 10 min' },
];

const ETIQUETAS_INTENSIDAD = {
  alta: 'Alta intensidad',
  baja: 'Baja intensidad',
  media: 'Media intensidad',
} as const;

/** Detalle de una sesión según el frame `89:3233`; reserva en la barra inferior. */
export function PantallaDetalleSesion() {
  const { sesionId: parametroSesion } = useLocalSearchParams<{
    sesionId?: string | string[];
  }>();
  const estadoParametro = resolverParametroSesion(parametroSesion);
  const sesionId = estadoParametro.tipo === 'valido' ? estadoParametro.sesionId : undefined;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const detalleQuery = useDetalleSesion(sesionId);
  const instructorQuery = useDetalleSesionInstructor(sesionId);
  const usuarioQuery = useUsuarioActual();
  const { reservasQuery } = useMisReservas();
  const reservarMutation = useReservarSesion();
  const aviso = useMensajeModal();
  const reservaEnCurso = useRef(false);
  const sesion = detalleQuery.data;
  const horario = sesion ? formatearSesionEnLima(sesion.inicio, sesion.fin) : null;
  const yaReservada = (reservasQuery.data ?? []).some(
    (reserva) => reserva.sesionId === sesionId && reserva.estado === 'reservada',
  );

  function reservar() {
    if (!sesion || reservaEnCurso.current || reservarMutation.isPending) {
      return;
    }

    if (!usuarioQuery.data) {
      aviso.mostrar({
        mensaje: 'Inicia sesión para reservar esta clase.',
        titulo: 'Inicia sesión',
      });
      return;
    }

    if (usuarioQuery.isError || usuarioQuery.isFetching) {
      return;
    }

    reservaEnCurso.current = true;
    void reservarMutation
      .mutateAsync(sesion.id)
      .then(() => {
        router.replace({ pathname: '/reserva-confirmada', params: { sesionId: sesion.id } });
      })
      .catch((error: unknown) => {
        const detalleError = error instanceof Error ? error.message : '';
        aviso.mostrar({
          mensaje: mensajeErrorReserva(detalleError),
          titulo: 'No se pudo reservar',
          tono: 'error',
        });
      })
      .finally(() => {
        reservaEnCurso.current = false;
      });
  }

  function volver() {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/(tabs)/clases');
  }

  function compartir() {
    if (!sesion || !horario) {
      return;
    }

    void Share.share({
      message: `${sesion.clase.nombre}: ${horario.fecha}, ${horario.horario}. Reservá tu cupo en Innova Fitness.`,
    });
  }

  const textoBoton = reservarMutation.isPending
    ? 'RESERVANDO…'
    : yaReservada
      ? 'YA RESERVADA'
      : 'RESERVAR MI CUPO';

  return (
    <View style={estilos.pantalla}>
      <View style={[estilos.encabezado, { paddingTop: insets.top }]}>
        <Pressable
          accessibilityLabel="Volver a clases"
          accessibilityRole="button"
          onPress={volver}
          style={({ pressed }) => [estilos.botonEncabezado, pressed && estilos.presionado]}
        >
          <Image
            accessible={false}
            resizeMode="contain"
            source={ICONOS.volver}
            style={estilos.iconoVolver}
          />
        </Pressable>
        <Text accessibilityRole="header" style={estilos.tituloEncabezado}>
          DETALLE DE CLASE
        </Text>
        <Pressable
          accessibilityLabel="Compartir la clase"
          accessibilityRole="button"
          disabled={!sesion}
          onPress={compartir}
          style={({ pressed }) => [estilos.botonEncabezado, pressed && estilos.presionado]}
        >
          <Image
            accessible={false}
            resizeMode="contain"
            source={ICONOS.compartir}
            style={estilos.iconoCompartir}
          />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingBottom: ALTO_BARRA + insets.bottom + 12,
          paddingTop: ESPACIO_SOBRE_HERO,
        }}
        showsVerticalScrollIndicator={false}
      >
        {estadoParametro.tipo !== 'valido' ? (
          <View accessibilityRole="alert" style={estilos.estado}>
            <Text style={estilos.tituloEstado}>
              {estadoParametro.tipo === 'ausente'
                ? 'Falta el identificador de sesión'
                : 'Ruta inválida'}
            </Text>
            <Text style={estilos.textoEstado}>
              {estadoParametro.tipo === 'ausente'
                ? 'Abre el detalle desde el catálogo de clases.'
                : 'El identificador de sesión no tiene un formato válido.'}
            </Text>
            <Boton
              alPresionar={volver}
              estilo={estilos.reintentar}
              titulo="Volver a clases"
              variante="secundario"
            />
          </View>
        ) : detalleQuery.isPending ? (
          <View
            accessibilityLabel="Cargando detalle de la sesión"
            accessibilityLiveRegion="polite"
            accessibilityRole="progressbar"
            style={estilos.estado}
          >
            <ActivityIndicator color={colors.action} size="large" />
            <Text style={estilos.textoEstado}>Cargando detalle…</Text>
          </View>
        ) : detalleQuery.isError ? (
          <View accessibilityRole="alert" style={estilos.estado}>
            <Text style={estilos.tituloEstado}>No pudimos cargar esta sesión</Text>
            <Text style={estilos.textoEstado}>Revisa tu conexión e inténtalo nuevamente.</Text>
            <Boton
              alPresionar={() => void detalleQuery.refetch()}
              estilo={estilos.reintentar}
              titulo="Reintentar"
              variante="secundario"
            />
          </View>
        ) : sesion && horario ? (
          <>
            <View style={estilos.hero}>
              {PORTADAS_CLASE[sesion.clase.codigo] ? (
                <Image
                  accessible={false}
                  resizeMode="stretch"
                  source={PORTADAS_CLASE[sesion.clase.codigo]}
                  style={StyleSheet.absoluteFill}
                />
              ) : null}
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <Svg height="100%" width="100%">
                  <Defs>
                    <LinearGradient id="degradadoDetalle" x1="0" x2="0" y1="0" y2="1">
                      <Stop offset="0" stopColor={colors.background} stopOpacity={0} />
                      <Stop offset="0.48" stopColor={colors.background} stopOpacity={0.25} />
                      <Stop offset="1" stopColor={colors.background} stopOpacity={1} />
                    </LinearGradient>
                  </Defs>
                  <Rect fill="url(#degradadoDetalle)" height="100%" width="100%" />
                </Svg>
              </View>

              <View style={estilos.filaEtiquetas}>
                {instructorQuery.data?.sala ? (
                  <View style={estilos.pildoraSala}>
                    <Text style={estilos.textoSala}>{instructorQuery.data.sala}</Text>
                  </View>
                ) : (
                  <View />
                )}
                {sesion.clase.intensidad ? (
                  <View style={estilos.pildoraIntensidad}>
                    <Image
                      accessible={false}
                      resizeMode="contain"
                      source={require('../../../../assets/icons/clases/intensidad.png')}
                      style={estilos.iconoIntensidad}
                    />
                    <Text style={estilos.textoIntensidad}>
                      {ETIQUETAS_INTENSIDAD[sesion.clase.intensidad]}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={estilos.identidad}>
                <View style={estilos.filaTitulo}>
                  <Text style={estilos.tituloClase}>
                    {sesion.clase.nombre.toLocaleUpperCase('es-PE')}
                  </Text>
                  {sesion.clase.kcalEstimadas ? (
                    <View style={estilos.pildoraKcal}>
                      <Text style={estilos.textoKcal}>{sesion.clase.kcalEstimadas} kcal</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={estilos.resumenHero}>
                  {sesion.clase.intensidad
                    ? `${ETIQUETAS_INTENSIDAD[sesion.clase.intensidad]} · ${horario.duracionMinutos} min`
                    : `Sesión de ${horario.duracionMinutos} minutos`}
                </Text>
              </View>
            </View>

            <View style={estilos.detalles}>
              <View style={estilos.tarjetaAgenda}>
                <View style={estilos.filaAgenda}>
                  <View style={estilos.info}>
                    <View style={estilos.fondoIcono}>
                      <Image
                        accessible={false}
                        resizeMode="contain"
                        source={ICONOS.calendario}
                        style={estilos.iconoInfo}
                      />
                    </View>
                    <View style={estilos.textosInfo}>
                      <Text style={estilos.etiquetaInfo}>{horario.fecha}</Text>
                      <Text style={estilos.valorInfo}>
                        {horario.horario} · {horario.duracionMinutos} min
                      </Text>
                    </View>
                  </View>

                  <View style={estilos.divisorVertical} />

                  <View style={estilos.info}>
                    <View style={estilos.fondoIcono}>
                      <Image
                        accessible={false}
                        resizeMode="contain"
                        source={ICONOS.ubicacion}
                        style={estilos.iconoInfo}
                      />
                    </View>
                    <View style={estilos.textosInfo}>
                      <Text style={estilos.etiquetaInfo}>Sala</Text>
                      <Text style={estilos.valorInfo}>
                        {instructorQuery.data?.sala ?? 'Sin asignar'}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={estilos.divisor} />

                <View style={estilos.filaCoach}>
                  <View style={estilos.coach}>
                    <View style={estilos.avatarCoach}>
                      <Image
                        accessible={false}
                        resizeMode="contain"
                        source={ICONOS.persona}
                        style={estilos.iconoPersona}
                      />
                    </View>
                    <View style={estilos.datosCoach}>
                      <Text style={estilos.etiquetaCoach}>ENTRENADOR</Text>
                      <Text style={estilos.nombreCoach}>
                        {instructorQuery.data?.instructor
                          ? `Coach ${instructorQuery.data.instructor}`
                          : 'A confirmar'}
                      </Text>
                    </View>
                  </View>

                  <View style={estilos.pildoraCupos}>
                    <Image
                      accessible={false}
                      resizeMode="contain"
                      source={ICONOS.personasCupo}
                      style={estilos.iconoCupos}
                    />
                    <Text style={estilos.textoCupos}>
                      {sesion.cupo === 1 ? '1 cupo' : `${sesion.cupo} cupos`}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={estilos.about}>
                <Text style={estilos.tituloAbout}>SOBRE LA CLASE</Text>
                <Text style={estilos.textoAbout}>
                  {sesion.clase.descripcion ?? 'La clase todavía no tiene una descripción.'}
                </Text>
              </View>

              <View style={estilos.tarjetaConsejos}>
                {CONSEJOS.map((consejo) => (
                  <View key={consejo.texto} style={estilos.consejo}>
                    <Image
                      accessible={false}
                      resizeMode="contain"
                      source={consejo.icono}
                      style={estilos.iconoConsejo}
                    />
                    <Text style={estilos.textoConsejo}>{consejo.texto}</Text>
                  </View>
                ))}
              </View>
            </View>
          </>
        ) : (
          <View style={estilos.estado}>
            <Text style={estilos.tituloEstado}>Esta sesión ya no está disponible</Text>
            <Text style={estilos.textoEstado}>
              Puede haber comenzado o la clase ya no estar activa.
            </Text>
            <Boton
              alPresionar={volver}
              estilo={estilos.reintentar}
              titulo="Volver a clases"
              variante="secundario"
            />
          </View>
        )}
      </ScrollView>

      {sesion && horario ? (
        <View style={[estilos.barraReserva, { paddingBottom: insets.bottom + 20 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: yaReservada || reservarMutation.isPending }}
            disabled={yaReservada || reservarMutation.isPending}
            onPress={reservar}
            style={({ pressed }) => [
              estilos.botonReservar,
              (yaReservada || reservarMutation.isPending) && estilos.botonReservarInactivo,
              pressed && estilos.presionado,
            ]}
          >
            {reservarMutation.isPending ? (
              <ActivityIndicator color={colors.surfaceLight} size="small" />
            ) : (
              <Image
                accessible={false}
                resizeMode="contain"
                source={ICONOS.reservarCupo}
                style={estilos.iconoReservar}
              />
            )}
            <Text style={estilos.textoReservar}>{textoBoton}</Text>
          </Pressable>
        </View>
      ) : null}
      <AvisoModal alCerrar={aviso.cerrar} mensaje={aviso.mensaje} />
    </View>
  );
}

type EstadoParametroSesion =
  { tipo: 'ausente' } | { tipo: 'invalido' } | { tipo: 'valido'; sesionId: string };

function resolverParametroSesion(parametro: string | string[] | undefined): EstadoParametroSesion {
  if (parametro === undefined || (Array.isArray(parametro) && parametro.length === 0)) {
    return { tipo: 'ausente' };
  }

  if (typeof parametro !== 'string' || !esSesionIdValido(parametro)) {
    return { tipo: 'invalido' };
  }

  return { tipo: 'valido', sesionId: parametro };
}

const estilos = StyleSheet.create({
  pantalla: {
    backgroundColor: colors.background,
    flex: 1,
  },
  presionado: {
    opacity: 0.72,
  },
  encabezado: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBarStrong,
    flexDirection: 'row',
    height: 64,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    shadowColor: colors.shadow,
    shadowOffset: { height: 10, width: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 24,
    zIndex: 2,
  },
  botonEncabezado: {
    alignItems: 'center',
    borderRadius: radii.md,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  iconoVolver: {
    height: 22,
    tintColor: colors.textSecondary,
    width: 22,
  },
  iconoCompartir: {
    height: 20,
    tintColor: colors.textSecondary,
    width: 20,
  },
  tituloEncabezado: {
    color: colors.surfaceLight,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 18,
    letterSpacing: -0.3,
    lineHeight: 26,
  },
  hero: {
    height: ALTO_HERO,
    justifyContent: 'space-between',
    overflow: 'hidden',
    paddingBottom: 18,
    paddingHorizontal: 20,
    paddingTop: spacing.md,
  },
  filaEtiquetas: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  pildoraSala: {
    backgroundColor: 'rgba(28, 30, 47, 0.75)',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: spacing.xs,
  },
  textoSala: {
    color: colors.supportBlue,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 10,
    letterSpacing: 0.5,
    lineHeight: 14,
    textTransform: 'uppercase',
  },
  pildoraIntensidad: {
    alignItems: 'center',
    backgroundColor: 'rgba(109, 17, 173, 0.8)',
    borderRadius: radii.pill,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: spacing.xs,
    shadowColor: colors.action,
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
  },
  iconoIntensidad: {
    height: 12,
    tintColor: colors.supportVioletSoft,
    width: 12,
  },
  textoIntensidad: {
    color: colors.supportVioletSoft,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 10,
    letterSpacing: 0.5,
    lineHeight: 14,
    textTransform: 'uppercase',
  },
  identidad: {
    gap: 6,
  },
  filaTitulo: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  tituloClase: {
    color: colors.surfaceLight,
    flexShrink: 1,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 28,
    lineHeight: 34,
  },
  pildoraKcal: {
    backgroundColor: colors.success,
    borderRadius: radii.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    shadowColor: colors.success,
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  textoKcal: {
    color: colors.successSoft,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 11,
  },
  resumenHero: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  detalles: {
    gap: 11.63,
    paddingBottom: spacing.smPlus,
    paddingHorizontal: MARGEN_DETALLES,
    paddingTop: 13.29,
  },
  tarjetaAgenda: {
    backgroundColor: colors.surfaceGlass,
    borderRadius: 13.29,
    gap: 8.3,
    padding: 11.63,
    shadowColor: colors.shadow,
    shadowOffset: { height: 10, width: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 26,
  },
  filaAgenda: {
    flexDirection: 'row',
    gap: 14.95,
  },
  info: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 9.97,
  },
  fondoIcono: {
    alignItems: 'center',
    backgroundColor: colors.divider,
    borderRadius: 6.64,
    height: 29.9,
    justifyContent: 'center',
    width: 29.9,
  },
  iconoInfo: {
    height: 14.12,
    tintColor: colors.textSecondary,
    width: 14.12,
  },
  textosInfo: {
    flexShrink: 1,
    gap: 1.66,
  },
  etiquetaInfo: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 9.97,
    lineHeight: 13.29,
  },
  valorInfo: {
    color: colors.text,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 11.63,
    lineHeight: 16.61,
  },
  divisorVertical: {
    backgroundColor: colors.surfaceBadgeDeep,
    width: 0.83,
  },
  divisor: {
    backgroundColor: colors.surfaceBadgeDeep,
    height: 0.83,
  },
  filaCoach: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  coach: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8.3,
  },
  avatarCoach: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBadgeDeep,
    borderRadius: radii.pill,
    height: 28.24,
    justifyContent: 'center',
    width: 28.24,
  },
  iconoPersona: {
    height: 14.12,
    tintColor: colors.textSecondary,
    width: 14.12,
  },
  datosCoach: {
    gap: 0.83,
  },
  etiquetaCoach: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 8.3,
    lineHeight: 11.63,
  },
  nombreCoach: {
    color: colors.text,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 11.63,
    lineHeight: 14.95,
  },
  pildoraCupos: {
    alignItems: 'center',
    backgroundColor: colors.successChipStrong,
    borderRadius: radii.pill,
    flexDirection: 'row',
    gap: 4.98,
    paddingHorizontal: 9.97,
    paddingVertical: 3.32,
    shadowColor: colors.success,
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
  },
  iconoCupos: {
    height: 9.97,
    tintColor: colors.successBright,
    width: 9.97,
  },
  textoCupos: {
    color: colors.successBright,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 8.3,
    letterSpacing: 0.42,
    lineHeight: 11.63,
    textTransform: 'uppercase',
  },
  about: {
    gap: 4.98,
  },
  tituloAbout: {
    color: colors.supportBlue,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 14.95,
    lineHeight: 19.93,
    textTransform: 'uppercase',
  },
  textoAbout: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 11.63,
    lineHeight: 17.44,
  },
  tarjetaConsejos: {
    backgroundColor: colors.surfaceGlass,
    borderRadius: 9.97,
    flexDirection: 'row',
    gap: 6.64,
    padding: 6.64,
    shadowColor: colors.shadow,
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
  },
  consejo: {
    alignItems: 'center',
    backgroundColor: colors.divider,
    borderRadius: 6.64,
    flex: 1,
    flexDirection: 'row',
    gap: 4.98,
    padding: 6.64,
  },
  iconoConsejo: {
    height: 11.63,
    tintColor: colors.textSecondary,
    width: 11.63,
  },
  textoConsejo: {
    color: colors.textSecondary,
    flexShrink: 1,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 8.3,
  },
  barraReserva: {
    backgroundColor: colors.surfaceBarStrong,
    bottom: 0,
    left: 0,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.smPlus,
    position: 'absolute',
    right: 0,
    shadowColor: colors.shadow,
    shadowOffset: { height: -8, width: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 32,
  },
  botonReservar: {
    alignItems: 'center',
    backgroundColor: colors.action,
    borderRadius: radii.md,
    flexDirection: 'row',
    gap: spacing.sm,
    height: 52,
    justifyContent: 'center',
    paddingHorizontal: 20,
    shadowColor: colors.actionGlow,
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
  },
  botonReservarInactivo: {
    backgroundColor: colors.surfaceOverlay,
    shadowOpacity: 0,
  },
  iconoReservar: {
    height: 18,
    tintColor: colors.surfaceLight,
    width: 18,
  },
  textoReservar: {
    color: colors.surfaceLight,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 16,
    letterSpacing: 0.8,
    lineHeight: 22,
    textTransform: 'uppercase',
  },
  estado: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    gap: spacing.sm,
    margin: spacing.lg,
    padding: spacing.lg,
  },
  tituloEstado: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 18,
    textAlign: 'center',
  },
  textoEstado: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  reintentar: {
    marginTop: spacing.xs,
    minWidth: 160,
  },
});
