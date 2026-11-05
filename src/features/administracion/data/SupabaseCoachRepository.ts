import type { SupabaseClient } from '@supabase/supabase-js';

import type { Coach, EntradaCoach } from '../domain/Coach';
import type { FichaCoach } from '../domain/fichaCoach';
import type { CoachRepository } from '../domain/CoachRepository';

type FilaCoach = {
  user_id: string;
  nombre: string | null;
  email: string | null;
  especialidad: string | null;
  telefono: string | null;
  activo: boolean;
};

type RespuestaAlta = { userId?: string; error?: string };

/** Traduce una fila de la función de listado al modelo del dominio. */
function aCoach(fila: FilaCoach): Coach {
  return {
    userId: fila.user_id,
    nombre: fila.nombre ?? 'Sin nombre',
    email: fila.email,
    especialidad: fila.especialidad,
    telefono: fila.telefono,
    activo: fila.activo,
  };
}

/**
 * Extrae el mensaje real de un rechazo de Edge Function.
 *
 * `functions.invoke` devuelve un mensaje genérico cuando la función responde con un estado
 * distinto de 2xx; el detalle útil viaja en el cuerpo y hay que leerlo del contexto.
 */
async function mensajeDeRechazo(error: unknown): Promise<string> {
  const conContexto = error as { message?: string; context?: { json?: () => Promise<unknown> } };
  const contexto = conContexto.context;

  if (contexto && typeof contexto.json === 'function') {
    const cuerpo = (await contexto.json().catch(() => null)) as RespuestaAlta | null;

    if (cuerpo?.error) {
      return cuerpo.error;
    }
  }

  return conContexto.message ?? 'No se pudo crear el coach';
}

/** Implementación de coaches sobre las funciones del servidor. */
export class SupabaseCoachRepository implements CoachRepository {
  private readonly cliente: SupabaseClient;

  constructor(cliente: SupabaseClient) {
    this.cliente = cliente;
  }

  async listar(): Promise<Coach[]> {
    const { data, error } = await this.cliente.rpc('listar_coaches');

    if (error) {
      throw new Error(error.message);
    }

    return ((data ?? []) as FilaCoach[]).map(aCoach);
  }

  async crear(entrada: EntradaCoach): Promise<string> {
    const { data, error } = await this.cliente.functions.invoke('crear-coach', { body: entrada });

    if (error) {
      throw new Error(await mensajeDeRechazo(error));
    }

    const respuesta = data as RespuestaAlta | null;

    if (!respuesta?.userId) {
      throw new Error(respuesta?.error ?? 'No se pudo crear el coach');
    }

    return respuesta.userId;
  }

  async actualizar(userId: string, ficha: FichaCoach): Promise<void> {
    const { error } = await this.cliente
      .from('coaches')
      .update({
        activo: ficha.activo,
        especialidad: ficha.especialidad,
        telefono: ficha.telefono,
      })
      .eq('user_id', userId);

    if (error) {
      throw new Error(error.message);
    }
  }
}
