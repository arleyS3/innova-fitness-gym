/**
 * Sustituto mínimo de `react-native-svg` para las pruebas.
 *
 * El paquete real arrastra React Native y no se puede interpretar en Node. La prueba no dibuja el
 * degradado de la portada, solo necesita que existan los elementos del árbol.
 */

/** Marcador del contenedor `Svg`. */
export default function Svg() {
  return null;
}

/** Marcador de `Defs`. */
export function Defs() {
  return null;
}

/** Marcador de `LinearGradient`. */
export function LinearGradient() {
  return null;
}

/** Marcador de `Path`: los iconos de acción se reconocen por su trazo. */
export function Path() {
  return null;
}

/** Marcador de `Rect`. */
export function Rect() {
  return null;
}

/** Marcador de `Stop`. */
export function Stop() {
  return null;
}
