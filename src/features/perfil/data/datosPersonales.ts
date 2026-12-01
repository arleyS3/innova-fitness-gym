import type { SupabaseClient } from '@supabase/supabase-js';

import type { DatosPersonales } from '../domain/datosPersonales.ts';

/** Columnas de `public.profiles` que Configuración de cuenta lee y escribe. */
const COLUMNAS_EDITABLES = 'nombre_visible, telefono, fecha_nacimiento, objetivo_peso, talla_cm';

/** Fila de `public.profiles` con los nombres que usa la base. */
type FilaPerfil = {
  nombre_visible: string | null;
  telefono: string | null;
  fecha_nacimiento: string | null;
  objetivo_peso: string | null;
  talla_cm: number | null;
};

/**
 * Traduce la fila del perfil a los datos editables del dominio.
 *
 * @param fila - Fila de `public.profiles`, o `null` si la cuenta todavía no tiene perfil.
 * @returns Los datos personales con los campos vacíos en `null`.
 */
export function datosPersonalesDesdeFila(fila: FilaPerfil | null): DatosPersonales {
  return {
    nombreVisible: fila?.nombre_visible?.trim() ?? '',
    telefono: fila?.telefono ?? null,
    fechaNacimiento: fila?.fecha_nacimiento ?? null,
    objetivoPeso: (fila?.objetivo_peso as DatosPersonales['objetivoPeso']) ?? null,
    tallaCm: fila?.talla_cm ?? null,
  };
}

/**
 * Lee los datos personales editables del titular.
 *
 * @param cliente - Cliente de Supabase ya autenticado.
 * @param usuarioId - Identificador de la cuenta titular.
 * @returns Los datos guardados; si todavía no hay fila, los campos quedan vacíos.
 */
export async function obtenerDatosPersonales(
  cliente: SupabaseClient,
  usuarioId: string,
): Promise<DatosPersonales> {
  const { data, error } = await cliente
    .from('profiles')
    .select(COLUMNAS_EDITABLES)
    .eq('user_id', usuarioId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return datosPersonalesDesdeFila((data as FilaPerfil | null) ?? null);
}

/**
 * Guarda los datos personales del titular con la función validada de la base.
 *
 * No se usa el `update` directo: la validación y los mensajes en español viven en
 * `public.actualizar_datos_personales`, que además escribe sólo la fila de quien llama.
 *
 * @param cliente - Cliente de Supabase ya autenticado.
 * @param datos - Datos ya validados por `validarDatosPersonales`.
 * @throws {Error} Con el mensaje de validación que devuelve la base.
 */
export async function guardarDatosPersonales(
  cliente: SupabaseClient,
  datos: DatosPersonales,
): Promise<void> {
  const { error } = await cliente.rpc('actualizar_datos_personales', {
    p_nombre_visible: datos.nombreVisible,
    p_telefono: datos.telefono,
    p_fecha_nacimiento: datos.fechaNacimiento,
    p_objetivo_peso: datos.objetivoPeso,
    p_talla_cm: datos.tallaCm,
  });

  if (error) {
    throw new Error(error.message);
  }
}
