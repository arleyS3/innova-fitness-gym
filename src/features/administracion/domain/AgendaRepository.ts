import type { EntradaSesion, SesionAgenda } from './agenda';

/** Contrato de la agenda de sesiones para el panel. */
export interface AgendaRepository {
  /**
   * Devuelve las sesiones próximas, ordenadas por inicio.
   *
   * @param desde - Instante a partir del cual se listan.
   * @returns Sesiones futuras con su clase e instructor.
   */
  listarProximas(desde: Date): Promise<SesionAgenda[]>;

  /**
   * Crea una sesión o la serie semanal completa.
   *
   * @param entrada - Datos validados con fecha, hora y repetición.
   * @returns Cuántas sesiones se crearon.
   */
  crear(entrada: EntradaSesion): Promise<number>;

  /**
   * Cambia cupo, sala e instructor de una sesión ya programada.
   *
   * @param sesionId - Sesión a modificar.
   * @param cupo - Cupo nuevo de la sesión.
   * @param sala - Sala nueva, o `null` para dejarla vacía.
   * @param instructorId - Cuenta del instructor que la dicta.
   */
  actualizarSesion(
    sesionId: string,
    cupo: number,
    sala: string | null,
    instructorId: string,
  ): Promise<void>;

  /**
   * Cancela una sesión sin reservas.
   *
   * @param sesionId - Sesión a eliminar.
   * @throws {Error} Si la sesión todavía tiene reservas.
   */
  cancelar(sesionId: string): Promise<void>;
}
