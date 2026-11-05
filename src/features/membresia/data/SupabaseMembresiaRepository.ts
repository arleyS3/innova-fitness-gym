import type { SupabaseClient } from '@supabase/supabase-js';

import type { CondicionesMembresia, EstadoMembresia, Membresia } from '../domain/Membresia';
import type { MembresiaRepository } from '../domain/MembresiaRepository';
import type { EstadoPago, MetodoPago, Pago } from '../domain/Pago';
import type { PlanMembresia } from '../domain/PlanMembresia';

const ZONA_HORARIA_GIMNASIO = 'America/Lima';
const MILISEGUNDOS_POR_DIA = 86_400_000;

const formateadorFechaLima = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_HORARIA_GIMNASIO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Representación de una fila del catálogo de planes en Supabase. */
export type FilaPlanRemoto = {
  id: string;
  nombre: string;
  descripcion?: string | null;
  precio: number | string;
  moneda?: string | null;
  duracion_dias?: number | null;
  periodo_meses?: number | null;
  beneficios?: unknown;
  codigo?: string | null;
  activo?: boolean | null;
};

/** Representación de una fila de membresía devuelta por Supabase. */
export type FilaMembresia = {
  id: string;
  user_id: string;
  plan_id: string;
  fecha_inicio: string;
  fecha_fin: string;
  precio?: number | string | null;
  moneda?: string | null;
  estado?: string | null;
  condiciones?: unknown;
  planes?: FilaPlanRemoto | null;
  planes_membresia?: FilaPlanRemoto | null;
};

/** Representación de una fila de pago devuelta por Supabase. */
export type FilaPago = {
  id: string;
  user_id?: string | null;
  membresia_id: string;
  monto: number | string;
  moneda?: string | null;
  metodo?: string | null;
  metodo_pago?: string | null;
  concepto?: string | null;
  numero_factura?: string | null;
  referencia?: string | null;
  fecha_pago?: string | null;
  confirmado_en?: string | null;
  created_at?: string | null;
  estado?: string | null;
};

type ErrorConsultaSupabase = {
  code?: string;
  message?: string;
  details?: string;
};

/** Implementación del repositorio de membresías, planes y pagos sobre Supabase. */
export class SupabaseMembresiaRepository implements MembresiaRepository {
  private readonly cliente: SupabaseClient;
  private readonly obtenerAhora: () => Date;

  constructor(cliente: SupabaseClient, obtenerAhora: () => Date = () => new Date()) {
    this.cliente = cliente;
    this.obtenerAhora = obtenerAhora;
  }

  async obtenerPlanes(): Promise<PlanMembresia[]> {
    const { data: dataPlanesMem, error: errorPlanesMem } = await this.cliente
      .from('planes_membresia')
      .select('*')
      .eq('activo', true)
      .order('precio', { ascending: true });

    if (!errorPlanesMem) {
      if (dataPlanesMem && dataPlanesMem.length > 0) {
        return (dataPlanesMem as FilaPlanRemoto[]).map(mapearPlan);
      }

      // Si el catálogo canónico está vacío, verificar si existen planes en la tabla heredada antes de reconciliar.
      const { data: dataPlanesLegacy, error: errorPlanesLegacy } = await this.cliente
        .from('planes')
        .select('*')
        .order('precio', { ascending: true });

      if (errorPlanesLegacy) {
        if (esErrorEsquemaFaltante(errorPlanesLegacy)) {
          return [];
        }
        throw errorPlanesLegacy;
      }

      return ((dataPlanesLegacy ?? []) as FilaPlanRemoto[]).map(mapearPlan);
    }

    if (!esErrorEsquemaFaltante(errorPlanesMem)) {
      throw errorPlanesMem;
    }

    const { data: dataPlanes, error: errorPlanes } = await this.cliente
      .from('planes')
      .select('*')
      .order('precio', { ascending: true });

    if (errorPlanes) {
      throw errorPlanes;
    }

    return ((dataPlanes ?? []) as FilaPlanRemoto[]).map(mapearPlan);
  }

  async obtenerMembresiaActual(): Promise<Membresia | null> {
    const { data: usuarioAuth, error: errorAuth } = await this.cliente.auth.getUser();
    if (errorAuth) throw errorAuth;
    if (!usuarioAuth.user) return null;

    const filas = await this.consultarFilasMembresiaUsuario(usuarioAuth.user.id);
    if (filas.length === 0) {
      return null;
    }

    const ahora = this.obtenerAhora();
    const membresias = filas.map((fila) => mapearMembresia(fila, ahora));
    return seleccionarMembresiaPrioritaria(membresias);
  }

  async obtenerHistorialPagos(): Promise<Pago[]> {
    const { data: usuarioAuth, error: errorAuth } = await this.cliente.auth.getUser();
    if (errorAuth) throw errorAuth;
    if (!usuarioAuth.user) return [];

    const { data: membresiasUsuario, error: errorMembresias } = await this.cliente
      .from('membresias')
      .select('*')
      .eq('user_id', usuarioAuth.user.id);

    if (errorMembresias) {
      throw errorMembresias;
    }

    const filasMembresia = (membresiasUsuario ?? []) as FilaMembresia[];
    if (filasMembresia.length === 0) {
      return [];
    }

    const idsMembresias: string[] = [];
    const mapaConceptos = new Map<string, string>();

    for (const m of filasMembresia) {
      idsMembresias.push(m.id);
      const condiciones = normalizarCondicionesMembresia(
        m.condiciones,
        m.planes_membresia ?? m.planes,
        m.fecha_inicio,
        m.fecha_fin,
      );
      mapaConceptos.set(
        m.id,
        condiciones.nombre && condiciones.nombre !== 'Membresía'
          ? `Pago de ${condiciones.nombre}`
          : 'Pago de membresía',
      );
    }

    const filasPagos = await this.consultarFilasPagosPorMembresias(idsMembresias);

    const pagos = filasPagos.map((pago) => {
      const confirmadoEn = pago.confirmado_en || pago.fecha_pago || pago.created_at;
      if (!confirmadoEn) {
        throw new Error(`El pago ${pago.id} no contiene fecha de registro.`);
      }

      return {
        id: pago.id,
        membresiaId: pago.membresia_id,
        monto: Number(pago.monto),
        moneda: pago.moneda || 'PEN',
        metodo: normalizarMetodoPago(pago.metodo ?? pago.metodo_pago),
        referencia: pago.referencia ?? pago.numero_factura ?? null,
        confirmadoEn,
        concepto: pago.concepto || mapaConceptos.get(pago.membresia_id) || 'Pago de membresía',
        estado: normalizarEstadoPago(pago.estado),
      };
    });

    return pagos.sort(compararPagosPorFechaDesc);
  }

  private async consultarFilasMembresiaUsuario(userId: string): Promise<FilaMembresia[]> {
    const proyecciones = ['*, planes_membresia(*)', '*, planes(*)', '*'] as const;
    let ultimoError: unknown = null;

    for (const proyeccion of proyecciones) {
      const resultado = await this.ejecutarConsultaMembresias(userId, proyeccion);
      if (!resultado.error) {
        return resultado.filas;
      }

      ultimoError = resultado.error;
      if (!esErrorRelacionOEsquema(resultado.error)) {
        throw resultado.error;
      }
    }

    if (ultimoError) {
      throw ultimoError;
    }

    return [];
  }

  private async ejecutarConsultaMembresias(
    userId: string,
    proyeccion: string,
  ): Promise<{ filas: FilaMembresia[]; error: unknown }> {
    const consultaOrdenada = this.cliente
      .from('membresias')
      .select(proyeccion)
      .eq('user_id', userId)
      .order('fecha_fin', { ascending: false });

    // Soporta tanto el builder estándar de PostgREST (thenable en .order) como dobles de prueba con .limit().maybeSingle()
    if (typeof (consultaOrdenada as PromiseLike<unknown>).then === 'function') {
      const { data, error } = await (consultaOrdenada as unknown as PromiseLike<{
        data: FilaMembresia[] | FilaMembresia | null;
        error: unknown;
      }>);
      if (error) return { filas: [], error };
      if (!data) return { filas: [], error: null };
      return { filas: Array.isArray(data) ? data : [data], error: null };
    }

    const { data, error } = await consultaOrdenada.limit(10).maybeSingle();
    if (error) return { filas: [], error };
    if (!data) return { filas: [], error: null };
    return {
      filas: Array.isArray(data) ? (data as FilaMembresia[]) : [data as unknown as FilaMembresia],
      error: null,
    };
  }

  private async consultarFilasPagosPorMembresias(idsMembresias: string[]): Promise<FilaPago[]> {
    const filtroBase = this.cliente.from('pagos').select('*').in('membresia_id', idsMembresias);

    if (typeof (filtroBase as { order?: unknown }).order === 'function') {
      const { data, error } = await filtroBase.order('confirmado_en', { ascending: false });
      if (!error) {
        return (data ?? []) as FilaPago[];
      }

      if (esErrorEsquemaFaltante(error)) {
        const reintento = await this.cliente
          .from('pagos')
          .select('*')
          .in('membresia_id', idsMembresias)
          .order('fecha_pago', { ascending: false });

        if (reintento.error) {
          throw reintento.error;
        }
        return (reintento.data ?? []) as FilaPago[];
      }

      throw error;
    }

    const { data, error } = await filtroBase;
    if (error) {
      throw error;
    }
    return (data ?? []) as FilaPago[];
  }
}

/**
 * Normaliza una fecha simple (`YYYY-MM-DD`) o marca temporal (`timestamptz`) a fecha calendario `YYYY-MM-DD` en `America/Lima`.
 *
 * @param valor - Cadena de fecha o instancia `Date` proveniente de la base de datos.
 * @returns Fecha normalizada en formato `YYYY-MM-DD`.
 * @throws {Error} Si el valor no representa una fecha válida.
 */
export function normalizarFechaMembresia(valor: string | Date): string {
  if (valor instanceof Date) {
    if (Number.isNaN(valor.getTime())) {
      throw new Error('Fecha de membresía inválida.');
    }
    return formateadorFechaLima.format(valor);
  }

  if (typeof valor !== 'string') {
    throw new Error('Fecha de membresía inválida.');
  }

  const limpio = valor.trim();
  const coincidenciaFechaSimple = /^(\d{4})-(\d{2})-(\d{2})$/.exec(limpio);
  if (coincidenciaFechaSimple) {
    validarComponentesFecha(
      Number(coincidenciaFechaSimple[1]),
      Number(coincidenciaFechaSimple[2]),
      Number(coincidenciaFechaSimple[3]),
    );
    return limpio;
  }

  // Si un timestamptz fue almacenado a medianoche exacta UTC (00:00:00Z / +00), representa esa fecha calendario nominal.
  const coincidenciaMedianocheUtc =
    /^(\d{4})-(\d{2})-(\d{2})[T ]00:00:00(?:\.0+)?(?:Z|\+00(?::?00)?)$/i.exec(limpio);
  if (coincidenciaMedianocheUtc) {
    const anio = Number(coincidenciaMedianocheUtc[1]);
    const mes = Number(coincidenciaMedianocheUtc[2]);
    const dia = Number(coincidenciaMedianocheUtc[3]);
    validarComponentesFecha(anio, mes, dia);
    return `${coincidenciaMedianocheUtc[1]}-${coincidenciaMedianocheUtc[2]}-${coincidenciaMedianocheUtc[3]}`;
  }

  const fecha = new Date(limpio);
  if (Number.isNaN(fecha.getTime())) {
    throw new Error(`Fecha de membresía inválida: "${valor}"`);
  }

  return formateadorFechaLima.format(fecha);
}

/**
 * Normaliza las condiciones de una membresía soportando tanto `periodo_meses` (SQL) como `periodoMeses`.
 *
 * @param condicionesRaw - Valor JSON almacenado en `membresias.condiciones`.
 * @param planRel - Datos del plan relacionado cuando se consulta con join.
 * @param fechaInicio - Fecha de inicio del período para derivar meses si no están explícitos.
 * @param fechaFin - Fecha de fin del período para derivar meses si no están explícitos.
 * @returns Condiciones normalizadas para el dominio.
 */
export function normalizarCondicionesMembresia(
  condicionesRaw: unknown,
  planRel?: FilaPlanRemoto | null,
  fechaInicio?: string,
  fechaFin?: string,
): CondicionesMembresia {
  let objetoCondiciones: Record<string, unknown> | null = null;

  if (typeof condicionesRaw === 'string') {
    try {
      const parseado = JSON.parse(condicionesRaw) as unknown;
      if (typeof parseado === 'object' && parseado !== null && !Array.isArray(parseado)) {
        objetoCondiciones = parseado as Record<string, unknown>;
      }
    } catch {
      objetoCondiciones = null;
    }
  } else if (
    typeof condicionesRaw === 'object' &&
    condicionesRaw !== null &&
    !Array.isArray(condicionesRaw)
  ) {
    objetoCondiciones = condicionesRaw as Record<string, unknown>;
  }

  const nombreCandidato =
    typeof objetoCondiciones?.nombre === 'string' && objetoCondiciones.nombre.trim().length > 0
      ? objetoCondiciones.nombre.trim()
      : typeof planRel?.nombre === 'string' && planRel.nombre.trim().length > 0
        ? planRel.nombre.trim()
        : 'Membresía';

  const beneficiosRaw = objetoCondiciones?.beneficios ?? planRel?.beneficios;
  const beneficios = normalizarListaBeneficios(beneficiosRaw);

  const mesesDirectos = Number(
    objetoCondiciones?.periodoMeses ??
      objetoCondiciones?.periodo_meses ??
      planRel?.periodo_meses ??
      (planRel?.duracion_dias ? Math.max(1, Math.round(Number(planRel.duracion_dias) / 30)) : NaN),
  );

  let periodoMeses =
    Number.isFinite(mesesDirectos) && mesesDirectos > 0 ? Math.round(mesesDirectos) : 0;

  if (periodoMeses <= 0 && fechaInicio && fechaFin) {
    try {
      const dias =
        obtenerDiaEpoch(normalizarFechaMembresia(fechaFin)) -
        obtenerDiaEpoch(normalizarFechaMembresia(fechaInicio));
      periodoMeses = dias > 0 ? Math.max(1, Math.round(dias / 30)) : 1;
    } catch {
      periodoMeses = 1;
    }
  }

  if (periodoMeses <= 0) {
    periodoMeses = 1;
  }

  return {
    nombre: nombreCandidato,
    beneficios,
    periodoMeses,
  };
}

/**
 * Selecciona la membresía a mostrar priorizando el período vigente sobre renovaciones futuras o vencidas.
 *
 * @param membresias - Lista de períodos de membresía del socio.
 * @returns El período vigente si existe; si no, la renovación futura más próxima; o la última vencida.
 */
export function seleccionarMembresiaPrioritaria(membresias: Membresia[]): Membresia | null {
  if (membresias.length === 0) return null;

  const activas = membresias
    .filter((m) => m.estado === 'activa')
    .sort(
      (a, b) => b.fechaFin.localeCompare(a.fechaFin) || b.fechaInicio.localeCompare(a.fechaInicio),
    );

  if (activas.length > 0) {
    return activas[0] ?? null;
  }

  const proximas = membresias
    .filter((m) => m.estado === 'proxima')
    .sort(
      (a, b) => a.fechaInicio.localeCompare(b.fechaInicio) || a.fechaFin.localeCompare(b.fechaFin),
    );

  if (proximas.length > 0) {
    return proximas[0] ?? null;
  }

  const vencidas = [...membresias].sort(
    (a, b) => b.fechaFin.localeCompare(a.fechaFin) || b.fechaInicio.localeCompare(a.fechaInicio),
  );

  return vencidas[0] ?? null;
}

/**
 * Normaliza el estado de un pago registrado en Supabase.
 *
 * @param estadoRaw - Estado textual almacenado en la fila o `undefined` en tablas de pagos confirmados.
 * @returns Estado tipado del pago.
 */
export function normalizarEstadoPago(estadoRaw?: string | null): EstadoPago {
  if (!estadoRaw) return 'confirmado';
  const limpio = estadoRaw.trim().toLowerCase();

  if (limpio === 'pendiente' || limpio === 'en_proceso' || limpio === 'procesando') {
    return 'pendiente';
  }
  if (
    limpio === 'fallido' ||
    limpio === 'rechazado' ||
    limpio === 'error' ||
    limpio === 'cancelado' ||
    limpio === 'anulado'
  ) {
    return 'fallido';
  }
  if (limpio === 'reembolsado' || limpio === 'devuelto') {
    return 'reembolsado';
  }
  return 'confirmado';
}

/**
 * Transforma una fila remota de membresía en la entidad de dominio calculando vigencia en `America/Lima`.
 *
 * @param fila - Registro crudo devuelto por Supabase.
 * @param ahora - Fecha de referencia para evaluar vigencia.
 * @returns Entidad `Membresia` normalizada.
 */
export function mapearMembresia(fila: FilaMembresia, ahora: Date = new Date()): Membresia {
  const fechaInicio = normalizarFechaMembresia(fila.fecha_inicio);
  const fechaFin = normalizarFechaMembresia(fila.fecha_fin);
  const fechaHoy = normalizarFechaMembresia(ahora);

  const diaInicio = obtenerDiaEpoch(fechaInicio);
  const diaFin = obtenerDiaEpoch(fechaFin);
  const diaHoy = obtenerDiaEpoch(fechaHoy);

  const estadoExplicito = fila.estado?.trim().toLowerCase();
  let estado: EstadoMembresia;
  let diasRestantes: number;

  if (
    estadoExplicito === 'cancelada' ||
    estadoExplicito === 'inactiva' ||
    estadoExplicito === 'anulada' ||
    (estadoExplicito === 'vencida' && diaHoy > diaFin)
  ) {
    estado = 'vencida';
    diasRestantes = 0;
  } else if (estadoExplicito === 'vencida' && diaHoy <= diaFin) {
    estado = 'vencida';
    diasRestantes = 0;
  } else if (diaHoy < diaInicio) {
    estado = 'proxima';
    diasRestantes = Math.max(1, diaFin - diaInicio);
  } else if (diaHoy <= diaFin) {
    estado = 'activa';
    diasRestantes = Math.max(1, diaFin - diaHoy);
  } else {
    estado = 'vencida';
    diasRestantes = 0;
  }

  const planRel = fila.planes_membresia ?? fila.planes;
  const condiciones = normalizarCondicionesMembresia(
    fila.condiciones,
    planRel,
    fechaInicio,
    fechaFin,
  );

  const precioCandidato =
    fila.precio != null
      ? Number(fila.precio)
      : planRel?.precio != null
        ? Number(planRel.precio)
        : 0;

  return {
    id: fila.id,
    userId: fila.user_id,
    planId: fila.plan_id,
    fechaInicio,
    fechaFin,
    precio: Number.isFinite(precioCandidato) ? precioCandidato : 0,
    moneda: fila.moneda || planRel?.moneda || 'PEN',
    condiciones,
    estado,
    diasRestantes,
  };
}

function mapearPlan(fila: FilaPlanRemoto): PlanMembresia {
  const codigo = (fila.codigo || fila.nombre).trim().toUpperCase().replace(/\s+/g, '-');
  const meses = Number(
    fila.periodo_meses ??
      (fila.duracion_dias ? Math.max(1, Math.round(Number(fila.duracion_dias) / 30)) : 1),
  );

  return {
    id: fila.id,
    codigo,
    nombre: fila.nombre,
    precio: Number(fila.precio),
    moneda: fila.moneda || 'PEN',
    periodoMeses: Number.isFinite(meses) && meses > 0 ? Math.round(meses) : 1,
    beneficios: normalizarListaBeneficios(fila.beneficios),
    activo: fila.activo ?? true,
    destacado: codigo.includes('SMART') || codigo.includes('PRO') || codigo.includes('VIP'),
  };
}

function normalizarListaBeneficios(valor: unknown): string[] {
  if (Array.isArray(valor)) {
    return valor.filter(
      (item): item is string => typeof item === 'string' && item.trim().length > 0,
    );
  }
  if (typeof valor === 'string' && valor.trim().length > 0) {
    try {
      const parseado = JSON.parse(valor) as unknown;
      if (Array.isArray(parseado)) {
        return parseado.filter(
          (item): item is string => typeof item === 'string' && item.trim().length > 0,
        );
      }
    } catch {
      return [valor.trim()];
    }
  }
  return [];
}

function normalizarMetodoPago(metodoRaw?: string | null): MetodoPago {
  if (!metodoRaw) return 'otro';
  const limpio = metodoRaw.trim().toLowerCase();
  if (
    limpio === 'efectivo' ||
    limpio === 'transferencia' ||
    limpio === 'tarjeta' ||
    limpio === 'otro'
  ) {
    return limpio;
  }
  return 'otro';
}

function compararPagosPorFechaDesc(a: Pago, b: Pago): number {
  const tiempoA = Date.parse(a.confirmadoEn);
  const tiempoB = Date.parse(b.confirmadoEn);

  if (!Number.isNaN(tiempoA) && !Number.isNaN(tiempoB) && tiempoB !== tiempoA) {
    return tiempoB - tiempoA;
  }

  return b.confirmadoEn.localeCompare(a.confirmadoEn) || b.id.localeCompare(a.id);
}

function validarComponentesFecha(anio: number, mes: number, dia: number): void {
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) {
    throw new Error('Fecha de membresía fuera de rango.');
  }
  const fechaUtc = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    fechaUtc.getUTCFullYear() !== anio ||
    fechaUtc.getUTCMonth() + 1 !== mes ||
    fechaUtc.getUTCDate() !== dia
  ) {
    throw new Error('Fecha de membresía inexistente en el calendario.');
  }
}

function obtenerDiaEpoch(fechaIsoSimple: string): number {
  const partes = fechaIsoSimple.split('-').map(Number);
  return Math.trunc(Date.UTC(partes[0]!, partes[1]! - 1, partes[2]!) / MILISEGUNDOS_POR_DIA);
}

function esErrorEsquemaFaltante(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as ErrorConsultaSupabase;
  return err.code === 'PGRST205' || err.code === '42P01' || err.code === '42703';
}

function esErrorRelacionOEsquema(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as ErrorConsultaSupabase;
  return err.code === 'PGRST200' || esErrorEsquemaFaltante(error);
}
