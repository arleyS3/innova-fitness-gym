/**
 * Rechazo del servidor al registrar un ingreso con el pase escaneado.
 *
 * Conserva el mensaje original del servidor para que la pantalla lo muestre sin traducirlo:
 * los textos de rechazo describen la causa real (`Pase vencido`, `Personal autorizado
 * requerido`) y un mensaje propio las ocultaría.
 */
export class RechazoAcceso extends Error {
  /**
   * Crea el rechazo conservando el mensaje original del servidor.
   *
   * @param mensaje - Mensaje devuelto por el servidor.
   */
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'RechazoAcceso';
  }
}

/** Mensaje que la pantalla muestra cuando el rechazo llega sin detalle del servidor. */
export const MENSAJE_ACCESO_NO_REGISTRADO = 'No se pudo registrar el ingreso';
