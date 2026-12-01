import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Etiqueta } from '@/components/atoms/Etiqueta';
import { colors, fontFamily, radii, spacing } from '@/theme';

import type { SesionClase } from '../domain/Clase';
import { portadaClase } from './portadaClase';
import type { PresentacionSesion } from '../domain/presentacionCatalogo';

/** Identificador del degradado inferior de la portada. */
const ID_GRADIENTE = 'gradienteTarjetaClase';

const ICONO_INTENSIDAD = require('../../../../assets/icons/clases/intensidad.png');
const ICONO_RELOJ = require('../../../../assets/icons/clases/reloj.png');
const ICONO_PERSONAS = require('../../../../assets/icons/clases/personas.png');
const ICONO_RESERVAR = require('../../../../assets/icons/clases/reservar.png');

/** Propiedades de la tarjeta del catálogo de clases. */
type TarjetaSesionClaseProps = {
  sesion: SesionClase;
  presentacion: PresentacionSesion;
  alAbrir: () => void;
  alReservar: () => void;
  reservando: boolean;
  estilo?: StyleProp<ViewStyle>;
};

/**
 * Tarjeta del catálogo de clases según el frame `28:843`.
 *
 * La portada y el cuerpo abren el detalle de la sesión; el botón inferior
 * reserva en el lugar, sin pasar por el detalle.
 */
export function TarjetaSesionClase({
  sesion,
  presentacion,
  alAbrir,
  alReservar,
  reservando,
  estilo,
}: TarjetaSesionClaseProps) {
  const portada = portadaClase(sesion.clase);
  const reservada = presentacion.reservada;
  const ocupada = reservada || reservando;
  const textoCta = reservando ? 'RESERVANDO…' : reservada ? 'RESERVADA' : 'RESERVAR';
  const etiquetaAccesible = [
    presentacion.nombre,
    presentacion.horario,
    presentacion.coach,
    presentacion.sala,
  ]
    .filter((parte): parte is string => Boolean(parte))
    .join(', ');

  return (
    <View style={[estilos.tarjeta, estilo]}>
      <Pressable
        accessibilityHint="Abre el detalle de la sesión"
        accessibilityLabel={`${etiquetaAccesible}. Abre el detalle`}
        accessibilityRole="button"
        onPress={alAbrir}
        style={({ pressed }) => pressed && estilos.presionada}
      >
        <View style={estilos.portada}>
          {portada ? (
            <Image accessible={false} resizeMode="cover" source={portada} style={estilos.foto} />
          ) : null}
          <View pointerEvents="none" style={estilos.capaGradiente}>
            <Svg height="100%" width="100%">
              <Defs>
                <LinearGradient id={ID_GRADIENTE} x1="0" x2="0" y1="0" y2="1">
                  <Stop offset="0" stopColor={colors.background} stopOpacity={0} />
                  <Stop offset={0.28} stopColor={colors.background} stopOpacity={0.5} />
                  <Stop offset="1" stopColor={colors.background} />
                </LinearGradient>
              </Defs>
              <Rect fill={`url(#${ID_GRADIENTE})`} height="100%" width="100%" />
            </Svg>
          </View>

          <View pointerEvents="none" style={estilos.filaEtiquetas}>
            {presentacion.sala ? (
              <Etiqueta estiloTexto={{ letterSpacing: 1 }} titulo={presentacion.sala} tono="sala" />
            ) : null}
            {presentacion.etiquetaIntensidad ? (
              <Etiqueta
                estilo={[
                  estilos.etiquetaIntensidad,
                  !presentacion.sala && estilos.etiquetaIntensidadSola,
                ]}
                icono={ICONO_INTENSIDAD}
                tamanoIcono={{ alto: 10.5, ancho: 9 }}
                titulo={presentacion.etiquetaIntensidad}
                tono="marca"
                transformarTexto="ninguna"
              />
            ) : null}
          </View>
        </View>

        <View style={estilos.cuerpo}>
          <View style={estilos.filaNombre}>
            <Text numberOfLines={2} style={estilos.nombre}>
              {presentacion.nombre}
            </Text>
            {presentacion.kcal ? (
              <View style={estilos.pildoraKcal}>
                <Text style={estilos.textoKcal}>{presentacion.kcal}</Text>
              </View>
            ) : null}
          </View>

          <View style={estilos.filaHorario}>
            <Image
              accessible={false}
              resizeMode="contain"
              source={ICONO_RELOJ}
              style={estilos.iconoReloj}
            />
            <Text style={estilos.textoHorario}>{presentacion.horario}</Text>
          </View>

          <View style={estilos.filaCoach}>
            <Image
              accessible={false}
              resizeMode="contain"
              source={ICONO_PERSONAS}
              style={estilos.iconoPersonas}
            />
            {presentacion.coach ? (
              <>
                <Text numberOfLines={1} style={estilos.textoCoach}>
                  {presentacion.coach}
                </Text>
                <Text style={estilos.separador}>•</Text>
              </>
            ) : null}
            <Text numberOfLines={1} style={estilos.textoCupos}>
              {presentacion.cupos}
            </Text>
          </View>
        </View>
      </Pressable>

      <View style={estilos.contenedorCta}>
        <Pressable
          accessibilityLabel={reservada ? 'Reservada' : reservando ? 'Reservando' : 'Reservar'}
          accessibilityRole="button"
          accessibilityState={{ disabled: ocupada }}
          disabled={ocupada}
          onPress={alReservar}
          style={({ pressed }) => [
            estilos.cta,
            !ocupada && estilos.ctaBrillo,
            reservada && estilos.ctaReservada,
            pressed && !ocupada && estilos.presionada,
          ]}
        >
          {reservando ? (
            <ActivityIndicator color={colors.surfaceLight} size="small" />
          ) : reservada ? null : (
            <Image
              accessible={false}
              resizeMode="contain"
              source={ICONO_RESERVAR}
              style={estilos.iconoCta}
            />
          )}
          <Text style={estilos.textoCta}>{textoCta}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    backgroundColor: colors.surfaceGlass,
    borderRadius: radii.lg,
    elevation: 8,
    overflow: 'hidden',
    shadowColor: colors.shadow,
    shadowOffset: { height: 9, width: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
  },
  // La portada conserva la proporción de la foto del frame `28:843` (foto de 342 × 150 aprox.)
  // con cualquier ancho de tarjeta: entre 282 y 520 px mide entre 159 y 292 px de alto, así que
  // el `minHeight` sólo actúa como piso en tarjetas muy angostas. `resizeMode="cover"` recorta.
  portada: {
    aspectRatio: 16 / 9,
    backgroundColor: colors.surface,
    minHeight: 150,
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    left: 12,
    position: 'absolute',
    right: 12,
    top: 12,
  },
  etiquetaIntensidad: {
    alignSelf: 'auto',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  etiquetaIntensidadSola: {
    marginLeft: 'auto',
  },
  cuerpo: {
    padding: spacing.md,
  },
  filaNombre: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  nombre: {
    color: colors.text,
    flexShrink: 1,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 17,
    lineHeight: 22,
  },
  pildoraKcal: {
    backgroundColor: colors.success,
    borderRadius: radii.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  textoKcal: {
    color: colors.successSoft,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 10,
    lineHeight: 14,
  },
  filaHorario: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    marginTop: spacing.sm,
  },
  iconoReloj: {
    height: 14,
    tintColor: colors.supportBlue,
    width: 14,
  },
  textoHorario: {
    color: colors.textSecondary,
    flexShrink: 1,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  filaCoach: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  iconoPersonas: {
    height: 12,
    tintColor: colors.supportViolet,
    width: 16,
  },
  textoCoach: {
    color: colors.textSecondary,
    flexShrink: 1,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  separador: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  textoCupos: {
    color: colors.successBright,
    flexShrink: 1,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 13,
    lineHeight: 18,
  },
  contenedorCta: {
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.md,
  },
  cta: {
    alignItems: 'center',
    backgroundColor: colors.action,
    borderRadius: radii.md,
    flexDirection: 'row',
    gap: 6,
    height: 44,
    justifyContent: 'center',
  },
  ctaBrillo: {
    elevation: 6,
    shadowColor: colors.actionGlow,
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
  },
  ctaReservada: {
    backgroundColor: colors.surfaceOverlay,
  },
  iconoCta: {
    height: 15,
    tintColor: colors.surfaceLight,
    width: 13,
  },
  textoCta: {
    color: colors.surfaceLight,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 14,
    letterSpacing: 0.7,
    lineHeight: 18,
    textTransform: 'uppercase',
  },
  presionada: {
    opacity: 0.85,
  },
});
