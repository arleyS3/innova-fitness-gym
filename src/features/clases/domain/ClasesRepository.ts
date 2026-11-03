import type { SesionClase } from './Clase';

/** Contrato de lectura del catálogo de sesiones disponibles. */
export interface ClasesRepository {
  /** Obtiene las sesiones futuras de clases activas visibles para la persona autenticada. */
  obtenerSesionesFuturas(ahora: Date): Promise<SesionClase[]>;

  /** Obtiene una sesión futura de una clase activa o `null` si ya no está disponible. */
  obtenerSesionFuturaPorId(sesionId: string, ahora: Date): Promise<SesionClase | null>;
}
