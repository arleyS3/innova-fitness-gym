/** Categorías temáticas asignadas a las notificaciones del socio. */
export type TipoNotificacion = 'membresia' | 'pago' | 'clase' | 'general' | 'promocion';

/** Notificación informativa o de alerta dirigida al socio. */
export type Notificacion = {
  id: string;
  userId: string;
  titulo: string;
  mensaje: string;
  tipo: TipoNotificacion;
  leida: boolean;
  createdAt: string;
};
