import type { SupabaseClient } from '@supabase/supabase-js';

import type { DetalleSesion } from '@/features/inicio/domain/DetalleSesion';

import type { DetallesSesionesRepository } from '../domain/DetallesSesiones';

type FilaDetalle = {
  sesion_id: string;
  instructor: string | null;
  sala: string | null;
};

/**
 * Consulta instructor y sala de varias sesiones en una sola llamada.
 *
 * `profiles` sólo es legible por su titular, así que la lista no puede unir el
 * perfil del personal: se usa la función acotada `detalles_sesiones_clase`.
 */
export class SupabaseDetallesSesionesRepository implements DetallesSesionesRepository {
  private readonly cliente: SupabaseClient;

  constructor(cliente: SupabaseClient) {
    this.cliente = cliente;
  }

  async obtenerDetalles(sesionIds: string[]): Promise<Map<string, DetalleSesion>> {
    if (sesionIds.length === 0) {
      return new Map();
    }

    const { data, error } = await this.cliente.rpc('detalles_sesiones_clase', {
      p_sesion_ids: sesionIds,
    });

    if (error) {
      throw new Error(error.message);
    }

    return new Map(
      ((data ?? []) as FilaDetalle[]).map((fila) => [
        fila.sesion_id,
        { instructor: fila.instructor ?? null, sala: fila.sala ?? null },
      ]),
    );
  }
}
