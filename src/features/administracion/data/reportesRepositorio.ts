import { obtenerClienteSupabase } from '@/services/supabaseClient';

import type { CobroExportable } from '../domain/cobrosExportables';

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

/** Fila cruda de `detalle_cobros_mes`. */
type FilaCobro = {
  socio: string | null;
  plan: string | null;
  monto: string | number | null;
  metodo: string | null;
  fecha: string | null;
  estado: string | null;
};

/**
 * Fallo de la lectura del detalle de cobros.
 *
 * Conserva el código de PostgREST además del mensaje: quien exporta necesita saber si la función
 * todavía no existe en el proyecto y el texto crudo del servidor no se lo dice.
 */
export class ErrorDetalleCobros extends Error {
  /** Código que devolvió PostgREST, si lo hubo. */
  readonly codigo: string | null;

  /**
   * Crea el fallo con el mensaje y el código del servidor.
   *
   * @param mensaje - Texto que devolvió PostgREST.
   * @param codigo - Código de PostgREST; `null` si la respuesta no lo traía.
   */
  constructor(mensaje: string, codigo: string | null) {
    super(mensaje);
    this.name = 'ErrorDetalleCobros';
    this.codigo = codigo;
  }
}

/**
 * Trae el detalle de cobros del mes pedido para exportarlo.
 *
 * Lo resuelve `detalle_cobros_mes()`, que exige `exportar_reportes`. A diferencia del resumen,
 * el detalle incluye todos los estados de pago: la columna `estado` viaja en el archivo para que
 * un cobro anulado o pendiente se vea.
 *
 * @param mes - Primer día del mes, en ISO corto; sin valor usa el mes en curso.
 * @returns Una fila por cobro, del más reciente al más antiguo.
 */
export async function detalleCobrosMes(mes?: string): Promise<CobroExportable[]> {
  const { data, error } = await obtenerClienteSupabase().rpc('detalle_cobros_mes', {
    p_mes: mes ?? null,
  });

  if (error) {
    throw new ErrorDetalleCobros(error.message, error.code ?? null);
  }

  return ((data ?? []) as FilaCobro[]).map((fila) => ({
    socio: fila.socio ?? 'Sin nombre',
    plan: fila.plan ?? 'Sin plan',
    monto: numero(fila.monto),
    metodo: fila.metodo ?? '',
    fecha: fila.fecha ?? '',
    estado: fila.estado ?? '',
  }));
}
