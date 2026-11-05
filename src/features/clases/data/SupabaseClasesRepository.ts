import type { SupabaseClient } from '@supabase/supabase-js';

import type { Clase, SesionClase } from '../domain/Clase';
import type { ClasesRepository } from '../domain/ClasesRepository';

const COLUMNAS_SESION = `
  id,
  clase_id,
  inicio,
  fin,
  cupo,
  clases!inner (
    id,
    codigo,
    nombre,
    descripcion,
    intensidad,
    kcal_estimadas,
    imagen_url
  )
`;

type FilaClase = {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  intensidad: Clase['intensidad'];
  kcal_estimadas: number | null;
  imagen_url: string | null;
};

type FilaSesion = {
  id: string;
  clase_id: string;
  inicio: string;
  fin: string;
  cupo: number;
  clases: FilaClase | FilaClase[] | null;
};

function mapearSesion(fila: FilaSesion): SesionClase {
  const claseRemota = Array.isArray(fila.clases) ? fila.clases[0] : fila.clases;

  if (!claseRemota) {
    throw new Error(`La sesión ${fila.id} no tiene una clase asociada.`);
  }

  const clase: Clase = {
    id: claseRemota.id,
    codigo: claseRemota.codigo,
    nombre: claseRemota.nombre,
    descripcion: claseRemota.descripcion,
    intensidad: claseRemota.intensidad,
    kcalEstimadas: claseRemota.kcal_estimadas,
    imagenUrl: claseRemota.imagen_url,
  };

  return {
    id: fila.id,
    claseId: fila.clase_id,
    inicio: fila.inicio,
    fin: fila.fin,
    cupo: fila.cupo,
    clase,
  };
}

/** Implementa la lectura de clases y sesiones mediante las políticas RLS existentes. */
export class SupabaseClasesRepository implements ClasesRepository {
  private readonly cliente: SupabaseClient;

  constructor(cliente: SupabaseClient) {
    this.cliente = cliente;
  }

  async obtenerSesionesFuturas(ahora: Date): Promise<SesionClase[]> {
    const { data, error } = await this.cliente
      .from('sesiones_clase')
      .select(COLUMNAS_SESION)
      .gt('inicio', ahora.toISOString())
      .eq('clases.activa', true)
      .order('inicio', { ascending: true });

    if (error) {
      throw new Error(`No se pudieron cargar las clases: ${error.message}`);
    }

    // SAFETY: `COLUMNAS_SESION` fija las columnas y el join, así que la forma que devuelve
    // PostgREST coincide con `FilaSesion`; la base no tiene tipos generados para comprobarlo.
    return ((data ?? []) as unknown as FilaSesion[]).map(mapearSesion);
  }

  async obtenerSesionFuturaPorId(sesionId: string, ahora: Date): Promise<SesionClase | null> {
    const { data, error } = await this.cliente
      .from('sesiones_clase')
      .select(COLUMNAS_SESION)
      .eq('id', sesionId)
      .gt('inicio', ahora.toISOString())
      .eq('clases.activa', true)
      .maybeSingle();

    if (error) {
      throw new Error(`No se pudo cargar el detalle de la clase: ${error.message}`);
    }

    // SAFETY: misma selección que el listado, con una sola fila por identificador.
    return data ? mapearSesion(data as unknown as FilaSesion) : null;
  }
}
