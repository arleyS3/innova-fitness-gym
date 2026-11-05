import type { DetalleSesion } from '@/features/inicio/domain/DetalleSesion';

/** Contrato de lectura del instructor y la sala de un lote de sesiones. */
export interface DetallesSesionesRepository {
  /** Devuelve el detalle indexado por id de sesión; omite las sesiones no visibles. */
  obtenerDetalles(sesionIds: string[]): Promise<Map<string, DetalleSesion>>;
}
