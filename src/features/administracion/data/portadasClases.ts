import type { SupabaseClient } from '@supabase/supabase-js';

/** Bucket público donde viven las portadas del catálogo. */
const BUCKET = 'portadas-clases';

/** Extensión aceptada por tipo MIME. */
const EXTENSIONES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Archivo elegido en el dispositivo, tal como lo entrega el selector de imágenes. */
export type ArchivoPortada = {
  uri: string;
  mimeType?: string | null;
  nombre?: string | null;
};

/**
 * Resuelve la extensión del archivo a partir de su tipo MIME o de su nombre.
 *
 * @param mimeType - Tipo informado por el selector, si existe.
 * @param nombre - Nombre original del archivo, si existe.
 * @returns Una extensión aceptada por el bucket; `jpg` cuando no hay dato suficiente.
 */
export function extensionPortada(mimeType?: string | null, nombre?: string | null): string {
  if (mimeType && EXTENSIONES[mimeType]) {
    return EXTENSIONES[mimeType];
  }

  const extensionDelNombre = nombre?.split('.').pop()?.toLowerCase();

  if (extensionDelNombre && ['jpg', 'jpeg', 'png', 'webp'].includes(extensionDelNombre)) {
    return extensionDelNombre === 'jpeg' ? 'jpg' : extensionDelNombre;
  }

  return 'jpg';
}

/**
 * Sube la portada de una clase al bucket público y devuelve su URL.
 *
 * El panel web entrega un `blob:` y el móvil un `file:`; en ambos casos se lee con `fetch` para
 * enviarlo al almacenamiento. La política del bucket exige el rol `admin` para escribir.
 *
 * @param cliente - Cliente de Supabase con la sesión de quien administra.
 * @param archivo - Archivo elegido en el dispositivo.
 * @param codigo - Código de la clase, usado para nombrar el objeto.
 * @returns La URL pública de la portada subida.
 */
export async function subirPortadaClase(
  cliente: SupabaseClient,
  archivo: ArchivoPortada,
  codigo: string,
): Promise<string> {
  const respuesta = await fetch(archivo.uri);
  const contenido = await respuesta.blob();
  const extension = extensionPortada(archivo.mimeType ?? contenido.type, archivo.nombre);
  const prefijo = codigo.trim().toLowerCase() || 'clase';
  const ruta = `${prefijo}-${Date.now()}.${extension}`;

  const { error } = await cliente.storage.from(BUCKET).upload(ruta, contenido, {
    contentType: archivo.mimeType ?? contenido.type ?? 'image/jpeg',
    upsert: true,
  });

  if (error) {
    throw new Error(error.message);
  }

  const { data } = cliente.storage.from(BUCKET).getPublicUrl(ruta);

  return data.publicUrl;
}
