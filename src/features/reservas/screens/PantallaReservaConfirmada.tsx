import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Etiqueta } from '@/components/atoms/Etiqueta';
import { AvisoModal, useMensajeModal } from '@/components/organisms/ModalDialogo';
import { useUsuarioActual } from '@/features/autenticacion/hooks/useUsuarioActual';
import {
  colors,
  fontFamily,
  radii,
  spacing,
  useDispositivoSocio,
  useEstiloContenidoSocio,
} from '@/theme';

import { agregarClaseAlCalendario } from '../calendar/agregarClaseAlCalendario';
import { formatearSesionEnLima } from '../../clases/domain/filtrarSesionesPorFecha';
import { esSesionIdValido, useDetalleSesion } from '../../clases/hooks/useDetalleSesion';
import { useDetalleSesionInstructor } from '../../clases/hooks/useDetalleSesionInstructor';
import { usePoliticaCancelacion } from '../hooks/usePoliticaCancelacion';

/** Medidas del frame `89:3313`, que está a escala real (390 × 844). */
const ALTO_ACCIONES = 144;
const ESPACIO_SOBRE_CONTENIDO = 47;

const ICONOS = {
  volver: require('../../../../assets/icons/clase-detalle/volver.png'),
  check: require('../../../../assets/icons/reserva-confirmada/check.png'),
  calendarioMas: require('../../../../assets/icons/reserva-confirmada/calendario-mas.png'),
  lista: require('../../../../assets/icons/reserva-confirmada/lista.png'),
  info: require('../../../../assets/icons/reserva-confirmada/info.png'),
  reloj: require('../../../../assets/icons/reserva-confirmada/reloj.png'),
  temporizador: require('../../../../assets/icons/reserva-confirmada/temporizador.png'),
  ubicacion: require('../../../../assets/icons/clase-detalle/ubicacion.png'),
  persona: require('../../../../assets/icons/clase-detalle/persona.png'),
};

const ZONA_HORARIA = 'America/Lima';

const FORMATO_DIA = new Intl.DateTimeFormat('es-PE', { timeZone: ZONA_HORARIA, weekday: 'short' });
const FORMATO_NUMERO = new Intl.DateTimeFormat('es-PE', { day: '2-digit', timeZone: ZONA_HORARIA });
const FORMATO_MES = new Intl.DateTimeFormat('es-PE', { month: 'short', timeZone: ZONA_HORARIA });

/** Confirmación de la reserva recién creada, según el frame `89:3313`. */
export function PantallaReservaConfirmada() {
  const { sesionId: parametroSesion } = useLocalSearchParams<{ sesionId?: string | string[] }>();
  const sesionId =
    typeof parametroSesion === 'string' && esSesionIdValido(parametroSesion)
      ? parametroSesion
      : undefined;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { esEscritorio, esTableta } = useDispositivoSocio();
  const enWebAmplia = esTableta || esEscritorio;
  const detalleQuery = useDetalleSesion(sesionId);
  const instructorQuery = useDetalleSesionInstructor(sesionId);
  const usuarioQuery = useUsuarioActual();
  const politicaQuery = usePoliticaCancelacion();
  const [agregando, setAgregando] = useState(false);
  const aviso = useMensajeModal();
  const anchoContenido = useEstiloContenidoSocio();

  const sesion = detalleQuery.data;
  const horario = sesion ? formatearSesionEnLima(sesion.inicio, sesion.fin) : null;
  const nombre = usuarioQuery.data?.nombreVisible?.trim().split(/\s+/)[0];
  const sala = instructorQuery.data?.sala ?? null;
  const instructor = instructorQuery.data?.instructor ?? null;
  const horasCancelacion = politicaQuery.data ?? null;
  const notaCancelacion =
    horasCancelacion === null
      ? 'Consulta la política de cancelación en el gimnasio.'
      : `Puedes cancelar sin cargo hasta ${horasCancelacion} ${
          horasCancelacion === 1 ? 'hora' : 'horas'
        } antes.`;

  function volver() {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/(socio)/(tabs)/clases');
  }

  async function agregarAlCalendario() {
    if (!sesion || agregando) {
      return;
    }

    setAgregando(true);

    try {
      const resultado = await agregarClaseAlCalendario({
        clase: { nombre: sesion.clase.nombre },
        fin: sesion.fin,
        inicio: sesion.inicio,
        instructor,
        sala,
      });

      if (resultado === 'agregado') {
        aviso.mostrar({
          mensaje: 'La clase quedó agendada en tu calendario.',
          titulo: 'Agregado',
          tono: 'exito',
        });
      } else if (resultado === 'sin-permiso') {
        aviso.mostrar({
          mensaje: 'Habilita el acceso al calendario para agregar tus clases reservadas.',
          titulo: 'Permiso necesario',
          tono: 'error',
        });
      } else if (resultado === 'sin-calendario') {
        aviso.mostrar({
          mensaje: 'No encontramos un calendario editable en este dispositivo.',
          titulo: 'Sin calendario',
          tono: 'error',
        });
      } else {
        aviso.mostrar({
          mensaje: 'Esta clase no tiene un horario completo para agendar.',
          titulo: 'No se pudo agregar',
          tono: 'error',
        });
      }
    } catch {
      aviso.mostrar({
        mensaje: 'Tu calendario no está disponible en este dispositivo.',
        titulo: 'No se pudo agregar',
        tono: 'error',
      });
    } finally {
      setAgregando(false);
    }
  }

  const dia = sesion ? FORMATO_DIA.format(new Date(sesion.inicio)) : '';
  const numero = sesion ? FORMATO_NUMERO.format(new Date(sesion.inicio)) : '';
  const mes = sesion ? FORMATO_MES.format(new Date(sesion.inicio)) : '';
  const mayusculas = (texto: string) => texto.replace(/\.$/, '').toLocaleUpperCase('es-PE');

  return (
    <View style={estilos.pantalla}>
      <View style={[estilos.encabezado, { paddingTop: insets.top }]}>
        <Pressable
          accessibilityLabel="Volver"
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
          RESERVA CONFIRMADA
        </Text>
        <View style={estilos.espaciadorEncabezado} />
      </View>

      <ScrollView
        contentContainerStyle={[
          anchoContenido,
          enWebAmplia && estilos.cajaSinRelleno,
          {
            paddingBottom: ALTO_ACCIONES + insets.bottom + spacing.smPlus,
            paddingTop: ESPACIO_SOBRE_CONTENIDO,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            estilos.contenido,
            enWebAmplia && estilos.contenidoWeb,
            esEscritorio && estilos.contenidoEnFila,
          ]}
        >
          <View style={[estilos.mensajeExito, esEscritorio && estilos.columnaEnFila]}>
            <View style={estilos.halo}>
              <View style={estilos.insignia}>
                <Image
                  accessible={false}
                  resizeMode="contain"
                  source={ICONOS.check}
                  style={estilos.iconoCheck}
                />
              </View>
            </View>
            <Text style={estilos.tituloExito}>
              {nombre ? `¡TODO LISTO, ${mayusculas(nombre)}!` : '¡TODO LISTO!'}
            </Text>
            <Text style={estilos.subtituloExito}>
              Tu lugar está reservado. Te esperamos con toda la energía para entrenar.
            </Text>
          </View>

          {detalleQuery.isPending ? (
            <View
              accessibilityLabel="Cargando los datos de la reserva"
              accessibilityLiveRegion="polite"
              style={[estilos.estadoTicket, esEscritorio && estilos.columnaEnFila]}
            >
              <ActivityIndicator color={colors.supportBlue} size="small" />
              <Text style={estilos.textoEstadoTicket}>Cargando tu reserva…</Text>
            </View>
          ) : sesion && horario ? (
            <View style={[estilos.ticket, esEscritorio && estilos.columnaEnFila]}>
              <View style={estilos.cabeceraTicket}>
                <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                  <Svg height="100%" width="100%">
                    <Defs>
                      <LinearGradient id="degradadoTicket" x1="0" x2="1" y1="0" y2="0">
                        <Stop offset="0" stopColor={colors.selection} />
                        <Stop offset="1" stopColor={colors.action} />
                      </LinearGradient>
                    </Defs>
                    <Rect fill="url(#degradadoTicket)" height="100%" width="100%" />
                  </Svg>
                </View>
                <Text numberOfLines={2} style={estilos.nombreClase}>
                  {sesion.clase.nombre.toLocaleUpperCase('es-PE')}
                </Text>
                <Etiqueta
                  estilo={estilos.pildoraEstado}
                  estiloTexto={estilos.textoPildora}
                  icono={ICONOS.check}
                  tamanoIcono={10.47}
                  titulo="CONFIRMADA"
                  tono="exito"
                />
              </View>

              <View style={estilos.cuerpoTicket}>
                <View style={estilos.filaFecha}>
                  <View style={estilos.insigniaFecha}>
                    <Text style={estilos.diaFecha}>{mayusculas(dia)}</Text>
                    <Text style={estilos.numeroFecha}>{numero}</Text>
                    <Text style={estilos.mesFecha}>{mayusculas(mes)}</Text>
                  </View>

                  <View style={estilos.horario}>
                    <View style={estilos.lineaHorario}>
                      <Image
                        accessible={false}
                        resizeMode="contain"
                        source={ICONOS.reloj}
                        style={estilos.iconoLinea}
                      />
                      <Text style={estilos.hora}>{horario.horario}</Text>
                    </View>
                    <View style={estilos.lineaHorario}>
                      <Image
                        accessible={false}
                        resizeMode="contain"
                        source={ICONOS.ubicacion}
                        style={estilos.iconoLinea}
                      />
                      <Text style={estilos.textoLinea}>{sala ?? 'Sala por confirmar'}</Text>
                    </View>
                    <View style={estilos.lineaHorario}>
                      <Image
                        accessible={false}
                        resizeMode="contain"
                        source={ICONOS.persona}
                        style={estilos.iconoLinea}
                      />
                      <Text style={estilos.textoLinea}>
                        {instructor ? `Coach ${instructor}` : 'Entrenador por confirmar'}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={estilos.perforacion} />

                <View style={estilos.recordatorio}>
                  <View style={estilos.fondoRecordatorio}>
                    <Image
                      accessible={false}
                      resizeMode="contain"
                      source={ICONOS.temporizador}
                      style={estilos.iconoRecordatorio}
                    />
                  </View>
                  <Text style={estilos.textoRecordatorio}>
                    Llega 10 minutos antes para preparar tu estación.
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <View style={estilos.estadoTicket}>
              <Text style={estilos.textoEstadoTicket}>
                Ya no podemos mostrar el detalle de esta sesión, pero tu reserva quedó registrada.
              </Text>
            </View>
          )}

          <View style={[estilos.notaCancelacion, esEscritorio && estilos.notaCancelacionEnFila]}>
            <Image
              accessible={false}
              resizeMode="contain"
              source={ICONOS.info}
              style={estilos.iconoInfo}
            />
            <Text style={estilos.textoNota}>{notaCancelacion}</Text>
          </View>
        </View>
      </ScrollView>

      <View
        style={[
          estilos.acciones,
          esEscritorio && estilos.accionesEscritorio,
          { paddingBottom: insets.bottom + 18 },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          disabled={agregando || !sesion}
          onPress={() => void agregarAlCalendario()}
          style={({ pressed }) => [estilos.botonPrimario, pressed && estilos.presionado]}
        >
          {agregando ? (
            <ActivityIndicator color={colors.surfaceLight} size="small" />
          ) : (
            <Image
              accessible={false}
              resizeMode="contain"
              source={ICONOS.calendarioMas}
              style={estilos.iconoAccion}
            />
          )}
          <Text style={estilos.textoPrimario}>AGREGAR AL CALENDARIO</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace('/reservas')}
          style={({ pressed }) => [estilos.botonSecundario, pressed && estilos.presionado]}
        >
          <Image
            accessible={false}
            resizeMode="contain"
            source={ICONOS.lista}
            style={estilos.iconoSecundario}
          />
          <Text style={estilos.textoSecundario}>VER MIS CLASES</Text>
        </Pressable>
      </View>
      <AvisoModal alCerrar={aviso.cerrar} mensaje={aviso.mensaje} />
    </View>
  );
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
    backgroundColor: colors.surfaceBarDeep,
    borderBottomColor: colors.selectionSoft,
    borderBottomWidth: 1,
    flexDirection: 'row',
    height: 64,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    shadowColor: colors.shadow,
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 32,
    zIndex: 2,
  },
  botonEncabezado: {
    alignItems: 'center',
    borderRadius: radii.md,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  espaciadorEncabezado: {
    height: 48,
    width: 48,
  },
  iconoVolver: {
    height: 22,
    tintColor: colors.textSecondary,
    width: 22,
  },
  tituloEncabezado: {
    color: colors.surfaceLight,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 18,
    letterSpacing: -0.3,
    lineHeight: 26,
  },
  contenido: {
    backgroundColor: 'rgba(11, 13, 29, 0.4)',
    borderRadius: 20.94,
    gap: 17.45,
    marginHorizontal: 24.83,
    paddingBottom: 13.96,
    paddingHorizontal: 20.94,
    paddingTop: 26.18,
  },
  // En web la tarjeta ocupa la caja centrada y aporta el relleno interior de 24 px.
  contenidoWeb: {
    marginHorizontal: 0,
    paddingHorizontal: spacing.lg,
  },
  // La caja centrada aporta el relleno: la tarjeta no lo duplica.
  cajaSinRelleno: {
    paddingHorizontal: 0,
  },
  // Desde 1200 px el mensaje de éxito va a la izquierda y el ticket a la derecha.
  contenidoEnFila: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  columnaEnFila: {
    flex: 1,
    minWidth: 320,
  },
  mensajeExito: {
    alignItems: 'center',
    gap: 10.47,
  },
  halo: {
    alignItems: 'center',
    backgroundColor: 'rgba(77, 224, 130, 0.1)',
    borderRadius: radii.pill,
    height: 90.75,
    justifyContent: 'center',
    shadowColor: colors.successBright,
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.32,
    shadowRadius: 30,
    width: 90.75,
  },
  insignia: {
    alignItems: 'center',
    backgroundColor: colors.success,
    borderColor: colors.successBright,
    borderRadius: radii.pill,
    borderWidth: 1.75,
    height: 62.83,
    justifyContent: 'center',
    width: 62.83,
  },
  iconoCheck: {
    height: 31.42,
    tintColor: colors.surfaceLight,
    width: 31.42,
  },
  tituloExito: {
    color: colors.surfaceLight,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 24.43,
    lineHeight: 29.67,
    textAlign: 'center',
  },
  subtituloExito: {
    color: colors.supportBlue,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12.22,
    lineHeight: 18.33,
    textAlign: 'center',
  },
  estadoTicket: {
    alignItems: 'center',
    backgroundColor: colors.surfaceGlass,
    borderRadius: 13.96,
    gap: spacing.sm,
    padding: spacing.md,
  },
  textoEstadoTicket: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12.22,
    lineHeight: 18.33,
    textAlign: 'center',
  },
  ticket: {
    backgroundColor: colors.surfaceGlassDeep,
    borderColor: colors.selectionSoft,
    borderRadius: 13.96,
    borderWidth: 0.87,
    overflow: 'hidden',
  },
  cabeceraTicket: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    overflow: 'hidden',
    padding: 13.96,
  },
  nombreClase: {
    color: colors.surfaceLight,
    flexShrink: 1,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 19.2,
    lineHeight: 24.43,
  },
  pildoraEstado: {
    alignSelf: 'auto',
    gap: 5.24,
    paddingHorizontal: 10.47,
    paddingVertical: 3.49,
    shadowColor: colors.successBright,
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.32,
    shadowRadius: 10,
  },
  textoPildora: {
    fontSize: 8.73,
    letterSpacing: 0.44,
    lineHeight: 12.22,
  },
  cuerpoTicket: {
    gap: 12.22,
    padding: 13.96,
  },
  filaFecha: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10.47,
  },
  insigniaFecha: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBadge,
    borderRadius: 10.47,
    height: 55.85,
    justifyContent: 'center',
    width: 55.85,
  },
  diaFecha: {
    color: colors.textMuted,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 8.73,
    letterSpacing: 0.61,
    lineHeight: 12.22,
  },
  numeroFecha: {
    color: colors.surfaceLight,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 19.2,
    lineHeight: 20.94,
  },
  mesFecha: {
    color: colors.supportBlue,
    fontFamily: fontFamily.outfit.regular,
    fontSize: 8.73,
    lineHeight: 10.47,
  },
  horario: {
    flex: 1,
    gap: 4.36,
  },
  lineaHorario: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6.98,
  },
  iconoLinea: {
    height: 13.96,
    tintColor: colors.supportBlue,
    width: 13.96,
  },
  hora: {
    color: colors.text,
    fontFamily: fontFamily.plusJakartaSans.bold,
    fontSize: 13.96,
    lineHeight: 19.2,
  },
  textoLinea: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12.22,
    lineHeight: 17.45,
  },
  perforacion: {
    borderColor: colors.selectionSoft,
    borderStyle: 'dashed',
    borderTopWidth: 0.87,
  },
  recordatorio: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8.73,
  },
  fondoRecordatorio: {
    alignItems: 'center',
    backgroundColor: colors.selectionVeilStrong,
    borderRadius: 6.98,
    height: 27.92,
    justifyContent: 'center',
    shadowColor: colors.selection,
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 8.73,
    width: 27.92,
  },
  iconoRecordatorio: {
    height: 13.96,
    tintColor: colors.supportBlue,
    width: 13.96,
  },
  textoRecordatorio: {
    color: colors.textSecondary,
    flex: 1,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 10.47,
    lineHeight: 14.83,
  },
  notaCancelacion: {
    alignItems: 'center',
    backgroundColor: 'rgba(24, 26, 43, 0.8)',
    borderColor: colors.selectionSoft,
    borderRadius: 10.47,
    borderWidth: 0.87,
    flexDirection: 'row',
    gap: 8.73,
    paddingHorizontal: 12.22,
    paddingVertical: 9.6,
  },
  // En la fila de escritorio la nota ocupa el ancho completo debajo del ticket.
  notaCancelacionEnFila: {
    flexBasis: '100%',
  },
  iconoInfo: {
    height: 14.83,
    tintColor: colors.textSecondary,
    width: 14.83,
  },
  textoNota: {
    color: colors.textSecondary,
    flex: 1,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 10.47,
    lineHeight: 14.83,
  },
  acciones: {
    backgroundColor: colors.surfaceBarStrong,
    borderTopColor: colors.selectionSoft,
    borderTopWidth: 1,
    bottom: 0,
    gap: 10,
    left: 0,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.smPlus,
    position: 'absolute',
    right: 0,
  },
  // En escritorio la barra conserva su ancho completo, pero los botones pasan a una fila centrada.
  accionesEscritorio: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.smPlus,
    justifyContent: 'center',
  },
  botonPrimario: {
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
  iconoAccion: {
    height: 18,
    tintColor: colors.surfaceLight,
    width: 18,
  },
  textoPrimario: {
    color: colors.surfaceLight,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 14,
    letterSpacing: 0.7,
    lineHeight: 18,
  },
  botonSecundario: {
    alignItems: 'center',
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.selectionSoft,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    height: 52,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  iconoSecundario: {
    height: 17,
    tintColor: colors.text,
    width: 17,
  },
  textoSecundario: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 18,
    letterSpacing: 1,
    lineHeight: 26,
  },
});
