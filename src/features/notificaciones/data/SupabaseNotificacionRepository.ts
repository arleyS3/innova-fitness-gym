import type { SupabaseClient } from '@supabase/supabase-js';

import { obtenerPreferenciasAviso } from '../../perfil/data/preferenciasAviso.ts';
import {
  filtrarAvisosSilenciados,
  PREFERENCIAS_AVISO_POR_DEFECTO,
  type PreferenciaAviso,
} from '../../perfil/domain/preferenciasAviso.ts';
import type { Notificacion } from '../domain/Notificacion';
import type { NotificacionRepository } from '../domain/NotificacionRepository';

type FilaNotificacion = {
  id: string;
  user_id: string;
  titulo: string;
  mensaje: string;
  tipo: Notificacion['tipo'];
  leida: boolean;
  created_at: string;
};

/** Implementación del repositorio de notificaciones sobre Supabase sin datos ficticios. */
export class SupabaseNotificacionRepository implements NotificacionRepository {
  private readonly cliente: SupabaseClient;

  constructor(cliente: SupabaseClient) {
    this.cliente = cliente;
  }

  async obtenerNotificaciones(): Promise<Notificacion[]> {
    const { data: authData, error: authError } = await this.cliente.auth.getUser();
    if (authError) throw authError;
    if (!authData.user) {
      return [];
    }

    const { data, error } = await this.cliente
      .from('notificaciones')
      .select('*')
      .eq('user_id', authData.user.id)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    const notificaciones = ((data ?? []) as FilaNotificacion[]).map((fila) => ({
      id: fila.id,
      userId: fila.user_id,
      titulo: fila.titulo,
      mensaje: fila.mensaje,
      tipo: fila.tipo,
      leida: Boolean(fila.leida),
      createdAt: fila.created_at,
    }));

    return filtrarAvisosSilenciados(
      notificaciones,
      await this.preferenciasDeAviso(authData.user.id),
    );
  }

  /**
   * Lee las preferencias de aviso con las que se filtra la lista.
   *
   * Si la lectura falla se devuelven todas encendidas: es preferible mostrar un aviso que la
   * cuenta no quería antes que vaciarle la lista por un error de red. Límite conocido del MVP:
   * la base sigue generando el aviso, la cuenta deja de verlo; push, SMS y correo no entran acá.
   *
   * @param usuarioId - Identificador de la cuenta titular.
   * @returns Las preferencias guardadas, o todas activas si no se pudieron leer.
   */
  private async preferenciasDeAviso(usuarioId: string): Promise<readonly PreferenciaAviso[]> {
    try {
      return await obtenerPreferenciasAviso(this.cliente, usuarioId);
    } catch {
      return PREFERENCIAS_AVISO_POR_DEFECTO;
    }
  }

  async marcarComoLeida(id: string): Promise<void> {
    const idLimpio = id.trim();
    if (!idLimpio) {
      throw new Error('El identificador de la notificación es obligatorio.');
    }

    if (this.cliente.auth?.getUser) {
      const { data: authData, error: authError } = await this.cliente.auth.getUser();
      if (authError) throw authError;
      if (!authData.user) {
        throw new Error('Debes iniciar sesión para actualizar las notificaciones.');
      }
    }

    const { data, error } = await this.cliente
      .from('notificaciones')
      .update({ leida: true })
      .eq('id', idLimpio);

    if (error) {
      throw error;
    }

    const filasActualizadas = data as unknown;
    if (Array.isArray(filasActualizadas) && filasActualizadas.length === 0) {
      throw new Error('No se encontró la notificación o no se pudo persistir la lectura.');
    }
  }

  async marcarTodasComoLeidas(): Promise<void> {
    const { data: authData, error: authError } = await this.cliente.auth.getUser();
    if (authError) throw authError;
    if (!authData.user) {
      throw new Error('Debes iniciar sesión para actualizar las notificaciones.');
    }

    const { error } = await this.cliente
      .from('notificaciones')
      .update({ leida: true })
      .eq('user_id', authData.user.id)
      .eq('leida', false);

    if (error) {
      throw error;
    }
  }
}
