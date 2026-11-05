import type { Reserva } from './Reserva';

/** Contrato de lectura y operaciones RPC para las reservas propias. */
export interface ReservaRepository {
  /** Obtiene el historial propio mediante el identificador de sesión autenticado. */
  obtenerMisReservas(usuarioId: string): Promise<Reserva[]>;

  /** Ejecuta la reserva de una sesión y devuelve el identificador creado por el backend. */
  reservarSesion(sesionId: string): Promise<string>;

  /** Solicita la cancelación conservando el registro histórico en la base de datos. */
  cancelarReserva(reservaId: string): Promise<void>;

  /** Devuelve las horas de antelación con las que la cancelación no tiene cargo. */
  obtenerHorasCancelacionTemprana(): Promise<number | null>;
}
