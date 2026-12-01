import { StyleSheet, View } from 'react-native';
import type { DimensionValue, ViewStyle } from 'react-native';

import { colors, radii, spacing, useDispositivoSocio } from '@/theme';

/**
 * Alto del lienzo del gráfico real: `GraficaPeso` dibuja su SVG con `ALTO = 168`.
 * Se repite acá para que el esqueleto reserve exactamente esa altura.
 */
const ALTO_GRAFICA = 168;
/** Diámetro del anillo de `TarjetaObjetivo`, con su grosor de 8 px. */
const DIAMETRO_ANILLO = 104;

type BloqueProps = {
  alto: number;
  ancho?: DimensionValue;
};

/** Bloque base del esqueleto: superficie del tema con el radio del componente final. */
function Bloque({ alto, ancho = '100%' }: BloqueProps) {
  return <View style={[estilos.bloque, { height: alto, width: ancho }]} />;
}

type TarjetaProps = {
  /** Estilo extra: `flex: 1` cuando la tarjeta comparte fila con su hermana. */
  estilo?: ViewStyle;
};

/**
 * Cabecera del bloque de evolución: titular y pill de tendencia.
 *
 * En móvil el titular cae en dos renglones; en escritorio entra en uno, con la altura del
 * `lineHeight` real (34 px).
 */
function CabeceraEsqueleto({ tituloEnDosLineas }: { tituloEnDosLineas: boolean }) {
  return (
    <View accessible={false} style={estilos.filaTitulo}>
      <View style={estilos.tituloBloque}>
        {tituloEnDosLineas ? (
          <>
            <Bloque alto={26} ancho="92%" />
            <Bloque alto={26} ancho="58%" />
          </>
        ) : (
          <Bloque alto={34} ancho="58%" />
        )}
      </View>
      <Bloque alto={30} ancho={78} />
    </View>
  );
}

/**
 * Tarjeta del gráfico de peso.
 *
 * Reserva las cinco piezas de `GraficaPeso` —cabecera de cifras, barra de avance, lienzo y
 * pie— con los altos del componente real: rótulo 12, cifra 36, chip 20, barra 5, lienzo 168.
 */
function TarjetaGraficaEsqueleto() {
  return (
    <View accessible={false} style={estilos.tarjetaGrafica}>
      <View style={estilos.cabeceraTarjeta}>
        <View style={estilos.cifras}>
          <Bloque alto={12} ancho="42%" />
          <Bloque alto={36} ancho="58%" />
          <Bloque alto={20} ancho="86%" />
        </View>
        <View style={estilos.meta}>
          <Bloque alto={12} ancho={56} />
          <Bloque alto={20} ancho={72} />
        </View>
      </View>

      <Bloque alto={5} />

      <Bloque alto={ALTO_GRAFICA} />

      <View style={estilos.filaPie}>
        <Bloque alto={16} ancho="52%" />
        <Bloque alto={16} ancho={72} />
      </View>
    </View>
  );
}

/**
 * Tarjeta «Objetivo»: etiqueta, anillo y pie, con los mismos 8 px de separación que la real.
 */
function TarjetaObjetivoEsqueleto({ estilo }: TarjetaProps) {
  return (
    <View accessible={false} style={[estilos.tarjeta, estilo]}>
      <Bloque alto={12} ancho="60%" />
      <View style={estilos.anillo} />
      <Bloque alto={16} ancho="48%" />
    </View>
  );
}

/**
 * Tarjeta «Tiempo entrenando»: ícono con su insignia, cifra grande y nivel.
 *
 * Las separaciones son las de la tarjeta real: 16 px entre ícono, cifra y rótulo, y 2 px del
 * rótulo a su nivel.
 */
function TarjetaTiempoEsqueleto({ estilo }: TarjetaProps) {
  return (
    <View accessible={false} style={[estilos.tarjeta, estilos.tarjetaTiempo, estilo]}>
      <View style={estilos.cabeceraTiempo}>
        <View style={estilos.cuadroIcono} />
        <Bloque alto={24} ancho={24} />
      </View>
      <Bloque alto={41} ancho="46%" />
      <View style={estilos.textosNivel}>
        <Bloque alto={12} ancho="62%" />
        <Bloque alto={16} ancho="78%" />
      </View>
    </View>
  );
}

/**
 * Franja del resumen semanal: ícono, título con su detalle y segmentos de 22 px.
 */
function TarjetaSemanalEsqueleto() {
  return (
    <View accessible={false} style={estilos.tarjetaSemanal}>
      <View style={estilos.cuadroIcono} />
      <View style={estilos.textosSemana}>
        <Bloque alto={20} ancho="72%" />
        <Bloque alto={16} ancho="92%" />
      </View>
      <View style={estilos.segmentos}>
        {[0, 1, 2, 3].map((indice) => (
          <View key={indice} style={estilos.segmento} />
        ))}
      </View>
    </View>
  );
}

/**
 * Concentrador de la grilla real: columna principal con la gráfica y el resumen semanal, y el
 * rail de 340 px con las dos tarjetas.
 */
function EsqueletoEscritorio() {
  return (
    <View accessible={false} style={estilos.grilla}>
      <View style={estilos.principal}>
        <CabeceraEsqueleto tituloEnDosLineas={false} />
        <TarjetaGraficaEsqueleto />
        <TarjetaSemanalEsqueleto />
      </View>

      <View style={estilos.rail}>
        <TarjetaObjetivoEsqueleto />
        <TarjetaTiempoEsqueleto />
      </View>
    </View>
  );
}

/** Columna única de móvil: la estructura que la pantalla conserva en pantallas angostas. */
function EsqueletoMovil() {
  return (
    <>
      <CabeceraEsqueleto tituloEnDosLineas />
      <TarjetaGraficaEsqueleto />
      <View accessible={false} style={estilos.filaTarjetas}>
        <TarjetaObjetivoEsqueleto estilo={estilos.tarjetaEnFila} />
        <TarjetaTiempoEsqueleto estilo={estilos.tarjetaEnFila} />
      </View>
      <TarjetaSemanalEsqueleto />
    </>
  );
}

/**
 * Concentrador de la carga inicial de Progreso.
 *
 * Copia la geometría del contenido final —una columna en móvil, grilla con rail en
 * escritorio— para que el cambio de esqueleto a contenido no mueva ningún bloque. Es estático a
 * propósito: `DESIGN.md` pide un placeholder sin brillos ni movimiento, y la carga se anuncia
 * con `accessibilityState={{ busy: true }}`.
 */
export function EsqueletoProgreso() {
  const { esEscritorio } = useDispositivoSocio();

  return (
    <View
      accessibilityLabel="Cargando tu progreso"
      accessibilityLiveRegion="polite"
      accessibilityState={{ busy: true }}
      style={estilos.contenedor}
    >
      {esEscritorio ? <EsqueletoEscritorio /> : <EsqueletoMovil />}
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
    width: DIAMETRO_ANILLO,
  },
  bloque: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.sm,
  },
  cabeceraTarjeta: {
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  cabeceraTiempo: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cifras: {
    flex: 1,
    gap: spacing.sm,
  },
  contenedor: {
    gap: spacing.lg,
  },
  cuadroIcono: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    height: 36,
    width: 36,
  },
  filaPie: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  filaTarjetas: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  filaTitulo: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  grilla: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.lg,
  },
  meta: {
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  principal: {
    flex: 1,
    gap: spacing.lg,
    minWidth: 0,
  },
  rail: {
    gap: spacing.lg,
    // Ancho del rail de escritorio de la pantalla (`estilosEscritorio.lateral`).
    width: 340,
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
    gap: spacing.sm,
    padding: spacing.md,
  },
  tarjetaEnFila: {
    flex: 1,
  },
  tarjetaGrafica: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    gap: spacing.smPlus,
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
  tarjetaTiempo: {
    gap: spacing.md,
  },
  textosNivel: {
    gap: spacing.xxs,
  },
  textosSemana: {
    flex: 1,
    gap: spacing.xxs,
  },
  tituloBloque: {
    flex: 1,
    gap: spacing.sm,
  },
});
