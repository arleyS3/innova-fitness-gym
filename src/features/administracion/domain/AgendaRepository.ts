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
}
