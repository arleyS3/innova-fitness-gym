import type { SupabaseClient } from '@supabase/supabase-js';

import type { AsistenciaRegistrada, SesionDelCoach } from '../domain/MiClase';
import type { MiClaseRepository } from '../domain/MiClaseRepository';

type FilaSesion = {
  id: string;
  inicio: string;
  fin: string;
  cupo: number;
  sala: string | null;
  clases: { nombre: string } | { nombre: string }[] | null;
};

type FilaAsistencia = { socio_id?: string; estado?: string };

/** Traduce una fila de Supabase al modelo de la pantalla. */
function aSesion(fila: FilaSesion): SesionDelCoach {
  const clase = Array.isArray(fila.clases) ? fila.clases[0] : fila.clases;

  return {
    id: fila.id,
    inicio: fila.inicio,
    fin: fila.fin,
    cupo: fila.cupo,
    sala: fila.sala,
    claseNombre: clase?.nombre ?? 'Sin clase',
  };
}

/** Implementación de «Mi clase» sobre Supabase. */
export class SupabaseMiClaseRepository implements MiClaseRepository {
  private readonly cliente: SupabaseClient;

  constructor(cliente: SupabaseClient) {
    this.cliente = cliente;
  }

  async listarHoy(): Promise<SesionDelCoach[]> {
    const { data: sesion } = await this.cliente.auth.getSession();
    const coachId = sesion.session?.user.id;

    if (!coachId) {
      return [];
    }

    const hoy = new Date();
    const inicioDia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    const finDia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1);

    const { data, error } = await this.cliente
      .from('sesiones_clase')
      .select('id, inicio, fin, cupo, sala, clases!inner (nombre)')
      .eq('instructor_id', coachId)
      .gte('inicio', inicioDia.toISOString())
      .lt('inicio', finDia.toISOString())
      .order('inicio', { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    // SAFETY: el select fija las columnas y el join con clases, así que la forma que devuelve
    // PostgREST coincide con FilaSesion; la base no tiene tipos generados para comprobarlo.
    return ((data ?? []) as unknown as FilaSesion[]).map(aSesion);
  }

  async registrar(sesionId: string, token: string): Promise<AsistenciaRegistrada> {
    const { data, error } = await this.cliente.rpc('registrar_asistencia_por_pase', {
      p_sesion_id: sesionId,
      p_token: token,
    });

    if (error) {
      throw new Error(error.message);
    }

    const fila = (Array.isArray(data) ? data[0] : data) as FilaAsistencia | null;

    if (!fila?.socio_id) {
      throw new Error('No se pudo registrar la asistencia');
    }

    return {
      socioId: fila.socio_id,
      estado: fila.estado === 'sin_reserva' ? 'sin_reserva' : 'con_reserva',
    };
  }
}
