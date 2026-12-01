import { StyleSheet, View } from 'react-native';
import type { DimensionValue } from 'react-native';

import { Esqueleto } from '@/components/atoms/Esqueleto';
import { colors, radii, spacing } from '@/theme';

import { TIPOS_AVISO } from '../domain/preferenciasAviso';

/**
 * Alturas del esqueleto de Configuración de cuenta, tomadas de los estilos del formulario real.
 *
 * `ALTO_ENTRADA` y `ALTO_FILA_AVISO` son el `minHeight` de `entrada` y de `filaAviso`; el resto
 * son los renglones de texto del formulario: `tituloSeccion` (Outfit bold 17, sin `lineHeight`
 * declarado, ≈20), `ayudaSeccion` (13/18) y `notaCorreo` (12/16 en dos renglones).
 */
const ALTO_TITULO = 20;
const ALTO_AYUDA = 18;
const ALTO_NOTA = 32;
const ALTO_ENTRADA = 48;
const ALTO_FILA_AVISO = 52;
const ALTO_BOTON = 52;

/** Campo sin ayuda: 8 de `marginTop` + 16 de etiqueta + 4 de separación + 48 de entrada. */
const ALTO_CAMPO_SIN_AYUDA = spacing.sm + 16 + spacing.xs + ALTO_ENTRADA;
/** Campo con su línea de ayuda: lo anterior más 14 de ayuda y 4 de separación. */
const ALTO_CAMPO_CON_AYUDA = ALTO_CAMPO_SIN_AYUDA + 14 + spacing.xs;
/**
 * Alto de cada fila de campos: el promedio de los cinco —nombre sin ayuda, cuatro con ayuda—
 * para reservarlos todos con una sola lista: (76 + 4 × 94) / 5 ≈ 90.
 */
const ALTO_CAMPO = Math.round((ALTO_CAMPO_SIN_AYUDA + 4 * ALTO_CAMPO_CON_AYUDA) / 5);

/** Cantidad de campos de «Datos personales»: nombre, teléfono, fecha, objetivo y talla. */
const CAMPOS = 5;
/** Un interruptor por tipo de aviso, la misma lista que dibuja el formulario real. */
const AVISOS = TIPOS_AVISO.length;

/** Props de un bloque del esqueleto. */
type PropiedadesBloque = {
  /** Alto del bloque, en píxeles. */
  alto: number;
  /** Ancho del bloque; por defecto ocupa la tarjeta. */
  ancho?: DimensionValue;
};

/**
 * Bloque del esqueleto con la superficie del tema.
 *
 * @param props - Props del bloque.
 * @param props.alto - Alto del bloque, en píxeles.
 * @param props.ancho - Ancho del bloque.
 * @returns El bloque.
 */
function Bloque({ alto, ancho = '100%' }: PropiedadesBloque) {
  return <View accessible={false} style={[estilos.bloque, { height: alto, width: ancho }]} />;
}

/**
 * Tarjeta de datos personales pendiente.
 *
 * Conserva la caja de `estilos.tarjeta` —mismo relleno, radio y separación— con un bloque por
 * campo, de modo que la tarjeta mide lo mismo antes y después de cargar.
 *
 * @returns La tarjeta del esqueleto.
 */
function TarjetaDatosEsqueleto() {
  return (
    <View accessible={false} style={estilos.tarjeta}>
      <Bloque alto={ALTO_TITULO} ancho="42%" />
      <Bloque alto={ALTO_AYUDA} ancho="88%" />
      <Esqueleto
        altoFila={ALTO_CAMPO}
        etiqueta="Cargando tus datos personales"
        estilo={estilos.campos}
        filas={CAMPOS}
      />
      <Bloque alto={ALTO_NOTA} ancho="92%" />
    </View>
  );
}

/**
 * Tarjeta de avisos internos pendiente.
 *
 * @returns La tarjeta del esqueleto.
 */
function TarjetaAvisosEsqueleto() {
  return (
    <View accessible={false} style={estilos.tarjeta}>
      <Bloque alto={ALTO_TITULO} ancho="38%" />
      <Bloque alto={ALTO_AYUDA * 3} ancho="94%" />
      <Esqueleto
        altoFila={ALTO_FILA_AVISO}
        etiqueta="Cargando tus avisos"
        estilo={estilos.filasAviso}
        filas={AVISOS}
      />
    </View>
  );
}

/**
 * Fila de acciones pendiente: «Cancelar» y «Guardar», con los anchos mínimos reales.
 *
 * @returns La fila del esqueleto.
 */
function AccionesEsqueleto() {
  return (
    <View accessible={false} style={estilos.acciones}>
      <Bloque alto={ALTO_BOTON} ancho={130} />
      <Bloque alto={ALTO_BOTON} ancho={160} />
    </View>
  );
}

/**
 * Esqueleto del formulario de Configuración de cuenta.
 *
 * Se dibuja mientras las dos consultas están pendientes: dos tarjetas con la geometría del
 * formulario real y la fila de acciones, así el contenido no salta cuando llegan los datos. Un
 * pendiente no es un error: ese estado lo sigue mostrando la pantalla.
 *
 * @returns El esqueleto del formulario.
 */
export function EsqueletoConfiguracionCuenta() {
  return (
    <View
      accessibilityLabel="Cargando tu configuración"
      accessibilityLiveRegion="polite"
      accessibilityState={{ busy: true }}
      style={estilos.contenedor}
    >
      <TarjetaDatosEsqueleto />
      <TarjetaAvisosEsqueleto />
      <AccionesEsqueleto />
    </View>
  );
}

const estilos = StyleSheet.create({
  acciones: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'flex-end',
    marginTop: spacing.xs,
  },
  bloque: {
    backgroundColor: colors.surfaceOverlay,
    borderRadius: radii.sm,
  },
  // La tarjeta real separa los campos con su `gap` más el `marginTop` de cada campo.
  campos: {
    gap: spacing.smPlus,
    paddingVertical: 0,
  },
  contenedor: {
    gap: spacing.md,
  },
  // Las filas de aviso reales van pegadas, separadas sólo por su borde superior.
  filasAviso: {
    gap: 0,
    paddingVertical: 0,
  },
  // Misma caja que `estilos.tarjeta` del formulario: relleno, radio, borde y separación.
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.xs,
    marginBottom: spacing.md,
    padding: spacing.md,
  },
});
