import type { Clase, SesionClase } from '@/features/clases/domain/Clase';

/**
 * Indexa las clases del catálogo por el identificador de su sesión.
 *
 * La pantalla de reservas resuelve así la portada de cada tarjeta con el catálogo que ya tiene
 * en caché, sin una consulta por reserva.
 *
 * @param sesiones - Sesiones del catálogo, cada una con su clase.
 * @returns Mapa de identificador de sesión a clase; vacío si no hay sesiones.
 */
export function construirClasesPorSesion(sesiones: SesionClase[]): Map<string, Clase> {
  const clases = new Map<string, Clase>();

  for (const sesion of sesiones) {
    clases.set(sesion.id, sesion.clase);
  }

  return clases;
}
