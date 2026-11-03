import type { PaseAcceso } from './PaseAcceso';

/** Contrato para emitir el pase de acceso del socio autenticado. */
export interface PaseAccesoRepository {
  /**
   * Emite un pase nuevo e invalida el anterior del mismo socio.
   *
   * @returns Pase vigente con su token y el instante de vencimiento.
   * @throws {PaseAccesoRechazado} Si el servidor rechaza la emisión.
   */
  emitir(): Promise<PaseAcceso>;
}
