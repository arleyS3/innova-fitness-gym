/** Límites del peso que la base acepta para una medición y para la meta de peso. */
export const PESO_MEDICION_MINIMO_KG = 30;
export const PESO_MEDICION_MAXIMO_KG = 400;

/**
 * Lee el peso escrito y lo deja dentro del rango admitido.
 *
 * Las mediciones y la meta comparten el mismo formato de entrada y el mismo rango; sólo cambia
 * el texto que se muestra cuando todavía no se escribió nada.
 *
 * @param texto - Lo escrito por la persona, con coma o punto.
 * @param mensajeVacio - Mensaje en español para el campo vacío.
 * @returns El peso en kilogramos, o un mensaje de error legible.
 */
function interpretarPesoEnRango(
  texto: string,
  mensajeVacio: string,
): { pesoKg: number } | { error: string } {
  const limpio = texto.trim().replace(',', '.');

  if (!limpio) {
    return { error: mensajeVacio };
  }

  const pesoKg = Number(limpio);

  if (!Number.isFinite(pesoKg)) {
    return { error: 'Usá un número, por ejemplo 72,5.' };
  }

  if (pesoKg < PESO_MEDICION_MINIMO_KG || pesoKg > PESO_MEDICION_MAXIMO_KG) {
    return { error: `Entre ${PESO_MEDICION_MINIMO_KG} y ${PESO_MEDICION_MAXIMO_KG} kg.` };
  }

  return { pesoKg };
}

/**
 * Valida el peso escrito antes de guardarlo.
 *
 * Vive en el dominio para poder probarlo sin React ni Supabase.
 *
 * @param texto - Lo escrito por la persona, con coma o punto.
 * @returns El peso en kilogramos, o un mensaje de error legible.
 */
export function interpretarPesoMedicion(texto: string): { pesoKg: number } | { error: string } {
  return interpretarPesoEnRango(texto, 'Ingresá tu peso.');
}

/**
 * Valida el peso objetivo escrito antes de guardarlo.
 *
 * Acepta la misma entrada que una medición —coma o punto decimal, 30-400 kg— porque la meta se
 * escribe con el mismo hábito que el pesaje.
 *
 * @param texto - Lo escrito por la persona, con coma o punto.
 * @returns El peso objetivo en kilogramos, o un mensaje de error legible.
 */
export function interpretarMetaPeso(texto: string): { pesoKg: number } | { error: string } {
  return interpretarPesoEnRango(texto, 'Ingresá tu meta de peso.');
}

/**
 * Escribe un peso ya guardado en su campo de edición, con coma decimal.
 *
 * Lo comparten la meta y el pesaje: corregir un peso se escribe con el mismo hábito que definirlo.
 *
 * @param pesoKg - Peso en kilogramos, tal como quedó guardado.
 * @returns El texto para precargar el campo.
 */
export function pesoMedicionATexto(pesoKg: number): string {
  return pesoKg.toFixed(1).replace('.', ',');
}

/**
 * Escribe la meta vigente en el campo de edición, con coma decimal.
 *
 * @param metaPesoKg - Meta actual del titular, o `null` si todavía no la definió.
 * @returns El texto para precargar el campo; vacío cuando no hay meta.
 */
export function metaPesoATexto(metaPesoKg: number | null): string {
  return metaPesoKg === null ? '' : pesoMedicionATexto(metaPesoKg);
}
