import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { colors, fontFamily, radii, spacing } from '@/theme';

import type { ObjetivoPeso } from '../domain/progresoPersonal';

const DIAMETRO = 104;
const GROSOR = 8;
const RADIO = (DIAMETRO - GROSOR) / 2;
const CIRCUNFERENCIA = 2 * Math.PI * RADIO;

type TarjetaObjetivoProps = {
  objetivo: ObjetivoPeso;
};

/** Bandera mínima dibujada con vistas, sin depender de iconografía externa. */
function IconoBandera() {
  return (
    <View style={estilos.bandera}>
      <View style={estilos.banderaPano} />
      <View style={estilos.banderaAsta} />
    </View>
  );
}

/**
 * Avance del peso hacia la meta declarada con anillo de progreso.
 * Sin meta el anillo queda vacío y el pie informa el dato faltante.
 */
export function TarjetaObjetivo({ objetivo }: TarjetaObjetivoProps) {
  const avance = Math.min(Math.max(objetivo.progreso, 0), 1);
  const centro = DIAMETRO / 2;

  return (
    <View style={estilos.tarjeta}>
      <View style={estilos.cabecera}>
        <Text style={estilos.etiqueta}>OBJETIVO</Text>
        <IconoBandera />
      </View>

      <View style={estilos.anillo}>
        <Svg height={DIAMETRO} width={DIAMETRO}>
          <Circle
            cx={centro}
            cy={centro}
            fill="none"
            r={RADIO}
            stroke={colors.surfaceElevated}
            strokeWidth={GROSOR}
          />
          {avance > 0 ? (
            <Circle
              cx={centro}
              cy={centro}
              fill="none"
              r={RADIO}
              stroke={colors.supportViolet}
              strokeDasharray={`${CIRCUNFERENCIA} ${CIRCUNFERENCIA}`}
              strokeDashoffset={CIRCUNFERENCIA * (1 - avance)}
              strokeLinecap="round"
              strokeWidth={GROSOR}
              transform={`rotate(-90 ${centro} ${centro})`}
            />
          ) : null}
        </Svg>

        <View pointerEvents="none" style={estilos.centroAnillo}>
          {objetivo.estado === 'sin-meta' || objetivo.etiquetaRecorrido === null ? (
            <Text style={estilos.sinDato}>Sin registro</Text>
          ) : (
            <>
              <Text style={estilos.recorrido}>{objetivo.etiquetaRecorrido}</Text>
              <Text style={estilos.unidad}>KG</Text>
            </>
          )}
        </View>
      </View>

      <Text style={estilos.pie}>
        {objetivo.etiquetaMeta ??
          (objetivo.estado === 'sin-mediciones'
            ? 'Sin mediciones todavía'
            : 'Sin meta de peso definida')}
      </Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  anillo: {
    alignItems: 'center',
    alignSelf: 'center',
    height: DIAMETRO,
    justifyContent: 'center',
    marginTop: spacing.sm,
    width: DIAMETRO,
  },
  bandera: {
    height: 12,
    width: 12,
  },
  banderaAsta: {
    backgroundColor: colors.textMuted,
    bottom: 0,
    left: 0,
    position: 'absolute',
    top: 0,
    width: 1.5,
  },
  banderaPano: {
    backgroundColor: colors.supportViolet,
    borderTopRightRadius: 2,
    height: 6,
    left: 1.5,
    position: 'absolute',
    top: 0,
    width: 8,
  },
  cabecera: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  centroAnillo: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  etiqueta: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 10,
    letterSpacing: 1.2,
  },
  pie: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 12,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  recorrido: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 26,
  },
  sinDato: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 11,
    textAlign: 'center',
  },
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    flex: 1,
    padding: spacing.md,
  },
  unidad: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 9,
    letterSpacing: 1,
  },
});
