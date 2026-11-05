import { StyleSheet, View } from 'react-native';
import type { DimensionValue } from 'react-native';

import { colors, radii, spacing } from '@/theme';

const DIAMETRO_ANILLO = 104;

type BloqueProps = {
  alto: number;
  ancho?: DimensionValue;
};

/** Bloque base del esqueleto: superficie del tema con el radio del componente final. */
function Bloque({ alto, ancho = '100%' }: BloqueProps) {
  return <View style={[estilos.bloque, { height: alto, width: ancho }]} />;
}

/**
 * Esqueleto de la carga inicial de Progreso.
 *
 * Conserva la estructura aproximada del contenido final (titular, tarjeta del
 * gráfico, tarjetas cuadradas y resumen semanal) con superficies y radios del
 * tema. Es estático a propósito: `DESIGN.md` pide un placeholder sin brillos ni
 * movimiento, y la carga se anuncia con `accessibilityState={{ busy: true }}`.
 */
export function EsqueletoProgreso() {
  return (
    <View
      accessibilityLabel="Cargando tu progreso"
      accessibilityLiveRegion="polite"
      accessibilityState={{ busy: true }}
      style={estilos.contenedor}
    >
      <View accessible={false} style={estilos.filaTitulo}>
        <View style={estilos.tituloBloque}>
          <Bloque alto={26} ancho="92%" />
          <Bloque alto={26} ancho="58%" />
        </View>
        <Bloque alto={30} ancho={78} />
      </View>

      <View accessible={false} style={estilos.tarjeta}>
        <Bloque alto={16} ancho="55%" />
        <View style={estilos.areaGrafica}>
          <Bloque alto={150} />
        </View>
        <View style={estilos.divisor} />
        <View style={estilos.filaPie}>
          <Bloque alto={12} ancho="52%" />
          <Bloque alto={12} ancho={72} />
        </View>
      </View>

      <View accessible={false} style={estilos.filaTarjetas}>
        {['objetivo', 'tiempo'].map((clave) => (
          <View key={clave} style={estilos.tarjetaCuadrada}>
            <Bloque alto={12} ancho="60%" />
            <View style={estilos.anillo} />
            <Bloque alto={12} ancho="48%" />
          </View>
        ))}
      </View>

      <View accessible={false} style={estilos.tarjetaSemanal}>
        <View style={estilos.cuadroIcono} />
        <View style={estilos.textosSemana}>
          <Bloque alto={14} ancho="72%" />
          <Bloque alto={11} ancho="92%" />
        </View>
        <View style={estilos.segmentos}>
          {[0, 1, 2, 3].map((indice) => (
            <View key={indice} style={estilos.segmento} />
          ))}
        </View>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  anillo: {
    alignSelf: 'center',
    borderColor: colors.surfaceElevated,
    borderRadius: DIAMETRO_ANILLO / 2,
    borderWidth: 8,
    height: DIAMETRO_ANILLO,
    marginVertical: spacing.md,
    width: DIAMETRO_ANILLO,
  },
  areaGrafica: {
    marginTop: spacing.md,
  },
  bloque: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.sm,
  },
  contenedor: {
    gap: spacing.md,
  },
  cuadroIcono: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    height: 36,
    width: 36,
  },
  divisor: {
    backgroundColor: colors.divider,
    height: 1,
    marginVertical: spacing.smPlus,
  },
  filaPie: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  filaTarjetas: {
    flexDirection: 'row',
    gap: spacing.smPlus,
  },
  filaTitulo: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  segmento: {
    backgroundColor: colors.divider,
    borderRadius: 3,
    height: 22,
    width: 7,
  },
  segmentos: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    padding: spacing.md,
  },
  tarjetaCuadrada: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    flex: 1,
    gap: spacing.sm,
    padding: spacing.md,
  },
  tarjetaSemanal: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.smPlus,
    padding: spacing.md,
  },
  textosSemana: {
    flex: 1,
    gap: spacing.sm,
  },
  tituloBloque: {
    flex: 1,
    gap: spacing.sm,
  },
});
