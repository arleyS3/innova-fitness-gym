import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Boton } from '@/components/atoms/Boton';
import { CajaIcono } from '@/components/atoms/CajaIcono';
import { Etiqueta } from '@/components/atoms/Etiqueta';
import { portadaClase } from '@/features/clases/components/portadaClase';
import type { DetalleSesion } from '@/features/inicio/domain/DetalleSesion';
import { colors, fontFamily, radii, spacing, useDispositivoSocio } from '@/theme';

import type { Reserva } from '../domain/Reserva';

type TarjetaReservaProps = {
  reserva: Reserva;
  proxima: boolean;
  detalle?: DetalleSesion | null;
  codigoClase?: string | null;
  imagenUrl?: string | null;
  cancelando?: boolean;
  agregandoCalendario?: boolean;
  alCancelar?: () => void;
  alAgregarCalendario?: () => void;
};

const ICONOS = {
  calendario: require('../../../../assets/icons/clase-detalle/calendario.png'),
  check: require('../../../../assets/icons/reserva-confirmada/check.png'),
  persona: require('../../../../assets/icons/clase-detalle/persona.png'),
  reloj: require('../../../../assets/icons/clases/reloj.png'),
  temporizador: require('../../../../assets/icons/reserva-confirmada/temporizador.png'),
  ubicacion: require('../../../../assets/icons/clase-detalle/ubicacion.png'),
};

const ID_GRADIENTE = 'gradientePortadaReserva';

const ZONA_HORARIA = 'America/Lima';

const FORMATO_FECHA = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  month: 'long',
  timeZone: ZONA_HORARIA,
  weekday: 'long',
});

const FORMATO_DIA = new Intl.DateTimeFormat('es-PE', { timeZone: ZONA_HORARIA, weekday: 'short' });
const FORMATO_NUMERO = new Intl.DateTimeFormat('es-PE', { day: '2-digit', timeZone: ZONA_HORARIA });
const FORMATO_MES = new Intl.DateTimeFormat('es-PE', { month: 'short', timeZone: ZONA_HORARIA });

const FORMATO_HORA = new Intl.DateTimeFormat('es-PE', {
  hour: '2-digit',
  hourCycle: 'h23',
  minute: '2-digit',
  timeZone: ZONA_HORARIA,
});

/** Presenta una reserva propia y las acciones disponibles según su estado. */
export function TarjetaReserva({
  reserva,
  proxima,
  detalle = null,
  codigoClase = null,
  imagenUrl = null,
  cancelando = false,
  agregandoCalendario = false,
  alCancelar,
  alAgregarCalendario,
}: TarjetaReservaProps) {
  const router = useRouter();
  const { esEscritorio } = useDispositivoSocio();
  // Si la imagen cargada desde el panel no se puede mostrar, la portada cae en la foto incluida
  // para el código de la clase y, si tampoco hay, deja el fondo liso.
  const [portadaConError, setPortadaConError] = useState(false);
  const inicio = reserva.inicio ? new Date(reserva.inicio) : null;
  const fin = reserva.fin ? new Date(reserva.fin) : null;
  const nombre = reserva.nombreClase ?? 'Clase no disponible';
  const fecha = inicio ? capitalizar(FORMATO_FECHA.format(inicio)) : 'Fecha no disponible';
  const horario =
    inicio && fin
      ? `${FORMATO_HORA.format(inicio)} – ${FORMATO_HORA.format(fin)}`
      : 'Horario no disponible';
  const dia = inicio ? mayusculas(FORMATO_DIA.format(inicio)) : '--';
  const numero = inicio ? FORMATO_NUMERO.format(inicio) : '--';
  const mes = inicio ? mayusculas(FORMATO_MES.format(inicio)) : '--';
  const estado = obtenerEstadoVisible(reserva.estado, proxima);
  const confirmada = reserva.estado === 'reservada';
  const codigoPortada = codigoClase?.toLocaleUpperCase('es-PE') ?? '';
  const portada = portadaConError
    ? portadaClase({ codigo: codigoPortada })
    : portadaClase({ codigo: codigoPortada, imagenUrl });
  const sala = detalle?.sala ?? null;
  const instructor = detalle?.instructor ?? null;
  const descripcionSala = sala ?? 'Por confirmar';
  const descripcionInstructor = instructor ? `Coach ${instructor}` : 'Por confirmar';

  function abrirDetalle() {
    router.push({ pathname: '/clase/[sesionId]', params: { sesionId: reserva.sesionId } });
  }

  if (!proxima) {
    const resumen = [
      nombre,
      estado,
      fecha,
      horario,
      sala,
      instructor ? `Coach ${instructor}` : null,
    ]
      .filter((parte): parte is string => Boolean(parte))
      .join(', ');

    return (
      <View accessible accessibilityLabel={resumen} style={estilos.tarjetaCompacta}>
        <View style={estilos.insigniaFechaCompacta}>
          <Text accessible={false} style={estilos.diaFechaCompacta}>
            {dia}
          </Text>
          <Text accessible={false} style={estilos.numeroFechaCompacta}>
            {numero}
          </Text>
          <Text accessible={false} style={estilos.mesFechaCompacta}>
            {mes}
          </Text>
        </View>
        <View style={estilos.contenidoCompacto}>
          <View style={estilos.filaCompacta}>
            <Text numberOfLines={1} style={estilos.nombreCompacto}>
              {nombre}
            </Text>
            <Text
              style={[estilos.estadoCompacto, { color: colorDeEstado(reserva.estado, proxima) }]}
            >
              {estado}
            </Text>
          </View>
          <Text style={estilos.fechaCompacta}>{fecha}</Text>
          <View style={estilos.filaHorarioCompacto}>
            <Image
              accessible={false}
              resizeMode="contain"
              source={ICONOS.reloj}
              style={estilos.iconoRelojCompacto}
            />
            <Text style={estilos.horarioCompacto}>{horario}</Text>
          </View>
          <Text numberOfLines={1} style={estilos.detalleCompacto}>
            {sala || instructor
              ? [sala, instructor ? `Coach ${instructor}` : null].filter(Boolean).join(' · ')
              : 'Sala y entrenador por confirmar'}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={estilos.tarjeta}>
      <View style={estilos.portada}>
        {portada ? (
          <Image
            accessible={false}
            onError={() => setPortadaConError(true)}
            resizeMode="cover"
            source={portada}
            style={estilos.foto}
          />
        ) : null}
        <View pointerEvents="none" style={estilos.capaGradiente}>
          <Svg height="100%" width="100%">
            <Defs>
              <LinearGradient id={ID_GRADIENTE} x1="0" x2="0" y1="0" y2="1">
                <Stop offset="0" stopColor={colors.background} stopOpacity={0} />
                <Stop offset="0.5" stopColor={colors.background} stopOpacity={0.15} />
                <Stop offset="1" stopColor={colors.background} stopOpacity={0.95} />
              </LinearGradient>
            </Defs>
            <Rect fill={`url(#${ID_GRADIENTE})`} height="100%" width="100%" />
          </Svg>
        </View>

        <View style={estilos.filaEtiquetas}>
          <Etiqueta
            accesible={false}
            estilo={estilos.pildoraSala}
            estiloTexto={estilos.textoSala}
            numeroLineas={1}
            titulo={sala ?? 'Sala por confirmar'}
            tono="sala"
          />
          <Etiqueta
            accesible={false}
            colorFondo={confirmada ? colors.success : colors.surfaceOverlay}
            colorIcono={colors.successSoft}
            colorTexto={confirmada ? colors.successSoft : colors.textMuted}
            estilo={[estilos.pildoraEstado, !confirmada && estilos.pildoraEstadoNeutra]}
            estiloTexto={estilos.textoPildora}
            icono={confirmada ? ICONOS.check : undefined}
            titulo={confirmada ? 'CONFIRMADA' : estado.toLocaleUpperCase('es-PE')}
            tono="exito"
          />
        </View>

        <Text numberOfLines={2} style={estilos.nombrePortada}>
          {nombre.toLocaleUpperCase('es-PE')}
        </Text>
      </View>

      <View style={estilos.cuerpo}>
        <View style={estilos.filaFecha}>
          <View style={estilos.insigniaFecha}>
            <Text accessible={false} style={estilos.diaFecha}>
              {dia}
            </Text>
            <Text accessible={false} style={estilos.numeroFecha}>
              {numero}
            </Text>
            <Text accessible={false} style={estilos.mesFecha}>
              {mes}
            </Text>
          </View>

          <View style={estilos.bloqueHorario}>
            <Text style={estilos.fecha}>{fecha}</Text>
            <View style={estilos.filaHorario}>
              <Image
                accessible={false}
                resizeMode="contain"
                source={ICONOS.reloj}
                style={estilos.iconoReloj}
              />
              <Text style={estilos.horario}>{horario}</Text>
            </View>
          </View>
        </View>

        <View style={estilos.divisor} />

        <View style={estilos.filaDetalles}>
          <View style={estilos.columnaDetalle}>
            <CajaIcono
              colorIcono={colors.supportViolet}
              fondo={colors.surfaceElevated}
              icono={ICONOS.ubicacion}
              radio={radii.smPlus}
              tamano={36}
              tamanoIcono={18}
            />
            <View style={estilos.textoDetalle}>
              <Text style={estilos.etiquetaDetalle}>SALA</Text>
              <Text numberOfLines={1} style={estilos.valorDetalle}>
                {descripcionSala}
              </Text>
            </View>
          </View>

          <View style={estilos.separadorVertical} />

          <View style={estilos.columnaDetalle}>
            <CajaIcono
              colorIcono={colors.supportViolet}
              fondo={colors.surfaceElevated}
              icono={ICONOS.persona}
              radio={radii.smPlus}
              tamano={36}
              tamanoIcono={18}
            />
            <View style={estilos.textoDetalle}>
              <Text style={estilos.etiquetaDetalle}>ENTRENADOR</Text>
              <Text numberOfLines={1} style={estilos.valorDetalle}>
                {descripcionInstructor}
              </Text>
            </View>
          </View>
        </View>

        <View style={estilos.recordatorio}>
          <Image
            accessible={false}
            resizeMode="contain"
            source={ICONOS.temporizador}
            style={estilos.iconoRecordatorio}
          />
          <Text style={estilos.textoRecordatorio}>
            Llega 10 minutos antes para preparar tu estación.
          </Text>
        </View>

        <Boton
          alPresionar={abrirDetalle}
          estilo={[estilos.botonDetalle, esEscritorio && estilos.botonDetalleEscritorio]}
          etiquetaAccesible={`Ver detalle de ${nombre}`}
          titulo="VER DETALLE"
        />

        <View style={[estilos.filaAcciones, esEscritorio && estilos.filaAccionesEscritorio]}>
          <Pressable
            accessibilityLabel="Agregar al calendario"
            accessibilityRole="button"
            accessibilityState={{ busy: agregandoCalendario, disabled: agregandoCalendario }}
            disabled={agregandoCalendario}
            onPress={alAgregarCalendario}
            style={({ pressed }) => [
              estilos.accionCalendario,
              esEscritorio && estilos.accionCalendarioEscritorio,
              pressed && !agregandoCalendario && estilos.presionado,
            ]}
          >
            {agregandoCalendario ? (
              <ActivityIndicator color={colors.supportBlue} size="small" />
            ) : (
              <Image
                accessible={false}
                resizeMode="contain"
                source={ICONOS.calendario}
                style={estilos.iconoAccionCalendario}
              />
            )}
            <Text style={estilos.textoAccionCalendario}>CALENDARIO</Text>
          </Pressable>

          <Pressable
            accessibilityLabel="Cancelar reserva"
            accessibilityRole="button"
            accessibilityState={{ busy: cancelando, disabled: cancelando }}
            disabled={cancelando}
            onPress={alCancelar}
            style={({ pressed }) => [
              estilos.accionCancelar,
              esEscritorio && estilos.accionCancelarEscritorio,
              pressed && !cancelando && estilos.presionado,
            ]}
          >
            {cancelando ? (
              <ActivityIndicator color={colors.danger} size="small" />
            ) : (
              <Image
                accessible={false}
                resizeMode="contain"
                source={ICONOS.calendario}
                style={estilos.iconoAccionCancelar}
              />
            )}
            <Text style={estilos.textoAccionCancelar}>CANCELAR</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function obtenerEstadoVisible(estado: Reserva['estado'], proxima: boolean): string {
  if (estado === 'cancelada_temprana') {
    return 'Cancelada a tiempo';
  }

  if (estado === 'cancelada_tardia') {
    return 'Cancelada fuera de plazo';
  }

  return proxima ? 'Confirmada' : 'Sesión finalizada';
}

function colorDeEstado(estado: Reserva['estado'], proxima: boolean): string {
  if (estado === 'cancelada_tardia') {
    return colors.danger;
  }

  if (estado === 'cancelada_temprana') {
    return colors.supportBlue;
  }

  return proxima ? colors.successBright : colors.textMuted;
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toLocaleUpperCase('es-PE') + texto.slice(1);
}

function mayusculas(texto: string): string {
  return texto.replace(/\.$/, '').toLocaleUpperCase('es-PE');
}

const estilos = StyleSheet.create({
  tarjeta: {
    backgroundColor: colors.surfaceGlass,
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  portada: {
    backgroundColor: colors.surface,
    height: 146,
    overflow: 'hidden',
  },
  foto: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  capaGradiente: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  filaEtiquetas: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    left: 12,
    position: 'absolute',
    right: 12,
    top: 12,
  },
  pildoraSala: {
    flexShrink: 1,
  },
  textoSala: {
    letterSpacing: 1,
    lineHeight: 13,
  },
  pildoraEstado: {
    alignSelf: 'auto',
    borderColor: colors.successBright,
    borderWidth: 1,
    flexShrink: 0,
    gap: spacing.xs,
    paddingHorizontal: 10,
    paddingVertical: spacing.xs,
    shadowColor: colors.successBright,
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
  },
  textoPildora: {
    fontFamily: fontFamily.outfit.bold,
    letterSpacing: 0.8,
  },
  pildoraEstadoNeutra: {
    borderColor: colors.border,
    shadowOpacity: 0,
  },
  nombrePortada: {
    bottom: 18,
    color: colors.surfaceLight,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 24,
    left: 16,
    letterSpacing: -0.4,
    lineHeight: 29,
    position: 'absolute',
    right: 16,
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowRadius: 8,
  },
  cuerpo: {
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.md,
    paddingTop: 14,
  },
  filaFecha: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  insigniaFecha: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBadge,
    borderRadius: radii.md,
    height: 64,
    justifyContent: 'center',
    width: 64,
  },
  diaFecha: {
    color: colors.supportBlue,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 10,
    letterSpacing: 0.8,
    lineHeight: 13,
  },
  numeroFecha: {
    color: colors.surfaceLight,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 22,
    lineHeight: 24,
  },
  mesFecha: {
    color: colors.supportBlue,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 10,
    letterSpacing: 0.8,
    lineHeight: 13,
  },
  bloqueHorario: {
    flex: 1,
    gap: spacing.xs,
  },
  fecha: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  filaHorario: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  iconoReloj: {
    height: 16,
    tintColor: colors.supportBlue,
    width: 16,
  },
  horario: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 20,
    lineHeight: 26,
  },
  divisor: {
    backgroundColor: colors.divider,
    height: 1,
    marginVertical: spacing.smPlus,
  },
  filaDetalles: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.smPlus,
  },
  columnaDetalle: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 10,
    minWidth: 0,
  },
  textoDetalle: {
    flex: 1,
    gap: 1,
  },
  etiquetaDetalle: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 10,
    letterSpacing: 1,
    lineHeight: 14,
  },
  valorDetalle: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 15,
    lineHeight: 20,
  },
  separadorVertical: {
    backgroundColor: colors.divider,
    height: 40,
    width: 1,
  },
  recordatorio: {
    alignItems: 'center',
    backgroundColor: colors.selectionVeil,
    borderColor: colors.selectionLine,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    marginTop: spacing.smPlus,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  iconoRecordatorio: {
    height: 14,
    tintColor: colors.supportBlue,
    width: 14,
  },
  textoRecordatorio: {
    color: colors.textSecondary,
    flex: 1,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  botonDetalle: {
    borderRadius: radii.md,
    height: 48,
    marginTop: spacing.md,
  },
  // Desde 1200 px las acciones se agrupan a la derecha en lugar de ocupar todo el ancho.
  botonDetalleEscritorio: {
    alignSelf: 'flex-end',
    minWidth: 200,
  },
  filaAcciones: {
    flexDirection: 'row',
    gap: spacing.smPlus,
    marginTop: spacing.smPlus,
  },
  filaAccionesEscritorio: {
    justifyContent: 'flex-end',
  },
  accionCalendario: {
    alignItems: 'center',
    backgroundColor: colors.selectionVeil,
    borderColor: 'rgba(26, 59, 255, 0.3)',
    borderRadius: radii.md,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    height: 46,
    justifyContent: 'center',
  },
  accionCancelar: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 107, 107, 0.08)',
    borderColor: 'rgba(255, 107, 107, 0.4)',
    borderRadius: radii.md,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    height: 46,
    justifyContent: 'center',
  },
  accionCalendarioEscritorio: {
    flex: 0,
    minWidth: 176,
    paddingHorizontal: spacing.lg,
  },
  accionCancelarEscritorio: {
    flex: 0,
    minWidth: 150,
    paddingHorizontal: spacing.lg,
  },
  iconoAccionCalendario: {
    height: 16,
    tintColor: colors.supportBlue,
    width: 16,
  },
  iconoAccionCancelar: {
    height: 16,
    tintColor: colors.danger,
    width: 16,
  },
  textoAccionCalendario: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 13,
    letterSpacing: 0.3,
    lineHeight: 18,
  },
  textoAccionCancelar: {
    color: colors.danger,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 13,
    letterSpacing: 0.3,
    lineHeight: 18,
  },
  tarjetaCompacta: {
    alignItems: 'center',
    backgroundColor: colors.surfaceGlass,
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.smPlus,
    padding: 14,
  },
  insigniaFechaCompacta: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBadge,
    borderRadius: radii.smPlus,
    height: 58,
    justifyContent: 'center',
    width: 54,
  },
  diaFechaCompacta: {
    color: colors.supportBlue,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 9,
    letterSpacing: 0.8,
    lineHeight: 12,
  },
  numeroFechaCompacta: {
    color: colors.surfaceLight,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 20,
    lineHeight: 24,
  },
  mesFechaCompacta: {
    color: colors.supportBlue,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 9,
    letterSpacing: 0.8,
    lineHeight: 12,
  },
  contenidoCompacto: {
    flex: 1,
    gap: 3,
  },
  filaCompacta: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  nombreCompacto: {
    color: colors.text,
    flexShrink: 1,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 16,
    lineHeight: 21,
  },
  estadoCompacto: {
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 10,
    letterSpacing: 0.5,
    lineHeight: 14,
  },
  fechaCompacta: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  filaHorarioCompacto: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  iconoRelojCompacto: {
    height: 14,
    tintColor: colors.supportBlue,
    width: 14,
  },
  horarioCompacto: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 12,
    lineHeight: 17,
  },
  detalleCompacto: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  presionado: {
    opacity: 0.72,
  },
});
