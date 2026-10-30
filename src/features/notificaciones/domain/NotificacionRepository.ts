import type { Notificacion } from './Notificacion';

/** Contrato para consultar y gestionar notificaciones del socio. */
export interface NotificacionRepository {
  /** Obtiene las notificaciones del usuario ordenadas de forma descendente por fecha. */
  obtenerNotificaciones(): Promise<Notificacion[]>;

  /** Marca una notificación puntual como leída. */
  marcarComoLeida(id: string): Promise<void>;

  /** Marca todas las notificaciones pendientes del usuario como leídas. */
  marcarTodasComoLeidas(): Promise<void>;
}
