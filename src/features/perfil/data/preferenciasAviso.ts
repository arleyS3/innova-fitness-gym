import type { SupabaseClient } from '@supabase/supabase-js';

import { preferenciasDesdeFilas, type PreferenciaAviso } from '../domain/preferenciasAviso.ts';

/**
 * Lee las preferencias de aviso del titular.
 *
 * Una cuenta sin filas guardadas recibe todos los avisos: la ausencia de fila significa «activo».
 *
 * @param cliente - Cliente de Supabase ya autenticado.
 * @param usuarioId - Identificador de la cuenta titular.
 * @returns Una preferencia por tipo de aviso.
 */
export async function obtenerPreferenciasAviso(
  cliente: SupabaseClient,
  usuarioId: string,
): Promise<PreferenciaAviso[]> {
  const { data, error } = await cliente
    .from('preferencia_aviso')
    .select('tipo, activo')
    .eq('user_id', usuarioId);

  if (error) {
    throw new Error(error.message);
  }

  return preferenciasDesdeFilas((data ?? []) as { tipo: string; activo: boolean }[]);
}

/**
 * Guarda la decisión de la cuenta sobre cada tipo de aviso.
 *
 * Escribe directo sobre `public.preferencia_aviso`: las políticas de la tabla limitan lectura y
 * escritura a las filas de quien llama, y el tipo lo valida la restricción de la propia tabla.
 * El upsert reusa la fila de `(user_id, tipo)` en lugar de acumular una por guardado.
 *
 * @param cliente - Cliente de Supabase ya autenticado.
 * @param usuarioId - Identificador de la cuenta titular.
 * @param preferencias - Preferencias elegidas en la pantalla.
 * @throws {Error} Si la base rechaza la escritura.
 */
export async function guardarPreferenciasAviso(
  cliente: SupabaseClient,
  usuarioId: string,
  preferencias: readonly PreferenciaAviso[],
): Promise<void> {
  const filas = preferencias.map((preferencia) => ({
    user_id: usuarioId,
    tipo: preferencia.tipo,
    activo: preferencia.activo,
  }));

  const { error } = await cliente
    .from('preferencia_aviso')
    .upsert(filas, { onConflict: 'user_id,tipo' });

  if (error) {
    throw new Error(error.message);
  }
}
