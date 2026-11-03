import { StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, spacing } from '@/theme';

import { formatearFechaCorta, formatearPesoKg, type PuntoPeso } from '../domain/progresoPersonal';

const ALTURA_GRAFICA = 160;
const MARGEN_ESCALA = 0.15;

type GraficaPesoProps = {
  puntos: PuntoPeso[];
  metaPesoKg: number | null;
};

/**
 * Evolución de peso como columnas, con la meta como línea de referencia.
 * No usa librerías de gráficas: se compone con las vistas y tokens del tema.
 */
export function GraficaPeso({ puntos, metaPesoKg }: GraficaPesoProps) {
  const valores = puntos.map((punto) => punto.pesoKg);
  const referencias = metaPesoKg === null ? valores : [...valores, metaPesoKg];
  const minimo = Math.min(...referencias);
  const maximo = Math.max(...referencias);
  const rango = maximo - minimo === 0 ? 1 : maximo - minimo;
  const piso = Math.max(minimo - rango * MARGEN_ESCALA, 0);
  const techo = maximo + rango * MARGEN_ESCALA;
  const escala = techo - piso;

  function alturaDe(valor: number): number {
    return Math.max(((valor - piso) / escala) * ALTURA_GRAFICA, 2);
  }

  const primero = puntos[0];
  const ultimo = puntos[puntos.length - 1];
  const mostrarValores = puntos.length <= 6;
  const resumenAccesible =
    `Evolución de peso en kilogramos entre el ${formatearFechaCorta(primero.fecha)} ` +
    `y el ${formatearFechaCorta(ultimo.fecha)}: empezó en ${formatearPesoKg(primero.pesoKg)} ` +
    `y ahora está en ${formatearPesoKg(ultimo.pesoKg)}. ` +
    (metaPesoKg === null ? 'Sin meta de peso definida.' : `Meta: ${formatearPesoKg(metaPesoKg)}.`);

  return (
    <View
      accessibilityLabel={resumenAccesible}
      accessibilityRole="image"
      style={estilos.contenedor}
    >
      <View accessible={false} style={estilos.areaBarras}>
        {metaPesoKg === null ? null : (
          <View pointerEvents="none" style={[estilos.lineaMeta, { bottom: alturaDe(metaPesoKg) }]}>
            <Text style={estilos.etiquetaMeta}>Meta {formatearPesoKg(metaPesoKg)}</Text>
          </View>
        )}

        <View style={estilos.filaBarras}>
          {puntos.map((punto, indice) => (
            <View key={`${punto.fecha}-${indice}`} style={estilos.columna}>
              {mostrarValores ? (
                <Text style={estilos.valorBarra}>{punto.pesoKg.toFixed(1).replace('.', ',')}</Text>
              ) : null}
              <View style={[estilos.barra, { height: alturaDe(punto.pesoKg) }]} />
            </View>
          ))}
        </View>
      </View>

      <View accessible={false} style={estilos.ejeInferior}>
        <Text style={estilos.etiquetaEje}>{formatearFechaCorta(primero.fecha)}</Text>
        <Text style={estilos.leyenda}>Kilogramos (kg)</Text>
        <Text style={estilos.etiquetaEje}>{formatearFechaCorta(ultimo.fecha)}</Text>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  areaBarras: {
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
    height: ALTURA_GRAFICA + 22,
    justifyContent: 'flex-end',
    marginTop: spacing.sm,
    position: 'relative',
  },
  barra: {
    backgroundColor: colors.selection,
    borderRadius: 4,
    minWidth: 8,
    width: '100%',
  },
  columna: {
    alignItems: 'center',
    flex: 1,
    gap: 4,
    justifyContent: 'flex-end',
    maxWidth: 48,
  },
  contenedor: {
    marginTop: spacing.sm,
    width: '100%',
  },
  ejeInferior: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  etiquetaEje: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 11,
  },
  etiquetaMeta: {
    color: colors.supportViolet,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 11,
  },
  filaBarras: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: 6,
    height: ALTURA_GRAFICA,
    justifyContent: 'space-around',
  },
  leyenda: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 11,
  },
  lineaMeta: {
    alignItems: 'flex-end',
    borderTopColor: colors.supportViolet,
    borderTopWidth: 1,
    left: 0,
    position: 'absolute',
    right: 0,
  },
  valorBarra: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 10,
  },
});
