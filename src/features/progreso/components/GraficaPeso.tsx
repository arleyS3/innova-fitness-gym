import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Line,
  Path,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

import { colors, fontFamily, radii, spacing } from '@/theme';

import { calcularEscalaPeso, calcularImc, type PuntoPeso } from '../domain/progresoPersonal';

/** Alto del área del gráfico, con margen para las etiquetas de mes. */
const ALTO = 168;
const MARGEN_SUPERIOR = 14;
const MARGEN_INFERIOR = 26;
const ANIMACION_ENTRADA = 220;
const ANIMACION_PULSO = 2600;
const MARGENES_LATERALES = 14;
/** Después de cuatro semanas sin medir, la tarjeta invita a registrar el peso. */
const DIAS_PARA_INVITAR = 28;

/** Objetivo de peso declarado por el socio en el alta. */
export type ObjetivoPesoGrafica = 'bajar' | 'subir' | 'mantener';

type GraficaPesoProps = {
  puntos: PuntoPeso[];
  metaPesoKg: number | null;
  meses: string[];
  objetivoPeso?: ObjetivoPesoGrafica | null;
  tallaCm?: number | null;
  /** Abre el formulario con el que se define o cambia la meta de peso. */
  alEditarMeta: () => void;
};

/** Formatea un peso con coma decimal y una décima. */
function pesoLegible(valor: number): string {
  return `${valor.toFixed(1).replace('.', ',')} kg`;
}

/** Formatea una variación con signo, para el chip del delta. */
function variacionLegible(valor: number): string {
  const signo = valor > 0 ? '+' : '−';
  return `${signo}${Math.abs(valor).toFixed(1).replace('.', ',')} kg`;
}

type ResumenPeso = {
  actual: number;
  delta: number;
  avance: number | null;
  favorBaja: boolean;
};

/**
 * Resume los puntos en lo que muestra la cabecera: peso actual, cuánto cambió desde la
 * primera medición y qué porcentaje del camino a la meta está recorrido.
 *
 * @param puntos - Mediciones ordenadas de más vieja a más nueva.
 * @param metaPesoKg - Meta de peso del socio, si la definió.
 * @returns Las cifras de la cabecera, sin inventar valores cuando falta la meta.
 */
function resumirPeso(
  puntos: PuntoPeso[],
  metaPesoKg: number | null,
  objetivoPeso: ObjetivoPesoGrafica | null,
): ResumenPeso | null {
  if (puntos.length === 0) {
    return null;
  }

  const primero = puntos[0].pesoKg;
  const actual = puntos[puntos.length - 1].pesoKg;
  const delta = actual - primero;
  // El objetivo declarado manda; sin él se mantiene la deducción por la meta de peso.
  const favorBaja =
    objetivoPeso === null
      ? metaPesoKg === null
        ? actual < primero
        : metaPesoKg < actual
      : objetivoPeso !== 'subir';
  const recorrido = Math.abs(primero - actual);
  const total = metaPesoKg === null ? 0 : Math.abs(primero - metaPesoKg);

  return {
    actual,
    delta,
    avance: total > 0 ? Math.min(1, recorrido / total) : null,
    favorBaja,
  };
}

/**
 * Gráfica de evolución de peso con la dirección C del diseño: cifra protagonista, barra de
 * avance, curva que se dibuja y un solo punto anotado en la última medición.
 *
 * La animación respeta `prefers-reduced-motion`: si el sistema pide movimiento reducido, la
 * gráfica aparece completa en el primer cuadro. La línea une los puntos reales —no se suaviza—
 * para que nunca insinúe un peso que no se midió.
 */
export function GraficaPeso({
  alEditarMeta,
  puntos,
  metaPesoKg,
  meses,
  objetivoPeso = null,
  tallaCm = null,
}: GraficaPesoProps) {
  const [ancho, setAncho] = useState(0);
  // Se fija al montar: la tarjeta no cambia de texto mientras está abierta.
  const [ahora] = useState(() => Date.now());
  const [entrada] = useState(() => new Animated.Value(0.85));
  const [pulso] = useState(() => new Animated.Value(0));

  const resumen = resumirPeso(puntos, metaPesoKg, objetivoPeso ?? null);
  const escala = calcularEscalaPeso(
    puntos.map((punto) => punto.pesoKg),
    metaPesoKg,
  );
  const rango = escala.maximo - escala.minimo === 0 ? 1 : escala.maximo - escala.minimo;
  const altoUtil = ALTO - MARGEN_SUPERIOR - MARGEN_INFERIOR;
  const anchoUtil = Math.max(ancho - MARGENES_LATERALES * 2, 1);

  function posicionY(valor: number): number {
    return MARGEN_SUPERIOR + ((escala.maximo - valor) / rango) * altoUtil;
  }

  function posicionX(indice: number): number {
    if (puntos.length <= 1) {
      return MARGENES_LATERALES + anchoUtil / 2;
    }

    return MARGENES_LATERALES + (indice / (puntos.length - 1)) * anchoUtil;
  }

  const trazado = puntos
    .map((punto, indice) => {
      const comando = indice === 0 ? 'M' : 'L';

      return `${comando}${posicionX(indice).toFixed(1)} ${posicionY(punto.pesoKg).toFixed(1)}`;
    })
    .join(' ');

  const ultimo = puntos.length - 1;
  const xUltimo = ultimo >= 0 ? posicionX(ultimo) : 0;
  const yUltimo = ultimo >= 0 ? posicionY(puntos[ultimo].pesoKg) : 0;
  const area =
    puntos.length > 1
      ? `${trazado} L${posicionX(ultimo).toFixed(1)} ${(ALTO - MARGEN_INFERIOR).toFixed(1)} L${MARGENES_LATERALES} ${(ALTO - MARGEN_INFERIOR).toFixed(1)} Z`
      : '';

  useEffect(() => {
    let cancelado = false;

    void AccessibilityInfo.isReduceMotionEnabled().then((reducir) => {
      if (cancelado) {
        return;
      }

      if (reducir) {
        entrada.setValue(1);
        return;
      }

      Animated.timing(entrada, {
        duration: ANIMACION_ENTRADA,
        toValue: 1,
        useNativeDriver: false,
      }).start();

      Animated.loop(
        Animated.sequence([
          Animated.timing(pulso, {
            duration: ANIMACION_PULSO,
            toValue: 1,
            useNativeDriver: false,
          }),
          Animated.timing(pulso, { duration: 0, toValue: 0, useNativeDriver: false }),
        ]),
      ).start();
    });

    return () => {
      cancelado = true;
      entrada.stopAnimation();
      pulso.stopAnimation();
    };
  }, [entrada, pulso]);

  if (resumen === null) {
    return (
      <Text style={estilos.mensaje}>Todavía no hay mediciones suficientes para la gráfica.</Text>
    );
  }

  const mesesVisibles = meses.slice(-puntos.length);
  const saltarEtiquetas = puntos.length > 4 ? 2 : 1;
  const deltaFavorable = resumen.favorBaja ? resumen.delta <= 0 : resumen.delta >= 0;
  const imc = calcularImc(resumen.actual, tallaCm);
  const ultimaFecha = puntos[ultimo]?.fecha;
  const diasSinMedir =
    ultimaFecha === undefined
      ? null
      : Math.floor((ahora - Date.parse(ultimaFecha)) / (24 * 60 * 60 * 1000));
  const semanasSinMedir =
    diasSinMedir !== null && diasSinMedir >= DIAS_PARA_INVITAR
      ? Math.floor(diasSinMedir / 7)
      : null;

  return (
    <View style={estilos.bloque}>
      <View style={estilos.cabecera}>
        <View style={estilos.izquierda}>
          <Text style={estilos.rotulo}>Tu peso hoy</Text>
          <Text
            accessibilityLabel={`Peso actual ${pesoLegible(resumen.actual)}`}
            style={estilos.cifra}
          >
            {resumen.actual.toFixed(1).replace('.', ',')}
            <Text style={estilos.unidad}>kg</Text>
          </Text>
          <View style={[estilos.chip, !deltaFavorable && estilos.chipNeutro]}>
            <Text style={[estilos.textoChip, !deltaFavorable && estilos.textoChipNeutro]}>
              {`${resumen.delta > 0 ? '▲' : '▼'} ${variacionLegible(resumen.delta)} desde la primera medición`}
            </Text>
          </View>
          {imc === null ? null : (
            <Text style={estilos.imc}>
              {`IMC ${imc.valor.toFixed(1).replace('.', ',')} · ${imc.etiqueta}`}
            </Text>
          )}
        </View>

        <View style={estilos.derecha}>
          <Text style={estilos.rotulo}>Meta</Text>
          <Text style={estilos.meta}>
            {metaPesoKg === null ? 'Sin definir' : pesoLegible(metaPesoKg)}
          </Text>
          {metaPesoKg === null ? null : (
            <Text
              style={estilos.falta}
            >{`faltan ${pesoLegible(Math.abs(resumen.actual - metaPesoKg))}`}</Text>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={alEditarMeta}
            style={({ pressed }) => [estilos.accionMeta, pressed && estilos.accionMetaPresionada]}
          >
            <Text style={estilos.textoAccionMeta}>
              {metaPesoKg === null ? 'Definir meta' : 'Editar meta'}
            </Text>
          </Pressable>
        </View>
      </View>

      {resumen.avance === null ? null : (
        <View
          accessibilityLabel={`${Math.round(resumen.avance * 100)} por ciento del camino a la meta`}
          accessibilityRole="progressbar"
          accessibilityValue={{ max: 100, min: 0, now: Math.round(resumen.avance * 100) }}
          style={estilos.barra}
        >
          <View
            style={[estilos.barraRelleno, { width: `${Math.max(3, resumen.avance * 100)}%` }]}
          />
        </View>
      )}

      <View onLayout={(evento) => setAncho(evento.nativeEvent.layout.width)} style={estilos.lienzo}>
        {ancho > 0 ? (
          <Animated.View style={{ opacity: entrada }}>
            <Svg height={ALTO} width={ancho}>
              <Defs>
                <LinearGradient id="degradadoPeso" x1="0" x2="0" y1="0" y2="1">
                  <Stop offset="0" stopColor={colors.supportViolet} stopOpacity={0.34} />
                  <Stop offset="1" stopColor={colors.supportViolet} stopOpacity={0} />
                </LinearGradient>
              </Defs>

              <Path d={area} fill="url(#degradadoPeso)" />

              <Path
                d={trazado}
                fill="none"
                stroke={colors.supportViolet}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
              />

              {puntos.map((punto, indice) => (
                <Circle
                  cx={posicionX(indice)}
                  cy={posicionY(punto.pesoKg)}
                  fill={colors.background}
                  key={`${punto.fecha}-${indice}`}
                  r={indice === ultimo ? 5.5 : 3.5}
                  stroke={colors.supportViolet}
                  strokeWidth={2}
                />
              ))}

              <PuntoPulso cx={xUltimo} cy={yUltimo} progreso={pulso} />

              {mesesVisibles.map((mes, indice) =>
                indice % saltarEtiquetas === 0 || indice === puntos.length - 1 ? (
                  <SvgText
                    fill={colors.textMuted}
                    fontFamily={fontFamily.plusJakartaSans.medium}
                    fontSize={10}
                    key={`${mes}-${indice}`}
                    textAnchor="middle"
                    x={posicionX(indice)}
                    y={ALTO - 6}
                  >
                    {mes.toUpperCase()}
                  </SvgText>
                ) : null,
              )}

              {metaPesoKg === null ? null : (
                <Line
                  stroke={colors.textMuted}
                  strokeDasharray="5 5"
                  strokeWidth={1.2}
                  x1={MARGENES_LATERALES}
                  x2={ancho - MARGENES_LATERALES}
                  y1={posicionY(metaPesoKg)}
                  y2={posicionY(metaPesoKg)}
                />
              )}
            </Svg>
          </Animated.View>
        ) : null}
      </View>

      {semanasSinMedir === null ? null : (
        <Text style={estilos.invitacion}>
          {`Hace ${semanasSinMedir} ${semanasSinMedir === 1 ? 'semana' : 'semanas'} que no registrás tu peso.`}
        </Text>
      )}

      <View style={estilos.pie}>
        <Text style={estilos.textoPie}>
          {metaPesoKg === null
            ? 'Definí una meta de peso para ver tu avance'
            : deltaFavorable
              ? 'Avanzás hacia tu meta de peso'
              : 'Tu peso se aleja de la meta'}
        </Text>
        {metaPesoKg === null ? null : (
          <Text style={[estilos.estado, !deltaFavorable && estilos.estadoNeutro]}>
            {deltaFavorable ? 'EN CAMINO' : 'A REVISAR'}
          </Text>
        )}
      </View>
    </View>
  );
}

/**
 * Anillo que late sobre la última medición.
 *
 * react-native-web inyecta `collapsable: false` en su `useAnimatedProps` y react-native-svg
 * lo reenvía al `<path>` del DOM, donde React lo denuncia como atributo no booleano. Por eso
 * el valor animado se lee acá como número: el resto de la gráfica no se vuelve a renderizar.
 */
function PuntoPulso({ cx, cy, progreso }: { cx: number; cy: number; progreso: Animated.Value }) {
  const [latido, setLatido] = useState(0);

  useEffect(() => {
    const suscripcion = progreso.addListener(({ value }) => setLatido(value));

    return () => progreso.removeListener(suscripcion);
  }, [progreso]);

  return (
    <Circle
      cx={cx}
      cy={cy}
      fill="none"
      opacity={latido * 0.8}
      r={14}
      stroke={colors.supportViolet}
      strokeWidth={2}
    />
  );
}

const estilos = StyleSheet.create({
  bloque: {
    gap: spacing.smPlus,
  },
  cabecera: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  izquierda: {
    flex: 1,
    minWidth: 0,
  },
  derecha: {
    alignItems: 'flex-end',
  },
  rotulo: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 10,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  cifra: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 32,
    letterSpacing: -1,
    lineHeight: 36,
  },
  unidad: {
    color: colors.textMuted,
    fontFamily: fontFamily.outfit.medium,
    fontSize: 13,
    letterSpacing: 0,
  },
  chip: {
    alignSelf: 'flex-start',
    backgroundColor: colors.successVeil,
    borderRadius: radii.pill,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: 3,
  },
  chipNeutro: {
    backgroundColor: colors.surfaceOverlay,
  },
  textoChip: {
    color: colors.successBright,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 11,
  },
  textoChipNeutro: {
    color: colors.textMuted,
  },
  meta: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 16,
    lineHeight: 20,
  },
  falta: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 11,
  },
  accionMeta: {
    marginTop: spacing.xs,
    paddingVertical: 2,
  },
  accionMetaPresionada: {
    opacity: 0.7,
  },
  textoAccionMeta: {
    color: colors.supportBlue,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 11,
  },
  barra: {
    backgroundColor: colors.surfaceOverlay,
    borderRadius: radii.pill,
    height: 5,
    overflow: 'hidden',
  },
  barraRelleno: {
    backgroundColor: colors.supportViolet,
    borderRadius: radii.pill,
    height: '100%',
  },
  lienzo: {
    minHeight: ALTO,
  },
  pie: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  textoPie: {
    color: colors.textSecondary,
    flex: 1,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12,
  },
  estado: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 11,
    letterSpacing: 0.6,
  },
  estadoNeutro: {
    color: colors.textMuted,
  },
  invitacion: {
    color: colors.supportBlue,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 12,
    marginTop: spacing.xs,
  },
  imc: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 11,
    marginTop: spacing.xs,
  },
  mensaje: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12,
  },
});
