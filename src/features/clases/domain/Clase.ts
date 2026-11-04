/** Clase activa publicada en el catálogo. */
export type Clase = {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string | null;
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
