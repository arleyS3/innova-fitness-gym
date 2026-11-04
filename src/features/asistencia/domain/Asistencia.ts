/** Asistencia registrada para una sesión reservada por el socio autenticado. */
export type Asistencia = {
  reservaId: string;
  nombreClase: string | null;
  inicio: string | null;
  fin: string | null;
  registradaEn: string;
};
