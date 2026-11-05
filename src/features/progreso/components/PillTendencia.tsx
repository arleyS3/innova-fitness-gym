import { StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radii, spacing } from '@/theme';

import type { TendenciaPeso } from '../domain/progresoPersonal';

type PillTendenciaProps = {
  tendencia: TendenciaPeso;
};

/** Flecha de tendencia dibujada con vistas: no depende de iconografía externa. */
function FlechaTendencia({ direccion }: { direccion: TendenciaPeso['direccion'] }) {
  const rotacion = direccion === 'sube' ? '-45deg' : direccion === 'baja' ? '45deg' : '0deg';

  return (
    <View style={[estilos.flecha, { transform: [{ rotate: rotacion }] }]}>
      <View style={estilos.flechaTrazo} />
      <View style={estilos.flechaPunta} />
    </View>
  );
}

/**
 * Pill de tendencia del peso.
 * Se oculta por completo sin dos mediciones: no se muestra un 0 % ficticio.
 */
export function PillTendencia({ tendencia }: PillTendenciaProps) {
  if (tendencia.etiqueta === null) {
    return null;
  }

  const color =
    tendencia.direccion === 'baja'
      ? colors.successBright
      : tendencia.direccion === 'sube'
        ? colors.danger
        : colors.textSecondary;

  return (
    <View accessibilityLabel={`Tendencia del peso: ${tendencia.etiqueta}`} style={estilos.pill}>
      <View style={estilos.icono}>
        <FlechaTendencia direccion={tendencia.direccion} />
      </View>
      <Text style={[estilos.texto, { color }]}>{tendencia.etiqueta}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  flecha: {
    alignItems: 'center',
    height: 9,
    justifyContent: 'center',
    width: 12,
  },
  flechaPunta: {
    borderBottomColor: colors.successBright,
    borderBottomWidth: 2,
    borderLeftColor: 'transparent',
    borderLeftWidth: 2,
    borderRightColor: 'transparent',
    borderRightWidth: 2,
    height: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    width: 0,
  },
  flechaTrazo: {
    backgroundColor: colors.successBright,
    borderRadius: 1,
    height: 2,
    width: 9,
  },
  icono: {
    alignItems: 'center',
    height: 12,
    justifyContent: 'center',
    opacity: 0.9,
    width: 14,
  },
  pill: {
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.pill,
    flexDirection: 'row',
    gap: spacing.xs,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: 6,
  },
  texto: {
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 11,
  },
});
