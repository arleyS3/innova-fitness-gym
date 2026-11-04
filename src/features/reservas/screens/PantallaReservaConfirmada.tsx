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
import * as Calendar from 'expo-calendar';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useUsuarioActual } from '@/features/autenticacion/hooks/useUsuarioActual';
import { AvisoModal, useMensajeModal } from '@/components/organisms/ModalDialogo';
import { colors, fontFamily } from '@/theme';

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
  const detalleQuery = useDetalleSesion(sesionId);
  const instructorQuery = useDetalleSesionInstructor(sesionId);
  const usuarioQuery = useUsuarioActual();
  const politicaQuery = usePoliticaCancelacion();
  const [agregando, setAgregando] = useState(false);
  const aviso = useMensajeModal();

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

    router.replace('/(tabs)/clases');
  }

  async function agregarAlCalendario() {
    if (!sesion || agregando) {
      return;
    }

    setAgregando(true);

    try {
      const permiso = await Calendar.requestCalendarPermissions();

      if (!permiso.granted) {
        aviso.mostrar({
          mensaje: 'Habilita el acceso al calendario para agregar tus clases reservadas.',
          titulo: 'Permiso necesario',
          tono: 'error',
        });
        return;
      }

      const calendarios = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);
      const esEditable = (calendario: object) =>
        (calendario as { allowsModifications?: boolean }).allowsModifications === true;
      const destino =
        calendarios.find(
          (calendario) =>
            esEditable(calendario) && (calendario as { isPrimary?: boolean }).isPrimary === true,
        ) ??
        calendarios.find(esEditable) ??
        calendarios[0];

      if (!destino) {
        aviso.mostrar({
          mensaje: 'No encontramos un calendario editable en este dispositivo.',
          titulo: 'Sin calendario',
          tono: 'error',
        });
        return;
      }

      await destino.createEvent({
        endDate: new Date(sesion.fin),
        location: sala ?? undefined,
        notes: instructor ? `Coach ${instructor} · Innova Fitness` : 'Innova Fitness',
        startDate: new Date(sesion.inicio),
        title: `Innova Fitness · ${sesion.clase.nombre}`,
      });

      aviso.mostrar({
        mensaje: 'La clase quedó agendada en tu calendario.',
        titulo: 'Agregado',
        tono: 'exito',
      });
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
        contentContainerStyle={{
          paddingBottom: ALTO_ACCIONES + insets.bottom + 12,
          paddingTop: ESPACIO_SOBRE_CONTENIDO,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={estilos.contenido}>
          <View style={estilos.mensajeExito}>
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
              style={estilos.estadoTicket}
            >
              <ActivityIndicator color={colors.supportBlue} size="small" />
              <Text style={estilos.textoEstadoTicket}>Cargando tu reserva…</Text>
            </View>
          ) : sesion && horario ? (
            <View style={estilos.ticket}>
              <View style={estilos.cabeceraTicket}>
                <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                  <Svg height="100%" width="100%">
                    <Defs>
                      <LinearGradient id="degradadoTicket" x1="0" x2="1" y1="0" y2="0">
                        <Stop offset="0" stopColor="#1A3BFF" />
                        <Stop offset="1" stopColor="#6D11AD" />
                      </LinearGradient>
                    </Defs>
                    <Rect fill="url(#degradadoTicket)" height="100%" width="100%" />
                  </Svg>
                </View>
                <Text numberOfLines={2} style={estilos.nombreClase}>
                  {sesion.clase.nombre.toLocaleUpperCase('es-PE')}
                </Text>
                <View style={estilos.pildoraEstado}>
                  <Image
                    accessible={false}
                    resizeMode="contain"
                    source={ICONOS.check}
                    style={estilos.iconoPildora}
                  />
                  <Text style={estilos.textoPildora}>CONFIRMADA</Text>
                </View>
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

          <View style={estilos.notaCancelacion}>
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

      <View style={[estilos.acciones, { paddingBottom: insets.bottom + 18 }]}>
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
    backgroundColor: 'rgba(19, 24, 54, 0.91)',
    borderBottomColor: 'rgba(26, 59, 255, 0.2)',
    borderBottomWidth: 1,
    flexDirection: 'row',
    height: 64,
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    shadowColor: '#000000',
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 32,
    zIndex: 2,
  },
  botonEncabezado: {
    alignItems: 'center',
    borderRadius: 12,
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
  mensajeExito: {
    alignItems: 'center',
    gap: 10.47,
  },
  halo: {
    alignItems: 'center',
    backgroundColor: 'rgba(77, 224, 130, 0.1)',
    borderRadius: 999,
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
    borderRadius: 999,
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
    gap: 8,
    padding: 16,
  },
  textoEstadoTicket: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12.22,
    lineHeight: 18.33,
    textAlign: 'center',
  },
  ticket: {
    backgroundColor: 'rgba(28, 30, 47, 0.91)',
    borderColor: 'rgba(26, 59, 255, 0.2)',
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
    alignItems: 'center',
    backgroundColor: 'rgba(0, 106, 52, 0.8)',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 5.24,
    paddingHorizontal: 10.47,
    paddingVertical: 3.49,
    shadowColor: colors.successBright,
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.32,
    shadowRadius: 10,
  },
  iconoPildora: {
    height: 10.47,
    tintColor: colors.successBright,
    width: 10.47,
  },
  textoPildora: {
    color: colors.successBright,
    fontFamily: fontFamily.outfit.semiBold,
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
    borderColor: 'rgba(26, 59, 255, 0.2)',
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
    backgroundColor: 'rgba(26, 59, 255, 0.15)',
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
    borderColor: 'rgba(26, 59, 255, 0.2)',
    borderRadius: 10.47,
    borderWidth: 0.87,
    flexDirection: 'row',
    gap: 8.73,
    paddingHorizontal: 12.22,
    paddingVertical: 9.6,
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
    backgroundColor: 'rgba(19, 24, 54, 0.95)',
    borderTopColor: 'rgba(26, 59, 255, 0.2)',
    borderTopWidth: 1,
    bottom: 0,
    gap: 10,
    left: 0,
    paddingHorizontal: 24,
    paddingTop: 12,
    position: 'absolute',
    right: 0,
  },
  botonPrimario: {
    alignItems: 'center',
    backgroundColor: colors.action,
    borderRadius: 12,
    flexDirection: 'row',
    gap: 8,
    height: 52,
    justifyContent: 'center',
    paddingHorizontal: 20,
    shadowColor: '#9D4EDD',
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
    borderColor: 'rgba(26, 59, 255, 0.2)',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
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
