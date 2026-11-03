import type { SupabaseClient } from '@supabase/supabase-js';

import type { Notificacion } from '../domain/Notificacion';
import type { NotificacionRepository } from '../domain/NotificacionRepository';

const NOTIFICACIONES_DEMO: Notificacion[] = [
  {
    id: 'demo-notif-1',
    userId: 'usuario-demo',
    titulo: '¡Bienvenido a Innova Fitness Gym!',
    mensaje:
      'Tu cuenta ha sido creada exitosamente. Explora las clases, consulta tu membresía y genera tu pase QR para ingresar al gimnasio.',
    tipo: 'general',
    leida: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
  },
  {
    id: 'demo-notif-2',
    userId: 'usuario-demo',
    titulo: 'Membresía lista para activar',
    mensaje:
      'Elige el Plan Smart Pro o Black VIP para acceder a clases ilimitadas y pase libre a todas las sedes.',
    tipo: 'membresia',
    leida: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
  },
  {
    id: 'demo-notif-3',
    userId: 'usuario-demo',
    titulo: 'Nueva clase de Spinning disponible',
    mensaje:
      'Se abrieron nuevos cupos para la sesión de Spinning de las 18:30 hrs. ¡Reserva tu lugar ahora!',
    tipo: 'clase',
    leida: true,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
  },
  {
    id: 'demo-notif-4',
    userId: 'usuario-demo',
    titulo: 'Comprobante de pago emitido',
    mensaje: 'El personal del club ha registrado y validado tu comprobante de pago de membresía.',
    tipo: 'pago',
    leida: true,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
  },
];

const leidasEnMemoria = new Set<string>();

type FilaNotificacion = {
  id: string;
  user_id: string;
  titulo: string;
  mensaje: string;
  tipo: Notificacion['tipo'];
  leida: boolean;
  created_at: string;
};

/** Implementación del repositorio de notificaciones con Supabase y respaldo demostrativo. */
export class SupabaseNotificacionRepository implements NotificacionRepository {
  private readonly cliente: SupabaseClient;

  constructor(cliente: SupabaseClient) {
    this.cliente = cliente;
  }

  async obtenerNotificaciones(): Promise<Notificacion[]> {
    try {
      const { data: authData } = await this.cliente.auth.getUser();
      if (!authData.user) {
        return NOTIFICACIONES_DEMO.map((n) => ({
          ...n,
          leida: leidasEnMemoria.has(n.id) || n.leida,
        }));
      }

      const { data, error } = await this.cliente
        .from('notificaciones')
        .select('*')
        .eq('user_id', authData.user.id)
        .order('created_at', { ascending: false });

      if (error || !data || data.length === 0) {
        return NOTIFICACIONES_DEMO.map((n) => ({
          ...n,
          userId: authData.user.id,
          leida: leidasEnMemoria.has(n.id) || n.leida,
        }));
      }

      return (data as FilaNotificacion[]).map((fila) => ({
        id: fila.id,
        userId: fila.user_id,
        titulo: fila.titulo,
        mensaje: fila.mensaje,
        tipo: fila.tipo,
        leida: fila.leida || leidasEnMemoria.has(fila.id),
        createdAt: fila.created_at,
      }));
    } catch {
      return NOTIFICACIONES_DEMO.map((n) => ({
        ...n,
        leida: leidasEnMemoria.has(n.id) || n.leida,
      }));
    }
  }

  async marcarComoLeida(id: string): Promise<void> {
    leidasEnMemoria.add(id);

    try {
      await this.cliente.from('notificaciones').update({ leida: true }).eq('id', id);
    } catch {
      // Si la tabla no está creada aún o falla, se conserva el estado en memoria
    }
  }

  async marcarTodasComoLeidas(): Promise<void> {
    for (const item of NOTIFICACIONES_DEMO) {
      leidasEnMemoria.add(item.id);
    }

    try {
      const { data: authData } = await this.cliente.auth.getUser();
      if (!authData.user) return;

      await this.cliente
        .from('notificaciones')
        .update({ leida: true })
        .eq('user_id', authData.user.id)
        .eq('leida', false);
    } catch {
      // Conservado en memoria
    }
  }
}
