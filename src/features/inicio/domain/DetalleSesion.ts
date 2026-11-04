/** Datos de la persona instructora y la sala de una sesión publicada. */
export type DetalleSesion = {
  instructor: string | null;
  sala: string | null;
};

/** Contrato de lectura del detalle de una sesión publicada. */
export interface DetalleSesionRepository {
  /** Devuelve instructor y sala, o `null` si la sesión no está disponible. */
  obtenerDetalleSesion(sesionId: string): Promise<DetalleSesion | null>;
}
