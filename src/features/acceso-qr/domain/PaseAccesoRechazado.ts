/**
 * Rechazo del servidor al emitir el pase de acceso.
 *
 * Conserva el mensaje original para que la pantalla lo muestre sin traducirlo.
 */
export class PaseAccesoRechazado extends Error {
  /**
   * Crea el rechazo conservando el mensaje original del servidor.
   *
   * @param mensaje - Mensaje devuelto por el servidor.
   */
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'PaseAccesoRechazado';
  }
}
