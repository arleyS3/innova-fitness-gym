import type { Asistencia } from './Asistencia';

/** Contrato de lectura del historial de asistencias del socio autenticado. */
export interface AsistenciaRepository {
  /** Devuelve asistencias reales ordenadas desde la más reciente. */
  obtenerHistorialAsistencias(usuarioId: string): Promise<Asistencia[]>;
}
