import type { Membresia } from './Membresia';
import type { Pago } from './Pago';
import type { PlanMembresia } from './PlanMembresia';

/** Contrato para consultar membresías, catálogo de planes e historial de pagos. */
export interface MembresiaRepository {
  /** Obtiene la lista de planes de membresía disponibles. */
  obtenerPlanes(): Promise<PlanMembresia[]>;

  /** Obtiene la membresía vigente o más reciente del usuario autenticado. */
  obtenerMembresiaActual(): Promise<Membresia | null>;

  /** Obtiene el historial de pagos y facturas vinculados a las membresías del usuario. */
  obtenerHistorialPagos(): Promise<Pago[]>;
}
