import type { SupabaseClient } from '@supabase/supabase-js';

import type { DetalleSesion, DetalleSesionRepository } from '../domain/DetalleSesion';

type FilaDetalleSesion = {
  instructor: string | null;
  sala: string | null;
};

/**
 * Consulta el detalle de una sesión por la función `detalle_sesion_clase`.
 *
 * `profiles` sólo es legible por su titular, así que el nombre de la persona
 * instructora se obtiene por esa función acotada y nunca con un `select` directo.
 */
export class SupabaseDetalleSesionRepository implements DetalleSesionRepository {
  private readonly cliente: SupabaseClient;

  constructor(cliente: SupabaseClient) {
    this.cliente = cliente;
  }

  async obtenerDetalleSesion(sesionId: string): Promise<DetalleSesion | null> {
    const { data, error } = await this.cliente.rpc('detalle_sesion_clase', {
      p_sesion_id: sesionId,
    });

    if (error) {
      throw new Error(error.message);
    }

    const fila = ((data ?? []) as FilaDetalleSesion[])[0];

    if (!fila) {
      return null;
    }

    return { instructor: fila.instructor ?? null, sala: fila.sala ?? null };
  }
}
