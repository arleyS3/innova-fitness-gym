/**
 * Sustituto parcial de `react` para las pruebas de componentes.
 *
 * Los componentes de la app se invocan como funciones y su árbol se lee sin montar React, así que
 * `useState` no tiene un despachador real. Este doble conserva el estado entre pasadas de render
 * y la prueba vuelve a invocar el componente después de disparar un evento, igual que haría React.
 */
import * as React from 'react';

export const { createElement, Fragment, isValidElement } = React;

let estados = [];
let posicion = 0;

/**
 * Descarta el estado guardado: cada montaje de una prueba empieza desde cero.
 */
export function reiniciarEstadoDePrueba() {
  estados = [];
  posicion = 0;
}

/**
 * Invoca el componente como una pasada de render, con el estado del montaje actual.
 *
 * @param componente - Componente que se quiere recorrer.
 * @param props - Props con las que se dibuja.
 * @returns El árbol de elementos de la vista.
 */
export function renderizar(componente, props) {
  posicion = 0;

  return componente(props);
}

/**
 * Doble de `useState`: conserva el valor entre pasadas y devuelve la función que lo actualiza.
 *
 * @param valorInicial - Valor de la primera pasada, o función que lo calcula.
 * @returns El valor guardado y su actualizador.
 */
export function useState(valorInicial) {
  const indice = posicion++;

  if (!(indice in estados)) {
    estados[indice] = typeof valorInicial === 'function' ? valorInicial() : valorInicial;
  }

  function actualizar(nuevo) {
    estados[indice] = typeof nuevo === 'function' ? nuevo(estados[indice]) : nuevo;
  }

  return [estados[indice], actualizar];
}
