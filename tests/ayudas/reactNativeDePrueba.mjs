/**
 * Sustituto mínimo de `react-native` para las pruebas.
 *
 * React Native no se puede interpretar en Node, así que las pruebas que ejecutan un componente
 * de la app cambian el paquete por estos dobles. Los componentes son marcadores: la prueba
 * recorre el árbol de elementos que devuelve el componente y lee sus props sin montar nada.
 */

/** Ancho de pantalla con el que se resuelven los estilos de cada prueba. */
export const ANCHO_PRUEBA = 390;

/** Plataforma simulada: la app se mide como la web del socio por debajo del corte de tableta. */
export const Platform = {
  OS: 'web',
  select: (opciones) => opciones.web ?? opciones.native ?? opciones.default,
};

/**
 * Dimensiones de una pantalla de teléfono.
 *
 * @returns El ancho, alto y escalas que espera `useDispositivoSocio`.
 */
export function useWindowDimensions() {
  return { fontScale: 1, height: 844, scale: 2, width: ANCHO_PRUEBA };
}

/** Estilos sin registro: la app solo necesita el objeto que devuelve `create`. */
export const StyleSheet = {
  create: (estilos) => estilos,
  flatten: (estilos) => estilos,
  hairlineWidth: 1,
};

/** Marcadores de los componentes nativos; la prueba lee sus props en el árbol. */
export function ActivityIndicator() {
  return null;
}

/** Marcador de `Image`: la portada se reconoce por ser el elemento del árbol. */
export function Image() {
  return null;
}

/** Marcador de `Pressable`. */
export function Pressable() {
  return null;
}

/** Marcador de `Text`. */
export function Text() {
  return null;
}

/** Marcador de `View`. */
export function View() {
  return null;
}
