import type { CobroMembresia, SocioMembresia } from './SocioMembresia';

/** Contrato de socios y cobros para el panel de administración. */
export interface SocioRepository {
  /**
   * Devuelve los socios con el estado de su membresía más reciente.
   *
   * @returns Socios ordenados por vencimiento y nombre.
   */
  listar(): Promise<SocioMembresia[]>;

  /**
   * Cobra una membresía y registra el pago en una sola operación del servidor.
   *
   * @param cobro - Socio, plan, monto, método y referencia.
   * @returns Identificador de la membresía creada.
   */
  cobrar(cobro: CobroMembresia): Promise<string>;
}
