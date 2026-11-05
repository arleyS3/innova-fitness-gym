/** Intensidad declarada por el gimnasio para una clase. */
export type IntensidadClase = 'baja' | 'media' | 'alta';

/** Clase activa publicada en el catálogo. */
export type Clase = {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  /** Intensidad declarada; puede faltar en clases viejas. */
  intensidad: IntensidadClase | null;
  /** Calorías estimadas por sesión; puede faltar en clases viejas. */
  kcalEstimadas: number | null;
  /** URL pública de la portada cargada desde el panel; puede faltar. */
  imagenUrl?: string | null;
};

/** Sesión futura programada para una clase. */
export type SesionClase = {
  id: string;
  claseId: string;
  inicio: string;
  fin: string;
  cupo: number;
  clase: Clase;
};

/** Periodo local usado para filtrar el catálogo de sesiones. */
export type FiltroFechaClases = 'hoy' | 'manana' | 'semana';
