import type { SupabaseClient } from '@supabase/supabase-js';

import type { Clase, EntradaClase, IntensidadClase } from '../domain/Clase';
import type { ClaseRepository } from '../domain/ClaseRepository';

/** Columnas que consume el panel; se listan para no depender del orden de la tabla. */
const COLUMNAS = 'id, codigo, nombre, descripcion, intensidad, kcal_estimadas, activa, imagen_url';

type FilaClase = {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  intensidad: string | null;
  kcal_estimadas: number | null;
  activa: boolean;
  imagen_url: string | null;
};

/** Traduce una fila de Supabase al modelo del dominio. */
function aClase(fila: FilaClase): Clase {
  return {
    id: fila.id,
    codigo: fila.codigo,
    nombre: fila.nombre,
    descripcion: fila.descripcion ?? '',
    intensidad: (fila.intensidad as IntensidadClase | null) ?? null,
    kcalEstimadas: fila.kcal_estimadas,
    activa: fila.activa,
    imagenUrl: fila.imagen_url,
  };
}

/** Traduce la entrada del dominio a columnas de Supabase. */
function aFila(entrada: EntradaClase) {
  return {
    codigo: entrada.codigo.trim().toUpperCase(),
    nombre: entrada.nombre.trim(),
    descripcion: entrada.descripcion.trim().length > 0 ? entrada.descripcion.trim() : null,
    intensidad: entrada.intensidad,
    kcal_estimadas: entrada.kcalEstimadas,
    activa: entrada.activa,
    imagen_url: entrada.imagenUrl,
  };
}

/** Implementación del catálogo de clases sobre Supabase. */
export class SupabaseClaseRepository implements ClaseRepository {
  private readonly cliente: SupabaseClient;

  constructor(cliente: SupabaseClient) {
    this.cliente = cliente;
  }

  async listar(): Promise<Clase[]> {
    const { data, error } = await this.cliente
      .from('clases')
      .select(COLUMNAS)
      .order('nombre', { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    return ((data ?? []) as FilaClase[]).map(aClase);
  }

  async guardar(entrada: EntradaClase): Promise<Clase> {
    const fila = aFila(entrada);

    if (entrada.id) {
      const { data, error } = await this.cliente
        .from('clases')
        .update(fila)
        .eq('id', entrada.id)
        .select(COLUMNAS)
        .single();

      if (error) {
        throw new Error(error.message);
      }

      return aClase(data as FilaClase);
    }

    const { data, error } = await this.cliente
      .from('clases')
      .insert(fila)
      .select(COLUMNAS)
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return aClase(data as FilaClase);
  }
}
