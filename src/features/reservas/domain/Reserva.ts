/** Reserva propia y datos de sesión/clase visibles según las políticas RLS. */
export type Reserva = {
  id: string;
  sesionId: string;
  estado: 'reservada' | 'cancelada_temprana' | 'cancelada_tardia';
  creadaEn: string;
  canceladaEn: string | null;
  inicio: string | null;
  fin: string | null;
  cupo: number | null;
  nombreClase: string | null;
};
