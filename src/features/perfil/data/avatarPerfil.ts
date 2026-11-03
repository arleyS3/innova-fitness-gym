import type { SupabaseClient } from '@supabase/supabase-js';

/** Bucket privado donde viven las fotos de perfil. */
export const BUCKET_AVATARES = 'profile-avatars';

/** Validez de la URL firmada, en segundos. */
const VALIDEZ_FIRMA = 3600;

/**
 * Lee la ruta del avatar del titular y la convierte en una URL firmada.
 *
 * @param cliente - Cliente de Supabase ya autenticado.
 * @param usuarioId - Identificador del titular.
 * @returns URL firmada temporal, o `null` si no hay foto guardada.
 */
export async function obtenerUrlAvatar(
  cliente: SupabaseClient,
  usuarioId: string,
): Promise<string | null> {
  const { data, error } = await cliente
    .from('profiles')
    .select('avatar_path')
    .eq('user_id', usuarioId)
    .maybeSingle();

  if (error) {
    return null;
  }

  const ruta = (data as { avatar_path?: string | null } | null)?.avatar_path;

  if (!ruta) {
    return null;
  }

  const { data: firmada } = await cliente.storage
    .from(BUCKET_AVATARES)
    .createSignedUrl(ruta, VALIDEZ_FIRMA);

  return firmada?.signedUrl ?? null;
}

/**
 * Sube la imagen elegida, la asocia al perfil y devuelve la nueva ruta.
 *
 * El archivo se guarda siempre en `{usuarioId}/avatar.jpg`, la única ruta que
 * habilitan las políticas del bucket, así que reemplazar la foto no acumula
 * archivos huérfanos.
 *
 * @param cliente - Cliente de Supabase ya autenticado.
 * @param usuarioId - Identificador del titular.
 * @param uri - Ruta local de la imagen elegida.
 * @throws {Error} Si la subida o la actualización del perfil fallan.
 */
export async function subirAvatar(
  cliente: SupabaseClient,
  usuarioId: string,
  uri: string,
): Promise<string> {
  // En React Native el archivo se sube con FormData; `arrayBuffer` no siempre
  // devuelve los bytes reales de una URI local.
  const formulario = new FormData();
  formulario.append('file', {
    name: 'avatar.jpg',
    type: 'image/jpeg',
    uri,
  } as unknown as Blob);

  const ruta = `${usuarioId}/avatar.jpg`;

  const { error: errorSubida } = await cliente.storage
    .from(BUCKET_AVATARES)
    .upload(ruta, formulario, { contentType: 'image/jpeg', upsert: true });

  if (errorSubida) {
    throw new Error(errorSubida.message);
  }

  // `upsert` cubre el caso de un usuario que todavía no tenía fila en profiles,
  // donde un `update` no habría fallado pero no habría guardado nada.
  const { error: errorPerfil } = await cliente
    .from('profiles')
    .upsert({ avatar_path: ruta, user_id: usuarioId }, { onConflict: 'user_id' });

  if (errorPerfil) {
    throw new Error(errorPerfil.message);
  }

  return ruta;
}
