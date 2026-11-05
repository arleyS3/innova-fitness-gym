import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { colors, fontFamily, spacing } from '@/theme';

import { calcularEscalaPeso, type PuntoPeso } from '../domain/progresoPersonal';

/** Alto total del área del gráfico, incluido el margen de las marcas del eje. */
const ALTURA = 196;
const MARGEN_SUPERIOR = 14;
const MARGEN_INFERIOR = 10;
const MARGEN_IZQUIERDO = 30;
const MARGEN_DERECHO = 10;

type GraficaPesoProps = {
  puntos: PuntoPeso[];
  metaPesoKg: number | null;
  meses: string[];
};

/** Formatea un peso para el globo del valor actual, con coma decimal. */
function pesoLegible(valor: number): string {
  return `${valor.toFixed(1).replace('.', ',')} kg`;
}

/**
 * Gráfico de líneas de la evolución de peso con la meta punteada.
 * Es geometría real: usa react-native-svg porque el diseño la requiere.
 */
export function GraficaPeso({ puntos, metaPesoKg, meses }: GraficaPesoProps) {
  const [ancho, setAncho] = useState(0);

  const escala = calcularEscalaPeso(
    puntos.map((punto) => punto.pesoKg),
    metaPesoKg,
  );
  const rango = escala.maximo - escala.minimo === 0 ? 1 : escala.maximo - escala.minimo;
  const altoUtil = ALTURA - MARGEN_SUPERIOR - MARGEN_INFERIOR;
  const anchoUtil = Math.max(ancho - MARGEN_IZQUIERDO - MARGEN_DERECHO, 1);

  function posicionY(valor: number): number {
    return MARGEN_SUPERIOR + ((escala.maximo - valor) / rango) * altoUtil;
  }

  function posicionX(indice: number): number {
    if (puntos.length <= 1) {
      return MARGEN_IZQUIERDO + anchoUtil / 2;
    }

    return MARGEN_IZQUIERDO + (indice / (puntos.length - 1)) * anchoUtil;
  }

  const trazado = puntos
    .map((punto, indice) => {
      const comando = indice === 0 ? 'M' : 'L';

      return `${comando}${posicionX(indice).toFixed(1)} ${posicionY(punto.pesoKg).toFixed(1)}`;
    })
    .join(' ');

  const ultimo = puntos[puntos.length - 1];
  const lineaMeta = metaPesoKg === null ? null : { valor: metaPesoKg, y: posicionY(metaPesoKg) };
  const yUltimo = posicionY(ultimo.pesoKg);
  const xUltimo = posicionX(puntos.length - 1);
  const globoAncho = 62;
  const globoX = Math.min(Math.max(xUltimo - globoAncho / 2, MARGEN_IZQUIERDO), ancho - globoAncho);
  const globoY = Math.max(yUltimo - 30, 0);

  const resumen =
    `Evolución de peso en kilogramos: ${pesoLegible(puntos[0].pesoKg)} al inicio y ` +
    `${pesoLegible(ultimo.pesoKg)} ahora. ` +
    (metaPesoKg === null ? 'Sin meta de peso definida.' : `Meta ${pesoLegible(metaPesoKg)}.`);

  return (
    <View style={estilos.contenedor}>
      <View
        accessibilityLabel={resumen}
        accessibilityRole="image"
        onLayout={(evento) => setAncho(evento.nativeEvent.layout.width)}
        style={estilos.area}
      >
        {ancho > 0 ? (
          <Svg height={ALTURA} width={ancho}>
            {escala.ticks.map((tick) => (
              <Line
                key={`guia-${tick}`}
                stroke={colors.divider}
                strokeWidth={1}
                x1={MARGEN_IZQUIERDO}
                x2={ancho - MARGEN_DERECHO}
                y1={posicionY(tick)}
                y2={posicionY(tick)}
              />
            ))}

            {escala.ticks.map((tick) => (
              <SvgText
                fill={colors.textMuted}
                fontFamily={fontFamily.plusJakartaSans.regular}
                fontSize={10}
                key={`marca-${tick}`}
                textAnchor="end"
                x={MARGEN_IZQUIERDO - 8}
                y={posicionY(tick) + 3}
              >
                {tick}
              </SvgText>
            ))}

            {lineaMeta === null ? null : (
              <>
                <Line
                  stroke={colors.textMuted}
                  strokeDasharray="5 4"
                  strokeWidth={1.5}
                  x1={MARGEN_IZQUIERDO}
                  x2={ancho - MARGEN_DERECHO}
                  y1={lineaMeta.y}
                  y2={lineaMeta.y}
                />
                <Rect
                  fill={colors.surfaceElevated}
                  height={20}
                  rx={10}
                  width={78}
                  x={ancho - MARGEN_DERECHO - 78}
                  y={lineaMeta.y - 24}
                />
                <SvgText
                  fill={colors.textSecondary}
                  fontFamily={fontFamily.plusJakartaSans.semiBold}
                  fontSize={9}
                  textAnchor="middle"
                  x={ancho - MARGEN_DERECHO - 39}
                  y={lineaMeta.y - 11}
                >
                  {`META ${lineaMeta.valor.toFixed(0)} KG`}
                </SvgText>
              </>
            )}

            <Path d={trazado} fill="none" stroke={colors.supportViolet} strokeWidth={2.5} />

            {puntos.slice(0, -1).map((punto, indice) => (
              <Circle
                cx={posicionX(indice)}
                cy={posicionY(punto.pesoKg)}
                fill={colors.supportViolet}
                key={`${punto.fecha}-${indice}`}
                r={3}
              />
            ))}

            <Circle
              cx={xUltimo}
              cy={yUltimo}
              fill={colors.background}
              r={5}
              stroke={colors.supportViolet}
              strokeWidth={2.5}
            />

            <Rect
              fill={colors.surfaceElevated}
              height={22}
              rx={11}
              width={globoAncho}
              x={globoX}
              y={globoY}
            />
            <SvgText
              fill={colors.text}
              fontFamily={fontFamily.plusJakartaSans.semiBold}
              fontSize={10}
              textAnchor="middle"
              x={globoX + globoAncho / 2}
              y={globoY + 15}
            >
              {pesoLegible(ultimo.pesoKg)}
            </SvgText>
          </Svg>
        ) : (
          <View style={estilos.medidor} />
        )}
      </View>

      <View accessible={false} style={estilos.ejeMeses}>
        {meses.map((mes) => (
          <Text key={mes} style={estilos.mes}>
            {mes}
          </Text>
        ))}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  area: {
    width: '100%',
  },
  contenedor: {
    marginTop: spacing.xs,
    width: '100%',
  },
  ejeMeses: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingLeft: MARGEN_IZQUIERDO,
    paddingRight: MARGEN_DERECHO,
  },
  medidor: {
    height: ALTURA,
  },
  mes: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 10,
  },
});
