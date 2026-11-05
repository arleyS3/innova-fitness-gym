import type { SupabaseClient } from '@supabase/supabase-js';

import type { AccesoRegistrado } from '../domain/AccesoRegistrado';
import type { RegistroAccesoRepository } from '../domain/RegistroAccesoRepository';
// El runner de pruebas de Node resuelve los especificadores de forma literal, por eso
// esta importación de ejecución lleva la extensión; el resto del código usa rutas sin extensión.
import { MENSAJE_ACCESO_NO_REGISTRADO, RechazoAcceso } from '../domain/RechazoAcceso.ts';

/** Implementación del registro de ingreso sobre la función `validar_pase_acceso`. */
export class SupabaseRegistroAccesoRepository implements RegistroAccesoRepository {
  private readonly cliente: SupabaseClient;

  constructor(cliente: SupabaseClient) {
    this.cliente = cliente;
  }

  async registrar(token: string): Promise<AccesoRegistrado> {
    const { data, error } = await this.cliente.rpc('validar_pase_acceso', { p_token: token });

    if (error) {
      throw new RechazoAcceso(error.message.trim() || MENSAJE_ACCESO_NO_REGISTRADO);
    }

    if (typeof data !== 'string' || data.length === 0) {
      throw new RechazoAcceso(MENSAJE_ACCESO_NO_REGISTRADO);
    }

    return { socioId: data };
  }
}
