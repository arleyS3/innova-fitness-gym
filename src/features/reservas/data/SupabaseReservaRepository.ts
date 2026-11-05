import type { SupabaseClient } from '@supabase/supabase-js';

import type { Reserva } from '../domain/Reserva';
import type { ReservaRepository } from '../domain/ReservaRepository';

type Relacion<T> = T | T[] | null;

type FilaClase = {
  nombre: string;
};

type FilaSesion = {
  inicio: string;
  fin: string;
  cupo: number;
  clases: Relacion<FilaClase>;
};

type FilaReserva = {
  id: string;
  sesion_id: string;
  estado: Reserva['estado'];
  creada_en: string;
  cancelada_en: string | null;
  sesiones_clase: Relacion<FilaSesion>;
};

function primerRegistro<T>(relacion: Relacion<T>): T | null {
  if (Array.isArray(relacion)) {
    return relacion[0] ?? null;
  }

  return relacion;
}

function mapearReserva(fila: FilaReserva): Reserva {
  const sesion = primerRegistro(fila.sesiones_clase);
  const clase = sesion ? primerRegistro(sesion.clases) : null;

  return {
    id: fila.id,
    sesionId: fila.sesion_id,
    estado: fila.estado,
    creadaEn: fila.creada_en,
    canceladaEn: fila.cancelada_en,
    inicio: sesion?.inicio ?? null,
    fin: sesion?.fin ?? null,
    cupo: sesion?.cupo ?? null,
    nombreClase: clase?.nombre ?? null,
  };
}

/** Acceso a reservas propias; las escrituras siempre pasan por las RPC existentes. */
export class SupabaseReservaRepository implements ReservaRepository {
  private readonly cliente: SupabaseClient;

  constructor(cliente: SupabaseClient) {
    this.cliente = cliente;
  }

  async obtenerMisReservas(usuarioId: string): Promise<Reserva[]> {
    const { data, error } = await this.cliente
      .from('reservas_clase')
      .select(
        'id, sesion_id, estado, creada_en, cancelada_en, sesiones_clase(inicio, fin, cupo, clases(nombre))',
      )
      .eq('user_id', usuarioId)
      .order('creada_en', { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return ((data ?? []) as FilaReserva[]).map(mapearReserva);
  }

  async reservarSesion(sesionId: string): Promise<string> {
    const { data, error } = await this.cliente.rpc('reservar_clase', {
      p_sesion_id: sesionId,
    });

    if (error) {
      throw new Error(error.message);
    }

    if (typeof data !== 'string') {
      throw new Error('Supabase no devolvió el identificador de la reserva.');
    }

    return data;
  }

  async obtenerHorasCancelacionTemprana(): Promise<number | null> {
    const { data, error } = await this.cliente
      .from('configuracion_gimnasio')
      .select('horas_cancelacion_temprana')
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    const horas = (data as { horas_cancelacion_temprana?: number } | null)
      ?.horas_cancelacion_temprana;

    return typeof horas === 'number' ? horas : null;
  }

  async cancelarReserva(reservaId: string): Promise<void> {
    const { error } = await this.cliente.rpc('cancelar_reserva', {
      p_reserva_id: reservaId,
    });

    if (error) {
      throw new Error(error.message);
    }
  }
}
