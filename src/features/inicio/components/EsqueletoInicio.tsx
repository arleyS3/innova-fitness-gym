import { StyleSheet } from 'react-native';

import { Esqueleto } from '@/components/atoms/Esqueleto';
import { colors, radii, spacing } from '@/theme';

/**
 * Alturas de los esqueletos del Inicio, tomadas de los estilos reales que reemplazan.
 *
 * El pendiente ocupa el mismo hueco que el dato, así que el contenido no se mueve cuando llega
 * la respuesta: la cifra de la tarjeta de métrica mide el `lineHeight` de `valorMetrica` (36), la
 * cifra de las clases reservadas el de `textoReservas` (20), el resumen de escritorio el de
 * `typography.body` (21) y la tarjeta de la próxima clase el alto de `insigniaClase`
 * (10 + 13 + 4 + 18 + 10 = 55) dentro del relleno de `tarjetaClase`.
 */
const ALTO_VALOR_METRICA = 36;
const ALTO_LINEA_RESERVAS = 20;
const ALTO_LINEA_RESUMEN = 21;
const ALTO_INSIGNIA_CLASE = 55;

/** Props de los esqueletos que anuncian la cifra que van a ocupar. */
type PropiedadesEtiqueta = {
  /** Etiqueta accesible del estado de carga. */
  etiqueta: string;
};

/**
 * Cifra del bento de métricas mientras el resumen está pendiente.
 *
 * Reemplaza al guion que sustituía el dato: el bloque mide lo mismo que el número real gracias al
 * `lineHeight` de `valorMetrica` y se apoya en el relleno que ya aporta la tarjeta.
 *
 * @param props - Props del esqueleto.
 * @param props.etiqueta - Etiqueta accesible del estado de carga.
 * @returns El bloque de la cifra.
 */
export function EsqueletoValorMetrica({ etiqueta }: PropiedadesEtiqueta) {
  return (
    <Esqueleto
      altoFila={ALTO_VALOR_METRICA}
      etiqueta={etiqueta}
      estilo={{ paddingVertical: 0, width: 64 }}
      filas={1}
    />
  );
}

/**
 * Renglón de las clases reservadas de la semana.
 *
 * Ocupa el ancho que deja la caja del ícono, con el alto del texto al que reemplaza.
 *
 * @returns El renglón del esqueleto.
 */
export function EsqueletoClasesReservadas() {
  return (
    <Esqueleto
      altoFila={ALTO_LINEA_RESERVAS}
      etiqueta="Cargando tus clases reservadas"
      estilo={{ flex: 1, paddingVertical: 0 }}
      filas={1}
    />
  );
}

/**
 * Renglón del resumen de actividad del Inicio de escritorio.
 *
 * @returns El renglón del esqueleto.
 */
export function EsqueletoResumenActividad() {
  return (
    <Esqueleto
      altoFila={ALTO_LINEA_RESUMEN}
      etiqueta="Cargando tu actividad"
      estilo={{ paddingVertical: 0, width: '56%' }}
      filas={1}
    />
  );
}

/**
 * Tarjeta de la próxima clase mientras el resumen está pendiente.
 *
 * Conserva la caja de `tarjetaClase` (fondo, radio y relleno de 16) con una fila del alto de la
 * insignia del día y la hora, de modo que la tarjeta mide lo mismo antes y después de cargar.
 *
 * @returns La tarjeta del esqueleto.
 */
export function EsqueletoProximaClase() {
  return (
    <Esqueleto
      altoFila={ALTO_INSIGNIA_CLASE}
      etiqueta="Cargando tu próxima clase"
      estilo={estilos.tarjetaClase}
      filas={1}
    />
  );
}

const estilos = StyleSheet.create({
  // Misma caja que `tarjetaClase` en la pantalla: el esqueleto mide 16 + 55 + 16 = 87.
  tarjetaClase: {
    backgroundColor: colors.surfaceBar,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
});
