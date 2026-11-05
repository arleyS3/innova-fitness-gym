import type { SupabaseClient } from '@supabase/supabase-js';

import type { Asistencia } from '../domain/Asistencia';
import type { AsistenciaRepository } from '../domain/AsistenciaRepository';

type Relacion<T> = T | T[] | null;

type FilaClase = {
  nombre: string;
};

type FilaSesion = {
  inicio: string;
  fin: string;
  clases: Relacion<FilaClase>;
};

type FilaReserva = {
  sesiones_clase: Relacion<FilaSesion>;
};

type FilaAsistencia = {
  reserva_id: string;
  registrada_en: string;
  reservas_clase: Relacion<FilaReserva>;
};

function primerRegistro<T>(relacion: Relacion<T>): T | null {
  if (Array.isArray(relacion)) {
    return relacion[0] ?? null;
  }

  return relacion;
}

function convertirFila(fila: FilaAsistencia): Asistencia {
  const reserva = primerRegistro(fila.reservas_clase);
  const sesion = reserva ? primerRegistro(reserva.sesiones_clase) : null;
  const clase = sesion ? primerRegistro(sesion.clases) : null;

  if (!reserva) {
    throw new Error('El registro de asistencia no contiene una reserva válida.');
  }

  return {
    reservaId: fila.reserva_id,
    nombreClase: clase?.nombre ?? null,
    inicio: sesion?.inicio ?? null,
    fin: sesion?.fin ?? null,
    registradaEn: fila.registrada_en,
  };
}

/** Consulta asistencias propias mediante las relaciones protegidas por RLS. */
export class SupabaseAsistenciaRepository implements AsistenciaRepository {
  private readonly cliente: SupabaseClient;

  constructor(cliente: SupabaseClient) {
    this.cliente = cliente;
  }

  async obtenerHistorialAsistencias(usuarioId: string): Promise<Asistencia[]> {
    const { data, error } = await this.cliente
      .from('asistencias_clase')
      .select(
        'reserva_id, registrada_en, reservas_clase!inner(user_id, sesiones_clase(inicio, fin, clases(nombre)))',
      )
      .eq('reservas_clase.user_id', usuarioId)
      .order('registrada_en', { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return ((data ?? []) as FilaAsistencia[]).map(convertirFila);
  }
}
