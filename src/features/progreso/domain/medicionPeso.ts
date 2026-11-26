/** Límites del peso que la base acepta para una medición. */
export const PESO_MEDICION_MINIMO_KG = 30;
export const PESO_MEDICION_MAXIMO_KG = 400;

/**
 * Valida el peso escrito antes de guardarlo.
 *
 * Vive en el dominio para poder probarlo sin React ni Supabase.
 *
 * @param texto - Lo escrito por la persona, con coma o punto.
 * @returns El peso en kilogramos, o un mensaje de error legible.
 */
export function interpretarPesoMedicion(texto: string): { pesoKg: number } | { error: string } {
  const limpio = texto.trim().replace(',', '.');

  if (!limpio) {
    return { error: 'Ingresá tu peso.' };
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
