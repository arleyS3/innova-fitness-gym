import type { AccesoRegistrado } from './AccesoRegistrado';

/** Contrato para registrar el ingreso al gimnasio a partir del pase escaneado. */
export interface RegistroAccesoRepository {
  /**
   * Valida el pase, registra el ingreso y consume el pase en una sola operación del servidor.
   *
   * @param token - Token opaco leído del código QR del socio.
   * @returns Ingreso confirmado con el socio identificado.
   * @throws {RechazoAcceso} Si el servidor rechaza el pase o el permiso del personal.
   */
  registrar(token: string): Promise<AccesoRegistrado>;
}
