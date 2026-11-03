import { StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, spacing, typography } from '@/theme';

import {
  type CumplimientoSemanal,
  type TiempoEntrenando,
  porcentajeCumplimiento,
} from '../domain/progresoPersonal';

type TarjetaResumenSemanalProps = {
  cumplimiento: CumplimientoSemanal;
  tiempo: TiempoEntrenando;
};

/** Progreso de la barra cuando existe una meta; se calcula solo con valores reales. */
function avanceCumplimiento(cumplimiento: CumplimientoSemanal): number {
  if (cumplimiento.objetivo === null || cumplimiento.objetivo <= 0) {
    return 0;
  }

  return Math.min(cumplimiento.cumplidas / cumplimiento.objetivo, 1);
}

/**
 * Resumen semanal de la meta de sesiones y del tiempo entrenando.
 * Cada dato faltante se informa con texto, nunca solo con color.
 */
export function TarjetaResumenSemanal({ cumplimiento, tiempo }: TarjetaResumenSemanalProps) {
  const porcentaje = porcentajeCumplimiento(cumplimiento);
  const mostrarBarra = porcentaje !== null;

  return (
    <View style={estilos.tarjeta}>
      <Text style={estilos.etiqueta}>ESTA SEMANA</Text>

      <View style={estilos.fila}>
        <Text style={estilos.tituloFila}>Meta de sesiones</Text>
        <Text style={estilos.valor}>
          {porcentaje === null ? cumplimiento.detalle : `${cumplimiento.detalle} · ${porcentaje} %`}
        </Text>
      </View>

      {mostrarBarra ? (
        <View
          accessibilityLabel={`Cumplimiento semanal: ${cumplimiento.detalle}`}
          accessibilityRole="progressbar"
          accessibilityValue={{
            max: cumplimiento.objetivo ?? 0,
            min: 0,
            now: cumplimiento.cumplidas,
          }}
          style={estilos.barraFondo}
        >
          <View style={[estilos.barraAvance, { flex: avanceCumplimiento(cumplimiento) }]} />
          <View style={{ flex: 1 - avanceCumplimiento(cumplimiento) }} />
        </View>
      ) : null}

      <View style={estilos.separador} />

      <View style={estilos.fila}>
        <Text style={estilos.tituloFila}>Tiempo entrenando</Text>
        <Text style={estilos.valor}>{tiempo.detalle}</Text>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  barraAvance: {
    backgroundColor: colors.selection,
    borderRadius: 4,
  },
  barraFondo: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: 4,
    flexDirection: 'row',
    height: 8,
    marginTop: spacing.sm,
    overflow: 'hidden',
  },
  etiqueta: {
    ...typography.label,
    color: colors.supportViolet,
    letterSpacing: 1.5,
  },
  fila: {
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  separador: {
    backgroundColor: colors.divider,
    height: 1,
    marginVertical: spacing.md,
  },
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: 20,
    borderWidth: 1,
    padding: spacing.md,
  },
  tituloFila: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 13,
  },
  valor: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 18,
  },
});
