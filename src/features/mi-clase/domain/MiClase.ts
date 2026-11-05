/** Sesión de hoy que dicta el coach. */
export type SesionDelCoach = {
  /** Identificador de la sesión. */
  id: string;
  /** Inicio en ISO. */
  inicio: string;
  /** Fin en ISO. */
  fin: string;
  /** Cupo de la sesión. */
  cupo: number;
  /** Sala, o `null` si no se definió. */
  sala: string | null;
  /** Nombre de la clase. */
  claseNombre: string;
};

/** Resultado de marcar una asistencia. */
export type AsistenciaRegistrada = {
  /** Socio cuyo pase se consumió. */
  socioId: string;
  /** Indica si llegó con reserva previa o por cupo disponible. */
  estado: 'con_reserva' | 'sin_reserva';
};
