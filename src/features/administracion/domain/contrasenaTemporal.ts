/** Letras sin caracteres ambiguos (sin O, o, I, l) más dígitos y dos símbolos. */
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz';
const DIGITOS = '23456789';
const SIMBOLOS = '!@';
const ALFABETO = LETRAS + DIGITOS + SIMBOLOS;

/** Largo fijo de la contraseña temporal. */
const LARGO = 16;

/**
 * Devuelve un índice al azar entre 0 y `limite - 1`.
 *
 * Usa `crypto.getRandomValues` cuando existe y cae a `Math.random` solo si no está: la
 * contraseña se muestra una vez y la cambia la persona, así que no es un secreto de larga vida.
 *
 * @param limite - Cantidad de valores posibles.
 * @returns Un entero en el rango pedido.
 */
function azar(limite: number): number {
  const cripto = globalThis.crypto;

  if (cripto && typeof cripto.getRandomValues === 'function') {
    const bytes = new Uint32Array(1);
    cripto.getRandomValues(bytes);
    return bytes[0] % limite;
  }

  return Math.floor(Math.random() * limite);
}

/**
 * Genera la contraseña temporal de una cuenta nueva.
 *
 * Garantiza al menos una letra y un dígito, para que cumpla la regla mínima de la función de
 * alta, y nunca incluye espacios ni caracteres que se confunden al dictarlos.
 *
 * @returns Una contraseña de 16 caracteres.
 */
export function generarContrasenaTemporal(): string {
  const caracteres = [
    DIGITOS[azar(DIGITOS.length)],
    LETRAS[azar(LETRAS.length)],
    ...Array.from({ length: LARGO - 2 }, () => ALFABETO[azar(ALFABETO.length)]),
  ];

  for (let i = caracteres.length - 1; i > 0; i -= 1) {
    const j = azar(i + 1);
    [caracteres[i], caracteres[j]] = [caracteres[j], caracteres[i]];
  }

  return caracteres.join('');
}
