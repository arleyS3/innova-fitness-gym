import type { MedicionPeso, SesionSemana } from './progresoPersonal';

/** Ventanas de tiempo que el dominio calcula y el repositorio solo aplica. */
export type VentanasProgreso = {
  /** Lunes 00:00 de America/Lima en ISO/UTC, para la semana del gimnasio. */
  inicioSemana: string;
  /** Primer día de la ventana semestral en ISO/UTC, para la serie de peso. */
  inicioVentana: string;
};

/** Datos personales de progreso del titular autenticado, sin valores de ejemplo. */
export type ProgresoPersonal = {
  medicionesPeso: MedicionPeso[];
  primeraMedicionPeso: MedicionPeso | null;
  metaPesoKg: number | null;
  perfilCreadoEn: string | null;
  /** Objetivo declarado en el alta; `null` si la cuenta es anterior o no lo declaró. */
  objetivoPeso: 'bajar' | 'subir' | 'mantener' | null;
  /** Talla declarada en centímetros, `null` si no la declaró. */
  tallaCm: number | null;
  objetivoSemanal: number | null;
  metaSemanalDesde: string | null;
  sesionesSemana: SesionSemana[];
};

/** Contrato para consultar el progreso del titular autenticado. */
export interface ProgresoRepository {
  /** Obtiene peso, meta de peso, antigüedad y sesiones de la semana indicada. */
  obtenerProgresoPersonal(ventanas: VentanasProgreso): Promise<ProgresoPersonal>;

  /** Registra una medición de peso del titular, con la fecha del momento. */
  registrarPeso(pesoKg: number): Promise<void>;

  /** Define o actualiza el peso objetivo del titular, en kilogramos. */
  guardarMetaPeso(pesoKg: number): Promise<void>;

  /** Corrige el peso de una medición ya guardada, sin mover su fecha. */
  corregirMedicionPeso(id: string, pesoKg: number): Promise<void>;

  /** Borra una medición de peso del titular. */
  borrarMedicionPeso(id: string): Promise<void>;
}
