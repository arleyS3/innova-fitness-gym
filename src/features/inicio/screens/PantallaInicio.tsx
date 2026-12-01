import type { ComponentType, ReactNode } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Link, type Href } from 'expo-router';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Etiqueta } from '@/components/atoms/Etiqueta';
import { BarraSuperiorSocio } from '@/components/organisms/BarraSuperiorSocio';
import { Esqueleto } from '@/components/atoms/Esqueleto';
import { useUsuarioActual } from '@/features/autenticacion/hooks/useUsuarioActual';
import { useMembresiaActual, type Membresia } from '@/features/membresia';
import { useNotificaciones } from '@/features/notificaciones';
import { useProgresoPersonal } from '@/features/progreso/hooks/useProgresoPersonal';
import {
  colors,
  radii,
  spacing,
  typography,
  useDispositivoSocio,
  useEstiloContenidoSocio,
} from '@/theme';

import { EncabezadoConectado } from '@/features/perfil';
import {
  EsqueletoClasesReservadas,
  EsqueletoProximaClase,
  EsqueletoResumenActividad,
  EsqueletoValorMetrica,
} from '../components/EsqueletoInicio';
import type { DetalleSesion } from '../domain/DetalleSesion';
import { formatearDiaYHora, type ReservaResumen } from '../domain/resumenInicio';
import { useResumenInicio } from '../hooks/useResumenInicio';

/** El frame `28:986` deja 47 px entre el encabezado y la tarjeta de membresía. */
const ESPACIO_SUPERIOR_HERO = 47;

/**
 * Props que el `Pressable` acepta en la web.
 *
 * react-native-web convierte `href` en un `<a>` real, pero los tipos de React Native todavía no
 * declaran esa prop.
 */
type PropsPressableWeb = PressableProps & { children?: ReactNode; href?: Href };

/**
 * El `Pressable` con la prop web, sin cambiar el componente que se dibuja.
 *
 * El botón de avisos de la barra superior navega con esta prop. Envolverlo en un `Link asChild`
 * clonaba el `Pressable` y descartaba su estilo de función, así que en web el botón perdía su caja
 * de 44×44 y quedaba del tamaño del ícono. Con el `href` en el `Pressable`, el enlace es un `<a>`
 * que conserva el estilo, el borde y el estado presionado del botón.
 */
const PressableWeb = Pressable as unknown as ComponentType<PropsPressableWeb>;

/**
 * Inicio del socio según el frame `28:986`.
 *
 * Todas las cifras salen de las asistencias y reservas reales; cuando todavía no
 * hay datos se muestra el estado vacío correspondiente, nunca una cifra de ejemplo.
 */
export function PantallaInicio() {
  const { esTableta, esEscritorio } = useDispositivoSocio();
  const enWebAmplia = esTableta || esEscritorio;
  const estiloContenedor = useEstiloContenidoSocio();
  const usuarioQuery = useUsuarioActual();

  const membresiaQuery = useMembresiaActual();
  const membresia = membresiaQuery.data ?? null;
  const nombrePlan = membresia?.condiciones.nombre;

  const { resumen, cargando, error, reintentar, detalleSesion } = useResumenInicio();
  // Un pendiente no es un guion: las cifras quedan nulas y el esqueleto ocupa su hueco.
  const sesionesReservadas = cargando ? null : String(resumen.reservasDeLaSemana);

  const notificacionesQuery = useNotificaciones();
  const notificaciones = notificacionesQuery.data ?? [];
  const hayAvisosSinLeer = notificaciones.some((notificacion) => !notificacion.leida);
  const nombreVisible = usuarioQuery.data?.nombreVisible?.trim() ?? '';

  const contenido = [
    estilos.contenido,
    !enWebAmplia && estilos.contenidoMovil,
    { paddingTop: ESPACIO_SUPERIOR_HERO },
  ];

  if (esEscritorio) {
    return (
      <View style={estilos.pantalla}>
        <BarraSuperiorSocio
          acciones={
            <PressableWeb
              accessibilityLabel={
                hayAvisosSinLeer ? 'Notificaciones, tenés avisos sin leer' : 'Notificaciones'
              }
              accessibilityRole="link"
              href="/notificaciones"
              style={({ pressed }) => [
                estilosEscritorio.accionBarra,
                pressed && estilos.presionado,
              ]}
            >
              <Image
                accessible={false}
                resizeMode="contain"
                source={require('../../../../assets/icons/inicio/notifications.png')}
                style={[estilosEscritorio.iconoBarra, { tintColor: colors.textSecondary }]}
              />
              {hayAvisosSinLeer ? <View style={estilosEscritorio.puntoAviso} /> : null}
            </PressableWeb>
          }
          subtitulo="Tu resumen del gimnasio"
          titulo="Inicio"
        />

        <ScrollView
          contentContainerStyle={estilosEscritorio.contenido}
          showsVerticalScrollIndicator={false}
        >
          <View style={[estilos.contenedorContenido, estiloContenedor]}>
            <EstadoSesion
              alReintentar={() => {
                reintentar();
                if (usuarioQuery.isError) {
                  void usuarioQuery.refetch();
                }
              }}
              cargando={usuarioQuery.isPending}
              error={usuarioQuery.isError || error}
            />

            <Text accessibilityRole="header" style={estilosEscritorio.saludo}>
              {obtenerSaludo()}
              {nombreVisible ? `, ${nombreVisible}` : ''}
            </Text>
            {cargando ? (
              <View style={estilosEscritorio.resumenSesion}>
                <EsqueletoResumenActividad />
              </View>
            ) : (
              <Text style={estilosEscritorio.resumenSesion}>
                {`Llevás ${resumen.asistenciasDelMes} asistencias este mes y una racha de ${resumen.rachaSemanas} semanas.`}
              </Text>
            )}

            <View style={estilosEscritorio.grilla}>
              <View style={estilosEscritorio.columnaPrincipal}>
                <View style={estilos.seccionClase}>
                  <View style={estilos.cabeceraSeccion}>
                    <Text style={estilos.tituloSeccion}>TU PRÓXIMA CLASE</Text>
                    <Link href="/reservas" asChild>
                      <Pressable
                        accessibilityRole="link"
                        style={({ pressed }) => [
                          estilos.enlaceAgenda,
                          pressed && estilos.presionado,
                        ]}
                      >
                        <Text style={estilos.textoEnlaceAgenda}>Ver agenda</Text>
                      </Pressable>
                    </Link>
                  </View>

                  {resumen.proximaClase ? (
                    <TarjetaProximaClase detalle={detalleSesion} reserva={resumen.proximaClase} />
                  ) : cargando ? (
                    <EsqueletoProximaClase />
                  ) : (
                    <TarjetaClaseVacia />
                  )}
                </View>

                <View style={estilos.seccionMetricas}>
                  <Link href="/asistencias" asChild>
                    <Pressable
                      accessibilityLabel={`Asistencias de este mes: ${cargando ? 'cargando' : resumen.asistenciasDelMes}. Ver historial de asistencias`}
                      accessibilityRole="link"
                      style={({ pressed }) => [
                        estilos.enlaceTarjetaAmplia,
                        pressed && estilos.presionado,
                      ]}
                    >
                      <TarjetaMetrica
                        etiqueta="ASISTENCIAS"
                        icono={require('../../../../assets/icons/inicio/attendance.png')}
                        periodo="MES"
                        subtitulo="este mes"
                        valor={cargando ? null : String(resumen.asistenciasDelMes)}
                      />
                    </Pressable>
                  </Link>
                  <View style={estilos.enlaceTarjetaAmplia}>
                    <TarjetaMetrica
                      etiqueta="RACHA"
                      icono={require('../../../../assets/icons/inicio/streak.png')}
                      periodo="RACHA"
                      subtitulo="semanas"
                      valor={cargando ? null : String(resumen.rachaSemanas)}
                    />
                  </View>
                </View>
              </View>

              <View style={estilosEscritorio.lateral}>
                <TarjetaMembresiaOro
                  cargando={membresiaQuery.isPending}
                  membresia={membresia}
                  nombrePlan={nombrePlan}
                />
                <TarjetaPase />
                <TarjetaPeso />
                <TarjetaAvisos avisos={notificaciones} cargando={notificacionesQuery.isPending} />
              </View>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={estilos.pantalla}>
      <EncabezadoConectado />

      <ScrollView contentContainerStyle={contenido} showsVerticalScrollIndicator={false}>
        <ContenedorContenido esAmplia={enWebAmplia} estilo={estiloContenedor}>
          <EstadoSesion
            alReintentar={() => {
              reintentar();
              if (usuarioQuery.isError) {
                void usuarioQuery.refetch();
              }
            }}
            cargando={usuarioQuery.isPending}
            error={usuarioQuery.isError || error}
          />

          <TarjetaMembresia
            cargando={membresiaQuery.isPending}
            clasesReservadas={sesionesReservadas}
            membresia={membresia}
            nombrePlan={nombrePlan}
          />

          <View style={[estilos.seccionMetricas, enWebAmplia && estilos.seccionMetricasAmplia]}>
            <Link href="/asistencias" asChild>
              <Pressable
                accessibilityLabel={`Asistencias de este mes: ${cargando ? 'cargando' : resumen.asistenciasDelMes}. Ver historial de asistencias`}
                accessibilityRole="link"
                style={({ pressed }) => [
                  enWebAmplia ? estilos.enlaceTarjetaAmplia : estilos.enlaceTarjeta,
                  pressed && estilos.presionado,
                ]}
              >
                <TarjetaMetrica
                  etiqueta="ASISTENCIAS"
                  icono={require('../../../../assets/icons/inicio/attendance.png')}
                  periodo="MES"
                  subtitulo="este mes"
                  valor={cargando ? null : String(resumen.asistenciasDelMes)}
                />
              </Pressable>
            </Link>
            <View style={enWebAmplia ? estilos.enlaceTarjetaAmplia : estilos.enlaceTarjeta}>
              <TarjetaMetrica
                etiqueta="RACHA"
                icono={require('../../../../assets/icons/inicio/streak.png')}
                periodo="RACHA"
                subtitulo="semanas"
                valor={cargando ? null : String(resumen.rachaSemanas)}
              />
            </View>
          </View>

          <View style={estilos.seccionClase}>
            <View style={estilos.cabeceraSeccion}>
              <Text style={estilos.tituloSeccion}>TU PRÓXIMA CLASE</Text>
              <Link href="/reservas" asChild>
                <Pressable
                  accessibilityRole="link"
                  style={({ pressed }) => [estilos.enlaceAgenda, pressed && estilos.presionado]}
                >
                  <Text style={estilos.textoEnlaceAgenda}>Ver agenda</Text>
                </Pressable>
              </Link>
            </View>

            {resumen.proximaClase ? (
              <TarjetaProximaClase detalle={detalleSesion} reserva={resumen.proximaClase} />
            ) : cargando ? (
              <EsqueletoProximaClase />
            ) : (
              <TarjetaClaseVacia />
            )}
          </View>
        </ContenedorContenido>
      </ScrollView>
    </View>
  );
}

type ContenedorContenidoProps = {
  children: ReactNode;
  esAmplia: boolean;
  estilo?: StyleProp<ViewStyle>;
};

/** Centra el contenido en web amplia y deja el árbol móvil sin envoltorios. */
function ContenedorContenido({ children, esAmplia, estilo }: ContenedorContenidoProps) {
  if (!esAmplia) {
    return <>{children}</>;
  }

  return <View style={[estilos.contenedorContenido, estilo]}>{children}</View>;
}

type TarjetaMembresiaProps = {
  membresia: Membresia | null;
  nombrePlan?: string;
  /** Clases reservadas de la semana; `null` mientras el resumen está pendiente. */
  clasesReservadas: string | null;
  cargando: boolean;
};

/** Tarjeta hero: plan, vencimiento y reservas de la semana. */
function TarjetaMembresia({
  membresia,
  nombrePlan,
  clasesReservadas,
  cargando,
}: TarjetaMembresiaProps) {
  const insignia = obtenerInsigniaMembresia(membresia);
  const vencimiento = membresia ? formatearFechaCorta(membresia.fechaFin) : null;

  return (
    <View style={estilos.tarjetaMembresia}>
      <View pointerEvents="none" style={estilos.capaGradiente}>
        <Svg height="100%" width="100%">
          <Defs>
            <LinearGradient id="gradienteMembresia" x1="0" x2="0.35" y1="0" y2="1">
              <Stop offset="0" stopColor={colors.selection} />
              <Stop offset="0.5" stopColor={colors.actionGradientMid} />
              <Stop offset="1" stopColor={colors.action} />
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
          <Etiqueta
            colorFondo={colors.surfaceChipStrong}
            colorIcono={insignia.color}
            colorTexto={insignia.color}
            estilo={estilos.insigniaEstado}
            estiloTexto={estilos.textoInsignia}
            icono={require('../../../../assets/icons/inicio/status-check.png')}
            tamanoIcono={11.67}
            titulo={insignia.texto}
          />
        ) : null}
      </View>

      <View style={estilos.bloquePlan}>
        <Text style={estilos.tituloMembresia}>{nombrePlan ?? 'Tu plan'}</Text>
        <Text style={estilos.descripcionMembresia}>
          {vencimiento
            ? `Vence ${vencimiento}`
            : cargando
              ? 'Consultando tu membresía…'
              : 'Datos de membresía pendientes.'}
        </Text>
      </View>

      <View style={estilos.divisorMembresia} />

      <View style={estilos.filaReservas}>
        <View style={estilos.cajaIconoReservas}>
          <Image
            accessible={false}
            resizeMode="contain"
            source={require('../../../../assets/icons/inicio/reserved-counter.png')}
            style={estilos.iconoReservas}
          />
        </View>
        {clasesReservadas === null ? (
          <EsqueletoClasesReservadas />
        ) : (
          <Text style={estilos.textoReservas}>
            {`${clasesReservadas} ${clasesReservadas === '1' ? 'clase reservada' : 'clases reservadas'} esta semana`}
          </Text>
        )}
      </View>
    </View>
  );
}

type TarjetaMetricaProps = {
  etiqueta: string;
  icono: number;
  periodo: string;
  subtitulo: string;
  /** Cifra de la tarjeta; `null` mientras el resumen está pendiente. */
  valor: string | null;
};

/** Tarjeta de cifra del bento de métricas. */
function TarjetaMetrica({ etiqueta, icono, periodo, subtitulo, valor }: TarjetaMetricaProps) {
  return (
    <View style={estilos.tarjetaMetrica}>
      <View style={estilos.filaMetrica}>
        <View style={estilos.fondoIconoMetrica}>
          <Image
            accessible={false}
            resizeMode="contain"
            source={icono}
            style={[estilos.iconoMetrica, { tintColor: colors.textSecondary }]}
          />
        </View>
        <View style={estilos.insigniaPeriodo}>
          <Text style={estilos.textoPeriodo}>{periodo}</Text>
        </View>
      </View>
      <View style={estilos.bloqueMetrica}>
        {valor === null ? (
          <EsqueletoValorMetrica etiqueta={`Cargando ${etiqueta.toLowerCase()}`} />
        ) : (
          <Text style={estilos.valorMetrica}>{valor}</Text>
        )}
        <Text style={estilos.etiquetaMetrica}>{etiqueta}</Text>
        <Text style={estilos.subtituloMetrica}>{subtitulo}</Text>
      </View>
    </View>
  );
}

type TarjetaProximaClaseProps = {
  reserva: ReservaResumen;
  detalle: DetalleSesion | null;
};

/** Próxima clase reservada, con día, hora, instructor y sala. */
function TarjetaProximaClase({ reserva, detalle }: TarjetaProximaClaseProps) {
  const inicio = reserva.inicio;

  if (!inicio) {
    return null;
  }

  const { dia, hora } = formatearDiaYHora(inicio);
  const nombreClase = reserva.nombreClase ?? 'Clase reservada';
  const detalles = [
    detalle?.instructor ? `Coach ${detalle.instructor}` : null,
    detalle?.sala ?? null,
  ].filter(Boolean);
  const subtitulo = detalles.length > 0 ? detalles.join(' • ') : 'Sesión reservada';

  return (
    <Link href={{ pathname: '/clase/[sesionId]', params: { sesionId: reserva.sesionId } }} asChild>
      <Pressable accessibilityLabel={`${nombreClase}, ${dia} ${hora}. ${subtitulo}`}>
        {({ pressed }) => (
          <View style={[estilos.tarjetaClase, pressed && estilos.presionado]}>
            <View style={estilos.insigniaClase}>
              <Text style={estilos.diaClase}>{dia}</Text>
              <Text style={estilos.horaClase}>{hora}</Text>
            </View>
            <View style={estilos.detalleClase}>
              <View style={estilos.filaNombreClase}>
                <Text numberOfLines={1} style={estilos.nombreClase}>
                  {nombreClase}
                </Text>
                <View accessible={false} style={estilos.puntoClase} />
              </View>
              <Text numberOfLines={1} style={estilos.subtituloClase}>
                {subtitulo}
              </Text>
            </View>
            <Image
              accessible={false}
              resizeMode="contain"
              source={require('../../../../assets/icons/inicio/chevron.png')}
              style={estilos.chevronClase}
            />
          </View>
        )}
      </Pressable>
    </Link>
  );
}

/** Formato `dd/MM/yyyy`, como se anuncia el vencimiento en el frame. */
function formatearFechaCorta(fecha: string): string {
  const partes = fecha.slice(0, 10).split('-');

  return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : fecha;
}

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

const estilos = StyleSheet.create({
  pantalla: {
    backgroundColor: colors.background,
    flex: 1,
  },
  presionado: {
    opacity: 0.72,
  },
  contenido: {
    gap: 20,
    paddingBottom: spacing.xl,
  },
  // En móvil la lista conserva su relleno; en web lo aporta la caja centrada.
  contenidoMovil: {
    paddingHorizontal: spacing.lg,
  },
  contenedorContenido: {
    gap: 20,
  },
  estadoSesion: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBar,
    borderRadius: radii.md,
    flexDirection: 'row',
    gap: spacing.smPlus,
    padding: spacing.md,
  },
  textoEstadoSesion: {
    color: colors.textSecondary,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    lineHeight: 20,
  },
  errorSesion: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBar,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.danger,
    flexDirection: 'row',
    gap: spacing.smPlus,
    padding: spacing.md,
  },
  contenidoError: {
    flex: 1,
    gap: spacing.xs,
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
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.sm,
  },
  textoReintentar: {
    color: colors.supportBlue,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
  },
  tarjetaMembresia: {
    borderRadius: radii.lg,
    elevation: 6,
    overflow: 'hidden',
    padding: 20,
    shadowColor: colors.shadow,
    shadowOffset: { height: 12, width: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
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
  },
  etiquetaMembresia: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 13,
    letterSpacing: 0.65,
    lineHeight: 20,
  },
  insigniaEstado: {
    alignSelf: 'auto',
    gap: 6,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: spacing.xs,
  },
  textoInsignia: {
    fontSize: 12,
    letterSpacing: 0.3,
    lineHeight: 16,
  },
  bloquePlan: {
    gap: spacing.xs,
    marginTop: spacing.md,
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
  },
  divisorMembresia: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    height: StyleSheet.hairlineWidth,
    marginTop: spacing.md,
  },
  filaReservas: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginTop: spacing.md,
    paddingTop: 2,
  },
  cajaIconoReservas: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: radii.sm,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  iconoReservas: {
    height: 15,
    tintColor: colors.surfaceLight,
    width: 13.67,
  },
  textoReservas: {
    color: colors.surfaceLight,
    flexShrink: 1,
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 14,
    lineHeight: 20,
  },
  seccionMetricas: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  seccionMetricasAmplia: {
    flexWrap: 'wrap',
  },
  enlaceTarjeta: {
    flex: 1,
  },
  enlaceTarjetaAmplia: {
    // Las dos métricas del socio se reparten la fila completa: dos mitades menos el hueco.
    flexBasis: '48%',
    flexGrow: 1,
    flexShrink: 1,
  },
  tarjetaMetrica: {
    backgroundColor: colors.surfaceBar,
    borderRadius: radii.md,
    elevation: 4,
    overflow: 'hidden',
    padding: spacing.md,
    shadowColor: colors.shadow,
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
  },
  filaMetrica: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.smPlus,
  },
  fondoIconoMetrica: {
    alignItems: 'center',
    backgroundColor: colors.divider,
    borderRadius: radii.sm,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  iconoMetrica: {
    height: 16,
    width: 13.33,
  },
  insigniaPeriodo: {
    backgroundColor: colors.surfaceOverlay,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  textoPeriodo: {
    color: colors.textMuted,
    fontFamily: 'Outfit_400Regular',
    fontSize: 10,
    letterSpacing: 0.5,
    lineHeight: 20,
  },
  bloqueMetrica: {
    gap: 2,
  },
  valorMetrica: {
    color: colors.surfaceLight,
    fontFamily: 'Outfit_700Bold',
    fontSize: 36,
    letterSpacing: -0.9,
    lineHeight: 36,
  },
  etiquetaMetrica: {
    color: colors.textMuted,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    letterSpacing: 1,
    lineHeight: 20,
    paddingTop: 2,
  },
  subtituloMetrica: {
    color: colors.textMuted,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    lineHeight: 20,
  },
  seccionClase: {
    paddingTop: spacing.xs,
  },
  cabeceraSeccion: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.smPlus,
  },
  tituloSeccion: {
    color: colors.surfaceLight,
    flexShrink: 1,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 22,
    letterSpacing: 0.55,
    lineHeight: 30,
  },
  enlaceAgenda: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingLeft: spacing.sm,
  },
  textoEnlaceAgenda: {
    color: colors.supportBlue,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    lineHeight: 16,
  },
  tarjetaClase: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBar,
    borderRadius: radii.md,
    elevation: 4,
    flexDirection: 'row',
    flexWrap: 'nowrap',
    overflow: 'hidden',
    padding: spacing.md,
    shadowColor: colors.shadow,
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
  },
  insigniaClase: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBadge,
    borderRadius: radii.smPlus,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  diaClase: {
    color: colors.textMuted,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    letterSpacing: 0.65,
    lineHeight: 13,
    marginBottom: spacing.xs,
  },
  horaClase: {
    color: colors.surfaceLight,
    fontFamily: 'Outfit_700Bold',
    fontSize: 18,
    letterSpacing: -0.45,
    lineHeight: 18,
  },
  detalleClase: {
    flex: 1,
    flexShrink: 1,
    gap: 2,
    minWidth: 0,
    paddingLeft: spacing.md,
  },
  filaNombreClase: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  nombreClase: {
    color: colors.surfaceLight,
    flexShrink: 1,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 16,
    letterSpacing: -0.4,
    lineHeight: 24,
    textTransform: 'uppercase',
  },
  puntoClase: {
    backgroundColor: colors.successBright,
    borderRadius: radii.pill,
    height: 6,
    width: 6,
  },
  subtituloClase: {
    color: colors.textMuted,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
  },
  marcaClase: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBadge,
    borderRadius: radii.smPlus,
    height: 55,
    justifyContent: 'center',
    width: 55,
  },
  iconoMarcaClase: {
    height: 15,
    tintColor: colors.textMuted,
    width: 13.67,
  },
  tituloVacio: {
    color: colors.surfaceLight,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 15,
    lineHeight: 22,
  },
  descripcionVacia: {
    color: colors.textMuted,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
  },
  chevronClase: {
    alignSelf: 'center',
    flexShrink: 0,
    height: 12,
    marginLeft: spacing.sm,
    tintColor: colors.textMuted,
    width: 8,
  },
});

/** Props del estado de sesión de la pantalla. */
type EstadoSesionProps = {
  cargando: boolean;
  error: boolean;
  alReintentar: () => void;
};

/**
 * Avisos de carga y de error de la sesión.
 *
 * Los dos estados viven en un solo lugar porque el móvil y el escritorio muestran la misma
 * información mientras no hay datos.
 */
function EstadoSesion({ cargando, error, alReintentar }: EstadoSesionProps) {
  return (
    <>
      {cargando ? (
        <View accessibilityLiveRegion="polite" style={estilos.estadoSesion}>
          <Esqueleto altoFila={44} etiqueta="Cargando tu cuenta" filas={2} />
        </View>
      ) : null}

      {error ? (
        <View
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
          style={estilos.errorSesion}
        >
          <View style={estilos.contenidoError}>
            <Text style={estilos.tituloError}>No pudimos cargar tu resumen</Text>
            <Text style={estilos.textoError}>
              Tus datos del gimnasio no están disponibles por ahora.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={alReintentar}
            style={({ pressed }) => [estilos.botonReintentar, pressed && estilos.presionado]}
          >
            <Text style={estilos.textoReintentar}>Reintentar</Text>
          </Pressable>
        </View>
      ) : null}
    </>
  );
}

/** Estado vacío de la próxima clase, compartido por móvil y escritorio. */
function TarjetaClaseVacia() {
  return (
    <View style={estilos.tarjetaClase}>
      <View style={estilos.marcaClase}>
        <Image
          accessible={false}
          resizeMode="contain"
          source={require('../../../../assets/icons/inicio/reserved-counter.png')}
          style={estilos.iconoMarcaClase}
        />
      </View>
      <View style={estilos.detalleClase}>
        <Text style={estilos.tituloVacio}>Tu agenda aparecerá aquí</Text>
        <Text style={estilos.descripcionVacia}>
          Reservá una clase para verla acá con su horario y sala.
        </Text>
      </View>
    </View>
  );
}

/** Props de la tarjeta de membresía del lateral. */
type TarjetaMembresiaOroProps = {
  membresia: Membresia | null;
  nombrePlan?: string;
  cargando: boolean;
};

/**
 * Membresía del socio en la columna lateral del Inicio de escritorio.
 *
 * Usa el mismo estado y la misma fecha que la tarjeta del móvil; el oro sólo aparece cuando
 * hay plan, porque es el acento de membresía del sistema.
 */
function TarjetaMembresiaOro({ membresia, nombrePlan, cargando }: TarjetaMembresiaOroProps) {
  const insignia = obtenerInsigniaMembresia(membresia);
  const vencimiento = membresia ? formatearFechaCorta(membresia.fechaFin) : null;

  return (
    <View style={estilosEscritorio.tarjetaOro}>
      <View style={estilosEscritorio.filaCabecera}>
        <Text style={estilosEscritorio.etiqueta}>MEMBRESÍA</Text>
        {insignia ? (
          <Etiqueta
            colorFondo={colors.surfaceChipStrong}
            colorIcono={insignia.color}
            colorTexto={insignia.color}
            estilo={estilos.insigniaEstado}
            estiloTexto={estilos.textoInsignia}
            icono={require('../../../../assets/icons/inicio/status-check.png')}
            tamanoIcono={11.67}
            titulo={insignia.texto}
          />
        ) : null}
      </View>

      <Text style={estilosEscritorio.plan}>{nombrePlan ?? 'Tu plan'}</Text>
      <Text style={estilosEscritorio.detalle}>
        {vencimiento
          ? `Vence ${vencimiento}`
          : cargando
            ? 'Consultando tu membresía…'
            : 'Datos de membresía pendientes.'}
      </Text>
      {membresia ? (
        <Text style={estilosEscritorio.dias}>{membresia.diasRestantes} días restantes</Text>
      ) : null}

      <Link href="/membresia" asChild>
        <Pressable
          accessibilityRole="link"
          style={({ pressed }) => [estilosEscritorio.enlace, pressed && estilos.presionado]}
        >
          <Text style={estilosEscritorio.textoEnlace}>Ver mi membresía</Text>
        </Pressable>
      </Link>
    </View>
  );
}

/**
 * Tarjeta del pase de acceso.
 *
 * Sólo enlaza a la pantalla que emite el código; el Inicio no muestra ni genera el pase.
 */
function TarjetaPase() {
  return (
    <View style={estilosEscritorio.tarjeta}>
      <Text style={estilosEscritorio.etiqueta}>PASE DE ACCESO</Text>
      <View style={estilosEscritorio.filaPase}>
        <Image
          accessible={false}
          resizeMode="contain"
          source={require('../../../../assets/icons/inicio/qr.png')}
          style={[estilosEscritorio.iconoPase, { tintColor: colors.textSecondary }]}
        />
        <View style={estilosEscritorio.textoPase}>
          <Text style={estilosEscritorio.detalle}>Mostralo en recepción</Text>
          <Link href="/acceso-qr" asChild>
            <Pressable
              accessibilityRole="link"
              style={({ pressed }) => [estilosEscritorio.enlace, pressed && estilos.presionado]}
            >
              <Text style={estilosEscritorio.textoEnlace}>Abrir pase</Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </View>
  );
}

/**
 * Peso actual del socio en la columna lateral del Inicio.
 *
 * Reutiliza la consulta de Progreso (misma clave de caché), así que no agrega carga al abrir
 * el Inicio y el enlace lleva directo al apartado donde se registra una medición nueva.
 */
function TarjetaPeso() {
  const progresoQuery = useProgresoPersonal();
  const mediciones = progresoQuery.data?.medicionesPeso ?? [];
  const ultima =
    mediciones[mediciones.length - 1] ?? progresoQuery.data?.primeraMedicionPeso ?? null;

  return (
    <View style={estilosEscritorio.tarjeta}>
      <Text style={estilosEscritorio.etiqueta}>PESO ACTUAL</Text>
      <Text style={estilosEscritorio.plan}>
        {ultima ? `${ultima.pesoKg.toFixed(1).replace('.', ',')} kg` : 'Sin mediciones'}
      </Text>
      <Text style={estilosEscritorio.detalle}>
        {progresoQuery.isPending
          ? 'Consultando tus mediciones…'
          : ultima
            ? `Medido el ${formatearFechaCorta(ultima.medidoEn)}`
            : 'Registrá tu primera medición para empezar la gráfica.'}
      </Text>
      <Link href="/progreso" asChild>
        <Pressable
          accessibilityRole="link"
          style={({ pressed }) => [estilosEscritorio.enlace, pressed && estilos.presionado]}
        >
          <Text style={estilosEscritorio.textoEnlace}>Registrar o ver progreso</Text>
        </Pressable>
      </Link>
    </View>
  );
}

/** Aviso mínimo que consume la tarjeta lateral. */
type AvisoResumen = {
  id: string;
  titulo: string;
  leida: boolean;
};

/** Props de la tarjeta de avisos. */
type TarjetaAvisosProps = {
  avisos: readonly AvisoResumen[];
  cargando: boolean;
};

/** Últimos dos avisos del centro de notificaciones. */
function TarjetaAvisos({ avisos, cargando }: TarjetaAvisosProps) {
  const recientes = avisos.slice(0, 2);

  return (
    <View style={estilosEscritorio.tarjeta}>
      <View style={estilosEscritorio.filaCabecera}>
        <Text style={estilosEscritorio.etiqueta}>AVISOS RECIENTES</Text>
        <Link href="/notificaciones" asChild>
          <Pressable
            accessibilityRole="link"
            style={({ pressed }) => [estilosEscritorio.enlace, pressed && estilos.presionado]}
          >
            <Text style={estilosEscritorio.textoEnlace}>Ver todos</Text>
          </Pressable>
        </Link>
      </View>

      {cargando ? <Text style={estilosEscritorio.detalle}>Consultando tus avisos…</Text> : null}

      {!cargando && recientes.length === 0 ? (
        <Text style={estilosEscritorio.detalle}>No tenés avisos por ahora.</Text>
      ) : null}

      {recientes.map((aviso) => (
        <View key={aviso.id} style={estilosEscritorio.aviso}>
          <View
            style={[estilosEscritorio.puntoAviso, aviso.leida && estilosEscritorio.puntoLeido]}
          />
          <Text numberOfLines={2} style={estilosEscritorio.textoAviso}>
            {aviso.titulo}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Saludo según la hora local.
 *
 * @returns El saludo que abre el Inicio de escritorio.
 */
function obtenerSaludo(): string {
  const hora = new Date().getHours();

  if (hora < 12) {
    return 'Buenos días';
  }

  if (hora < 20) {
    return 'Buenas tardes';
  }

  return 'Buenas noches';
}

/** Estilos exclusivos del Inicio de escritorio, para no tocar la composición móvil. */
const estilosEscritorio = StyleSheet.create({
  contenido: {
    paddingBottom: spacing.xxl,
    paddingTop: spacing.lg,
  },
  accionBarra: {
    alignItems: 'center',
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  iconoBarra: {
    height: 18,
    width: 18,
  },
  saludo: {
    ...typography.title,
    color: colors.text,
  },
  resumenSesion: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
    marginTop: spacing.xs,
  },
  grilla: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.lg,
  },
  columnaPrincipal: {
    flex: 1,
    gap: spacing.lg,
    minWidth: 0,
  },
  lateral: {
    gap: spacing.md,
    width: 340,
  },
  tarjeta: {
    backgroundColor: colors.surface,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.md,
  },
  tarjetaOro: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.gold,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.md,
  },
  filaCabecera: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  etiqueta: {
    ...typography.label,
    color: colors.textMuted,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  plan: {
    ...typography.subtitle,
    color: colors.gold,
  },
  detalle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  dias: {
    ...typography.body,
    color: colors.gold,
    fontWeight: '600',
  },
  filaPase: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.smPlus,
  },
  iconoPase: {
    height: 34,
    width: 34,
  },
  textoPase: {
    flex: 1,
    gap: spacing.xs,
    minWidth: 0,
  },
  enlace: {
    alignItems: 'flex-start',
    justifyContent: 'center',
    minHeight: 44,
  },
  textoEnlace: {
    ...typography.label,
    color: colors.supportBlue,
    fontWeight: '600',
  },
  aviso: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  textoAviso: {
    ...typography.body,
    color: colors.text,
    flex: 1,
  },
  puntoAviso: {
    backgroundColor: colors.successBright,
    borderRadius: radii.pill,
    height: 7,
    marginTop: 7,
    width: 7,
  },
  puntoLeido: {
    backgroundColor: colors.divider,
  },
});
