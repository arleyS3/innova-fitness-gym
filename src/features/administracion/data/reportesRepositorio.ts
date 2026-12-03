import { obtenerClienteSupabase } from '@/services/supabaseClient';

/** Resumen de ingresos de un mes. */
export type ResumenIngresos = {
  /** Cantidad de cobros confirmados. */
  cobros: number;
  /** Monto total cobrado. */
  monto: number;
  /** Ticket promedio del mes. */
  ticketPromedio: number;
  /** Socios con membresía vigente hoy. */
  sociosVigentes: number;
};

/** Ingresos agrupados por plan. */
export type IngresoPorPlan = {
  /** Nombre del plan. */
  plan: string;
  /** Cantidad de cobros. */
  cobros: number;
  /** Monto cobrado. */
  monto: number;
};

/** Fila cruda de `resumen_ingresos`. */
type FilaResumen = {
  cobros: number | null;
  monto: string | number | null;
  ticket_promedio: string | number | null;
  socios_vigentes: number | null;
};

/** Convierte un valor numérico de la base a número. */
function numero(valor: string | number | null): number {
  if (typeof valor === 'number') {
    return valor;
  }

  return valor === null ? 0 : Number(valor);
}

/**
 * Trae el resumen de ingresos del mes pedido.
 *
 * Lo resuelve `resumen_ingresos()`, que exige `ver_ingresos` y cuenta solo pagos confirmados.
 *
 * @param mes - Primer día del mes, en ISO corto; sin valor usa el mes en curso.
 * @returns Cobros, monto, ticket promedio y socios vigentes.
 */
export async function resumenIngresos(mes?: string): Promise<ResumenIngresos> {
  const { data, error } = await obtenerClienteSupabase().rpc('resumen_ingresos', {
    p_mes: mes ?? null,
  });

  if (error) {
    throw new Error(error.message);
  }

  const fila = ((data ?? []) as FilaResumen[])[0];

  return {
    cobros: fila?.cobros ?? 0,
    monto: numero(fila?.monto ?? 0),
    ticketPromedio: numero(fila?.ticket_promedio ?? 0),
    sociosVigentes: fila?.socios_vigentes ?? 0,
  };
}

/**
 * Trae los ingresos por plan del mes pedido.
 *
 * @param mes - Primer día del mes, en ISO corto; sin valor usa el mes en curso.
 * @returns Una fila por plan, de mayor a menor monto.
 */
export async function ingresosPorPlan(mes?: string): Promise<IngresoPorPlan[]> {
  const { data, error } = await obtenerClienteSupabase().rpc('ingresos_por_plan', {
    p_mes: mes ?? null,
  });

  if (error) {
    throw new Error(error.message);
  }

  return (
    (data ?? []) as { plan: string; cobros: number | null; monto: string | number | null }[]
  ).map((fila) => ({
    plan: fila.plan,
    cobros: fila.cobros ?? 0,
    monto: numero(fila.monto),
  }));
}
