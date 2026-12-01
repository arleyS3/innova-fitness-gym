import { useRef, type ReactNode } from 'react';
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
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Esqueleto } from '@/components/atoms/Esqueleto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Boton } from '@/components/atoms/Boton';
import { CajaIcono } from '@/components/atoms/CajaIcono';
import { Etiqueta } from '@/components/atoms/Etiqueta';
import { AvisoModal, useMensajeModal } from '@/components/organisms/ModalDialogo';
import { useUsuarioActual } from '@/features/autenticacion/hooks/useUsuarioActual';
import { mensajeErrorReserva } from '@/features/reservas/domain/mensajeErrorReserva';
import { useMisReservas } from '@/features/reservas/hooks/useMisReservas';
import { useReservarSesion } from '@/features/reservas/hooks/useReservarSesion';
import {
  colors,
  fontFamily,
  radii,
  spacing,
  useDispositivoSocio,
  useEstiloContenidoSocio,
} from '@/theme';

import { portadaClase } from '../components/portadaClase';

import { formatearSesionEnLima } from '../domain/filtrarSesionesPorFecha';
import { esSesionIdValido, useDetalleSesion } from '../hooks/useDetalleSesion';
import { useDetalleSesionInstructor } from '../hooks/useDetalleSesionInstructor';

/** Medidas del frame `89:3233`, que está a escala real (390 × 844). */
const ALTO_BARRA = 84;
/** El frame inset la columna de detalles 33 px y le suma 20 px de padding (sólo móvil). */
const MARGEN_DETALLES = 53;
/** El frame deja 47 px entre el encabezado y el hero, igual que el frame de Inicio. */
const ESPACIO_SOBRE_HERO = 47;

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
  const { esTableta, esEscritorio } = useDispositivoSocio();
  const enWebAmplia = esTableta || esEscritorio;
  const estiloContenedor = useEstiloContenidoSocio();
  // Desde 1200 px el hero va a ancho completo y debajo la grilla 7/5 del tablero 06.
  const enDosColumnas = esEscritorio && Boolean(sesion && horario);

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

    router.replace('/(socio)/(tabs)/clases');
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
        <ContenedorContenido esAmplia={enWebAmplia} estilo={estiloContenedor}>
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
              <Esqueleto altoFila={72} etiqueta="Cargando el detalle de la sesión" filas={3} />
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
                {portadaClase(sesion.clase) ? (
                  <Image
                    accessible={false}
                    resizeMode="cover"
                    source={portadaClase(sesion.clase)}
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
                    <Etiqueta
                      colorFondo="rgba(28, 30, 47, 0.75)"
                      estilo={estilos.pildoraSala}
                      titulo={instructorQuery.data.sala}
                      tono="sala"
                    />
                  ) : (
                    <View />
                  )}
                  {sesion.clase.intensidad ? (
                    <Etiqueta
                      colorFondo="rgba(109, 17, 173, 0.8)"
                      estilo={estilos.pildoraIntensidad}
                      icono={require('../../../../assets/icons/clases/intensidad.png')}
                      titulo={ETIQUETAS_INTENSIDAD[sesion.clase.intensidad]}
                      tono="marca"
                    />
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

              <View
                style={[
                  estilos.detalles,
                  enWebAmplia && estilos.detallesAmplia,
                  enDosColumnas && estilos.detallesEnFila,
                ]}
              >
                <ContenedorContenido esAmplia={enDosColumnas} estilo={estilos.columnaPrincipal}>
                  <View style={estilos.tarjetaAgenda}>
                    <View style={estilos.filaAgenda}>
                      <View style={estilos.info}>
                        <CajaIcono
                          colorIcono={colors.textSecondary}
                          fondo={colors.divider}
                          icono={ICONOS.calendario}
                          radio={6.64}
                          tamano={29.9}
                          tamanoIcono={14.12}
                        />
                        <View style={estilos.textosInfo}>
                          <Text style={estilos.etiquetaInfo}>{horario.fecha}</Text>
                          <Text style={estilos.valorInfo}>
                            {horario.horario} · {horario.duracionMinutos} min
                          </Text>
                        </View>
                      </View>

                      <View style={estilos.divisorVertical} />

                      <View style={estilos.info}>
                        <CajaIcono
                          colorIcono={colors.textSecondary}
                          fondo={colors.divider}
                          icono={ICONOS.ubicacion}
                          radio={6.64}
                          tamano={29.9}
                          tamanoIcono={14.12}
                        />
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
                        <CajaIcono
                          colorIcono={colors.textSecondary}
                          fondo={colors.surfaceBadgeDeep}
                          icono={ICONOS.persona}
                          radio={radii.pill}
                          tamano={28.24}
                          tamanoIcono={14.12}
                        />
                        <View style={estilos.datosCoach}>
                          <Text style={estilos.etiquetaCoach}>ENTRENADOR</Text>
                          <Text style={estilos.nombreCoach}>
                            {instructorQuery.data?.instructor
                              ? `Coach ${instructorQuery.data.instructor}`
                              : 'A confirmar'}
                          </Text>
                        </View>
                      </View>

                      <Etiqueta
                        estilo={estilos.pildoraCupos}
                        estiloTexto={estilos.textoCupos}
                        icono={ICONOS.personasCupo}
                        tamanoIcono={9.97}
                        titulo={sesion.cupo === 1 ? '1 cupo' : `${sesion.cupo} cupos`}
                        tono="exito"
                      />
                    </View>
                  </View>

                  <View style={estilos.about}>
                    <Text style={estilos.tituloAbout}>SOBRE LA CLASE</Text>
                    <Text style={estilos.textoAbout}>
                      {sesion.clase.descripcion ?? 'La clase todavía no tiene una descripción.'}
                    </Text>
                  </View>
                </ContenedorContenido>

                <ContenedorContenido esAmplia={enDosColumnas} estilo={estilos.columnaLateral}>
                  <View
                    style={[
                      estilos.tarjetaConsejos,
                      enDosColumnas && estilos.tarjetaConsejosEscritorio,
                    ]}
                  >
                    {CONSEJOS.map((consejo) => (
                      <View
                        key={consejo.texto}
                        style={[estilos.consejo, enDosColumnas && estilos.consejoEscritorio]}
                      >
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
                </ContenedorContenido>
              </View>
            </>
          ) : (
            <View style={estilos.estado}>
              <Text style={estilos.tituloEstado}>Esta sesión ya no está disponible</Text>
              <Text style={estilos.textoEstado}>
                Puede haber comenzado o la clase ya no está activa.
              </Text>
              <Boton
                alPresionar={volver}
                estilo={estilos.reintentar}
                titulo="Volver a clases"
                variante="secundario"
              />
            </View>
          )}
        </ContenedorContenido>
      </ScrollView>

      {sesion && horario ? (
        <View
          style={[
            estilos.barraReserva,
            enWebAmplia && estilos.barraReservaWeb,
            { paddingBottom: insets.bottom + 20 },
          ]}
        >
          <ContenedorContenido esAmplia={enWebAmplia} estilo={estiloContenedor}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: yaReservada || reservarMutation.isPending }}
              disabled={yaReservada || reservarMutation.isPending}
              onPress={reservar}
              style={({ pressed }) => [
                estilos.botonReservar,
                enWebAmplia && estilos.botonReservarWeb,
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
          </ContenedorContenido>
        </View>
      ) : null}
      <AvisoModal alCerrar={aviso.cerrar} mensaje={aviso.mensaje} />
    </View>
  );
}

type ContenedorContenidoProps = {
  children: ReactNode;
  esAmplia: boolean;
  estilo?: StyleProp<ViewStyle>;
};

/** Envuelve en web amplia y deja el árbol móvil sin envoltorios. */
function ContenedorContenido({ children, esAmplia, estilo }: ContenedorContenidoProps) {
  if (!esAmplia) {
    return <>{children}</>;
  }

  return <View style={estilo}>{children}</View>;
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
  // Proporción 16:9 con tope: la foto se recorta en lugar de estirarse sobre 1080 px de ancho.
  // En móvil el ancho de la caja da 192 px, así que el `minHeight` conserva los 218 px del frame
  // y en escritorio los 1080 px a 16:9 darían 607 px, así que el `maxHeight` deja el hero en 380.
  hero: {
    aspectRatio: 16 / 9,
    justifyContent: 'space-between',
    maxHeight: 380,
    minHeight: 218,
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
    alignSelf: 'auto',
    paddingHorizontal: spacing.smPlus,
  },
  pildoraIntensidad: {
    alignSelf: 'auto',
    gap: 6,
    paddingHorizontal: spacing.smPlus,
    shadowColor: colors.action,
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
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
  // En web la caja centrada ya aporta el relleno horizontal de 24 px.
  detallesAmplia: {
    paddingHorizontal: 0,
    paddingTop: spacing.md,
  },
  // Grilla 7/5 del tablero 06: agenda y descripción a la izquierda, consejos a la derecha.
  detallesEnFila: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
  },
  columnaPrincipal: {
    flex: 7,
    gap: 11.63,
    minWidth: 0,
  },
  columnaLateral: {
    flex: 5,
    minWidth: 0,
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
    alignSelf: 'auto',
    gap: 4.98,
    paddingHorizontal: 9.97,
    paddingVertical: 3.32,
    shadowColor: colors.success,
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
  },
  textoCupos: {
    fontSize: 8.3,
    letterSpacing: 0.42,
    lineHeight: 11.63,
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
  // En la columna lateral del tablero 06 los consejos se apilan en vertical.
  tarjetaConsejosEscritorio: {
    flexDirection: 'column',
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
  // Apilados, cada consejo toma su alto natural en lugar de repartir el ancho.
  consejoEscritorio: {
    flexBasis: 'auto',
    flexGrow: 0,
    flexShrink: 0,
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
  // En web el relleno horizontal lo aporta la caja de contenido que envuelve al botón.
  barraReservaWeb: {
    paddingHorizontal: 0,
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
  botonReservarWeb: {
    alignSelf: 'center',
    maxWidth: 420,
    width: '100%',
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
