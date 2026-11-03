import type { MedicionPeso, SesionSemana } from './progresoPersonal';

/** Datos personales de progreso del titular autenticado, sin valores de ejemplo. */
export type ProgresoPersonal = {
  medicionesPeso: MedicionPeso[];
  metaPesoKg: number | null;
  objetivoSemanal: number | null;
  metaSemanalDesde: string | null;
  sesionesSemana: SesionSemana[];
};

/** Contrato para consultar el progreso del titular autenticado. */
export interface ProgresoRepository {
  /**
   * Obtiene peso, meta de peso, meta semanal y sesiones de la semana indicada.
   *
   * @param inicioSemana - Lunes 00:00 de America/Lima en ISO/UTC, calculado por el dominio.
   */
  obtenerProgresoPersonal(inicioSemana: string): Promise<ProgresoPersonal>;
}
