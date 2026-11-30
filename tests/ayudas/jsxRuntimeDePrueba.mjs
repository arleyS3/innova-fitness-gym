/**
 * Sustituto de `react/jsx-runtime` para las pruebas.
 *
 * El paquete de React se publica como CommonJS y Node no detecta `jsx`/`jsxs` como exportaciones
 * nombradas en esa ruta, así que el JSX compilado de los componentes se arma con `createElement`.
 */
import { createElement } from 'react';

export { Fragment } from 'react';

/**
 * Arma un elemento con la firma del runtime automático de JSX.
 *
 * @param tipo - Componente o etiqueta del elemento.
 * @param props - Props del elemento, incluidos sus hijos.
 * @param clave - Clave opcional del elemento en una lista.
 * @returns El elemento de React.
 */
function elemento(tipo, props, clave) {
  const { children, ...resto } = props ?? {};

  return createElement(
    tipo,
    clave === undefined ? resto : { ...resto, key: clave },
    ...(children === undefined ? [] : [children]),
  );
}

export const jsx = elemento;

export const jsxs = elemento;
