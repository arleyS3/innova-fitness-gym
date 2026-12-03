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
   * Devuelve todas las sesiones de un rango semiabierto, ordenadas por inicio y por id.
   *
   * La agenda semanal pide el rango de una semana de Lima —lunes 00:00 al lunes siguiente
   * 00:00— en vez de filtrar la lista corta de próximas: el domingo completo entra y la semana
   * próxima queda fuera. La lectura pide lotes al servidor con una llave (inicio, id) hasta
   * terminar el rango, así el tamaño de la página no recorta la semana; la pantalla no pagina
   * filas.
   *
   * @param desde - Primer instante incluido.
   * @param hasta - Primer instante excluido.
   * @returns Sesiones del rango con su clase e instructor.
   */
  listarEnRango(desde: Date, hasta: Date): Promise<SesionAgenda[]>;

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
