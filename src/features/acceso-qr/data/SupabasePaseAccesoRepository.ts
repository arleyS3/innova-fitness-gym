import type { SupabaseClient } from '@supabase/supabase-js';

import type { PaseAcceso } from '../domain/PaseAcceso';
import type { PaseAccesoRepository } from '../domain/PaseAccesoRepository';
// El runner de pruebas de Node resuelve los especificadores de forma literal, por eso
// esta importación de ejecución lleva la extensión; el resto del código usa rutas sin extensión.
import { PaseAccesoRechazado } from '../domain/PaseAccesoRechazado.ts';

/** Mensaje que la pantalla muestra cuando la emisión falla sin detalle del servidor. */
export const MENSAJE_PASE_NO_EMITIDO = 'No se pudo emitir el pase de acceso';

type FilaPaseAcceso = {
  token?: string | null;
  expira_en?: string | null;
};

/** Implementación del repositorio de pases de acceso sobre Supabase. */
export class SupabasePaseAccesoRepository implements PaseAccesoRepository {
  private readonly cliente: SupabaseClient;

  constructor(cliente: SupabaseClient) {
    this.cliente = cliente;
  }

  async emitir(): Promise<PaseAcceso> {
    const { data, error } = await this.cliente.rpc('emitir_pase_acceso');

    if (error) {
      throw new PaseAccesoRechazado(error.message.trim() || MENSAJE_PASE_NO_EMITIDO);
    }

    const fila = Array.isArray(data) ? (data[0] as FilaPaseAcceso | undefined) : undefined;

    if (!fila?.token || !fila.expira_en) {
      throw new PaseAccesoRechazado(MENSAJE_PASE_NO_EMITIDO);
    }

    return { token: fila.token, expiraEn: fila.expira_en };
  }
}
