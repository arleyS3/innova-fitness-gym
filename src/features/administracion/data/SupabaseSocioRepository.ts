import type { SupabaseClient } from '@supabase/supabase-js';

import type { CobroMembresia, EstadoMembresia, SocioMembresia } from '../domain/SocioMembresia';
import type { SocioRepository } from '../domain/SocioRepository';

type FilaSocio = {
  user_id: string;
  nombre: string | null;
  plan: string | null;
  estado: string | null;
  vigente_hasta: string | null;
};

/** Traduce una fila de la función de listado al modelo del dominio. */
function aSocio(fila: FilaSocio): SocioMembresia {
  return {
    userId: fila.user_id,
    nombre: fila.nombre ?? 'Sin nombre',
    plan: fila.plan,
    estado: (fila.estado as EstadoMembresia | null) ?? 'sin membresía',
    vigenteHasta: fila.vigente_hasta,
  };
}

/** Implementación de socios y cobros sobre las funciones de Supabase. */
export class SupabaseSocioRepository implements SocioRepository {
  private readonly cliente: SupabaseClient;

  constructor(cliente: SupabaseClient) {
    this.cliente = cliente;
  }

  async listar(): Promise<SocioMembresia[]> {
    const { data, error } = await this.cliente.rpc('listar_socios_membresia');

    if (error) {
      throw new Error(error.message);
    }

    return ((data ?? []) as FilaSocio[]).map(aSocio);
  }

  async cobrar(cobro: CobroMembresia): Promise<string> {
    const { data, error } = await this.cliente.rpc('registrar_membresia_y_pago', {
      p_user_id: cobro.socioId,
      p_plan_id: cobro.planId,
      p_monto: cobro.precio,
      p_metodo: cobro.metodo,
      p_referencia: cobro.referencia,
    });

    if (error) {
      throw new Error(error.message);
    }

    if (typeof data !== 'string' || data.length === 0) {
      throw new Error('No se pudo registrar el cobro');
    }

    return data;
  }
}
