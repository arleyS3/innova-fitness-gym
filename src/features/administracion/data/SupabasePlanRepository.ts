import type { SupabaseClient } from '@supabase/supabase-js';

import type { EntradaPlan, Plan } from '../domain/Plan';
import type { PlanRepository } from '../domain/PlanRepository';

/** Columnas que consume el panel; se listan para no depender del orden de la tabla. */
const COLUMNAS = 'id, codigo, nombre, precio, moneda, periodo_meses, beneficios, activo';

/** Moneda única del gimnasio; la base rechaza cualquier otra. */
const MONEDA = 'PEN';

type FilaPlan = {
  id: string;
  codigo: string;
  nombre: string;
  precio: string | number;
  moneda: string;
  periodo_meses: number;
  beneficios: unknown;
  activo: boolean;
};

/** Traduce una fila de Supabase al modelo del dominio. */
function aPlan(fila: FilaPlan): Plan {
  return {
    id: fila.id,
    codigo: fila.codigo,
    nombre: fila.nombre,
    precio: Number(fila.precio),
    periodoMeses: fila.periodo_meses,
    beneficios: Array.isArray(fila.beneficios) ? (fila.beneficios as string[]) : [],
    activo: fila.activo,
  };
}

/** Traduce la entrada del dominio a columnas de Supabase. */
function aFila(entrada: EntradaPlan) {
  return {
    codigo: entrada.codigo.trim().toUpperCase(),
    nombre: entrada.nombre.trim(),
    precio: entrada.precio,
    moneda: MONEDA,
    periodo_meses: entrada.periodoMeses,
    beneficios: entrada.beneficios,
    activo: entrada.activo,
  };
}

/** Implementación del catálogo de planes sobre Supabase. */
export class SupabasePlanRepository implements PlanRepository {
  private readonly cliente: SupabaseClient;

  constructor(cliente: SupabaseClient) {
    this.cliente = cliente;
  }

  async listar(): Promise<Plan[]> {
    const { data, error } = await this.cliente
      .from('planes_membresia')
      .select(COLUMNAS)
      .order('precio', { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    return ((data ?? []) as FilaPlan[]).map(aPlan);
  }

  async guardar(entrada: EntradaPlan): Promise<Plan> {
    const fila = aFila(entrada);

    if (entrada.id) {
      const { data, error } = await this.cliente
        .from('planes_membresia')
        .update(fila)
        .eq('id', entrada.id)
        .select(COLUMNAS)
        .single();

      if (error) {
        throw new Error(error.message);
      }

      return aPlan(data as FilaPlan);
    }

    const { data, error } = await this.cliente
      .from('planes_membresia')
      .insert(fila)
      .select(COLUMNAS)
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return aPlan(data as FilaPlan);
  }
}
