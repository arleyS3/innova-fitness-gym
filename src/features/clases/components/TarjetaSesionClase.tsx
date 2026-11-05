import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { colors, fontFamily, radii, spacing } from '@/theme';

import type { SesionClase } from '../domain/Clase';
import type { PresentacionSesion } from '../domain/presentacionCatalogo';

/** Alto de la portada de la tarjeta en el frame `28:843`. */
const ALTURA_PORTADA = 150;

/** Identificador del degradado inferior de la portada. */
const ID_GRADIENTE = 'gradienteTarjetaClase';

/** Portada por código de clase; las clases sin foto dejan el fondo liso. */
const PORTADAS_CLASE: Partial<Record<string, ImageSourcePropType>> = {
  CROSS: require('../../../../assets/images/clases/cross-training-44f176.png'),
  SPINNING: require('../../../../assets/images/clases/spinning-44f176.png'),
};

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
}: TarjetaSesionClaseProps) {
  const portada = PORTADAS_CLASE[sesion.clase.codigo];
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
    <View style={estilos.tarjeta}>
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
              <View style={estilos.etiquetaSala}>
                <Text style={estilos.textoSala}>{presentacion.sala}</Text>
              </View>
            ) : null}
            {presentacion.etiquetaIntensidad ? (
              <View
                style={[
                  estilos.etiquetaIntensidad,
                  !presentacion.sala && estilos.etiquetaIntensidadSola,
                ]}
              >
                <Image
                  accessible={false}
                  resizeMode="contain"
                  source={ICONO_INTENSIDAD}
                  style={estilos.iconoIntensidad}
                />
                <Text style={estilos.textoIntensidad}>{presentacion.etiquetaIntensidad}</Text>
              </View>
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
  portada: {
    backgroundColor: colors.surface,
    height: ALTURA_PORTADA,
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
  etiquetaSala: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surfaceChip,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: spacing.xs,
  },
  textoSala: {
    color: colors.supportBlue,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 10,
    letterSpacing: 1,
    lineHeight: 14,
    textTransform: 'uppercase',
  },
  etiquetaIntensidad: {
    alignItems: 'center',
    backgroundColor: 'rgba(109,17,173,0.9)',
    borderRadius: radii.pill,
    flexDirection: 'row',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  etiquetaIntensidadSola: {
    marginLeft: 'auto',
  },
  iconoIntensidad: {
    height: 10.5,
    tintColor: colors.supportVioletSoft,
    width: 9,
  },
  textoIntensidad: {
    color: colors.supportVioletSoft,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 10,
    lineHeight: 14,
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
