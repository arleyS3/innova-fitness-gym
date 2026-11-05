import type { EntradaPlan, Plan } from './Plan';

/** Contrato del catálogo de planes de membresía. */
export interface PlanRepository {
  /**
   * Devuelve los planes ordenados por precio, incluidos los inactivos.
   *
   * @returns Planes del catálogo.
   */
  listar(): Promise<Plan[]>;

  /**
   * Crea un plan nuevo o actualiza el existente si la entrada trae identificador.
   *
   * @param entrada - Datos ya validados y normalizados.
   * @returns El plan guardado tal como quedó en el servidor.
   */
  guardar(entrada: EntradaPlan): Promise<Plan>;
}
