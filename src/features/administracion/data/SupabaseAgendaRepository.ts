import type { SupabaseClient } from '@supabase/supabase-js';

import type { AgendaRepository } from '../domain/AgendaRepository';
import type { EntradaSesion, SesionAgenda } from '../domain/agenda';
import { fechasDeRepeticion } from '../domain/agenda';
import { abrirCuposSesion } from '../domain/abrirCupos';

/** Columnas de la agenda; el join trae el nombre de la clase. */
const COLUMNAS = 'id, inicio, fin, cupo, sala, instructor_id, clases!inner (nombre, codigo)';

/** Tope de filas que devuelve la lista corta de próximas, para no traer un año entero. */
const LIMITE = 120;

/**
 * Filas que pide cada lote de la lectura semanal.
 *
 * Es sólo el tamaño de la página del servidor: el bucle sigue pidiendo lotes hasta terminar el
 * rango, así que una semana cargada no se corta en la primera página.
 */
const TAMANO_LOTE = 120;

const MINUTOS_POR_HORA = 60_000;

type FilaClase = { nombre: string; codigo: string };

type FilaAgenda = {
  id: string;
  inicio: string;
  fin: string;
  cupo: number;
  sala: string | null;
  instructor_id: string;
  clases: FilaClase | FilaClase[] | null;
};

/**
 * Cadena mínima de PostgREST que usa la lectura por lotes.
 *
 * El cliente real la cumple; el tipo estructural evita depender de los genéricos del constructor
 * de consultas, que no se pueden anotar sin arrastrar la forma completa del cliente.
 */
type ConsultaAgenda = {
  select: (columnas: string) => ConsultaAgenda;
  gte: (campo: string, valor: string) => ConsultaAgenda;
  lt: (campo: string, valor: string) => ConsultaAgenda;
  or: (expresion: string) => ConsultaAgenda;
  order: (campo: string, opciones: { ascending: boolean }) => ConsultaAgenda;
  limit: (cantidad: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

/**
 * Arranca la consulta del rango de una semana.
 *
 * @param cliente - Cliente de Supabase de la sesión.
 * @param desde - Primer instante incluido.
 * @param hasta - Primer instante excluido.
 * @returns La consulta con las dos condiciones del rango puestas.
 */
function consultaDelRango(cliente: SupabaseClient, desde: Date, hasta: Date): ConsultaAgenda {
  // SAFETY: la cadena que se usa acá es la de PostgREST —`select`, `gte`, `lt`, `or`, `order` y
  // `limit`—; el cliente real la implementa y `COLUMNAS` fija las columnas que se piden.
  const tabla = cliente.from('sesiones_clase') as unknown as ConsultaAgenda;

  return tabla
    .select(COLUMNAS)
    .gte('inicio', desde.toISOString())
    .lt('inicio', hasta.toISOString());
}

/** Traduce una fila de Supabase al modelo de la agenda. */
function aSesion(fila: FilaAgenda): SesionAgenda {
  const clase = Array.isArray(fila.clases) ? fila.clases[0] : fila.clases;

  return {
    id: fila.id,
    inicio: fila.inicio,
    fin: fila.fin,
    cupo: fila.cupo,
    sala: fila.sala,
    instructorId: fila.instructor_id,
    claseNombre: clase?.nombre ?? 'Sin clase',
    claseCodigo: clase?.codigo ?? '',
  };
}

/** Implementación de la agenda sobre Supabase. */
export class SupabaseAgendaRepository implements AgendaRepository {
  private readonly cliente: SupabaseClient;

  constructor(cliente: SupabaseClient) {
    this.cliente = cliente;
  }

  async listarProximas(desde: Date): Promise<SesionAgenda[]> {
    const { data, error } = await this.cliente
      .from('sesiones_clase')
      .select(COLUMNAS)
      .gt('inicio', desde.toISOString())
      .order('inicio', { ascending: true })
      .limit(LIMITE);

    if (error) {
      throw new Error(error.message);
    }

    // SAFETY: `COLUMNAS` fija las columnas y el join con `clases`, así que la forma que
    // devuelve PostgREST coincide con `FilaAgenda`; no hay tipos generados de la base.
    return ((data ?? []) as unknown as FilaAgenda[]).map(aSesion);
  }

  async listarEnRango(desde: Date, hasta: Date): Promise<SesionAgenda[]> {
    const sesiones: SesionAgenda[] = [];
    const vistas = new Set<string>();
    let ultima: SesionAgenda | null = null;

    // La lectura es por lotes con llave (inicio, id): el tope de cada lote no recorta la semana,
    // y dos sesiones con el mismo inicio no se pisan en el corte.
    for (;;) {
      const rango: ConsultaAgenda = consultaDelRango(this.cliente, desde, hasta);
      const conLlave: ConsultaAgenda =
        ultima === null
          ? rango
          : rango.or(
              `inicio.gt.${new Date(ultima.inicio).toISOString()},and(inicio.eq.${new Date(ultima.inicio).toISOString()},id.gt.${ultima.id})`,
            );

      const { data, error } = await conLlave
        .order('inicio', { ascending: true })
        .order('id', { ascending: true })
        .limit(TAMANO_LOTE);

      if (error) {
        throw new Error(error.message);
      }

      // SAFETY: `COLUMNAS` fija las columnas y el join con `clases`, así que la forma que
      // devuelve PostgREST coincide con `FilaAgenda`; no hay tipos generados de la base.
      const lote = ((data ?? []) as unknown as FilaAgenda[]).map(aSesion);
      let nuevas = 0;

      for (const sesion of lote) {
        if (!vistas.has(sesion.id)) {
          vistas.add(sesion.id);
          sesiones.push(sesion);
          nuevas += 1;
        }
      }

      // Un lote incompleto es el final del rango; `nuevas === 0` evita repetir el último lote
      // entero si una escritura concurrente devuelve el mismo corte.
      if (lote.length < TAMANO_LOTE || nuevas === 0) {
        return sesiones;
      }

      ultima = lote[lote.length - 1];
    }
  }

  async crear(entrada: EntradaSesion): Promise<number> {
    const inicio = new Date(`${entrada.fecha}T${entrada.hora}:00`);
    const hasta = entrada.hasta ? new Date(`${entrada.hasta}T${entrada.hora}:00`) : inicio;
    const fechas = fechasDeRepeticion(inicio, entrada.dias, hasta);

    if (fechas.length === 0) {
      return 0;
    }

    const filas = fechas.map((fecha) => ({
      clase_id: entrada.claseId,
      cupo: entrada.cupo,
      fin: new Date(fecha.getTime() + entrada.duracionMinutos * MINUTOS_POR_HORA).toISOString(),
      inicio: fecha.toISOString(),
      instructor_id: entrada.instructorId,
      sala: entrada.sala,
    }));

    const { data, error } = await this.cliente.from('sesiones_clase').insert(filas).select('id');

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []).length;
  }

  async actualizarSesion(
    sesionId: string,
    cupo: number,
    sala: string | null,
    instructorId: string,
  ): Promise<void> {
    const { error } = await this.cliente
      .from('sesiones_clase')
      .update({
        cupo,
        instructor_id: instructorId,
        sala,
      })
      .eq('id', sesionId);

    if (error) {
      throw new Error(error.message);
    }
  }

  /**
   * Suma lugares al cupo de una sesión sin tocar las reservas.
   *
   * @param sesionId - Sesión a la que se le suman lugares.
   * @param cuposExtra - Lugares nuevos, ya validados en el formulario.
   * @returns El cupo total de la sesión después de la suma.
   */
  async abrirCupos(sesionId: string, cuposExtra: number): Promise<number> {
    return abrirCuposSesion(this.cliente, sesionId, cuposExtra);
  }

  async cancelar(sesionId: string): Promise<void> {
    const { count, error } = await this.cliente
      .from('reservas_clase')
      .select('id', { count: 'exact', head: true })
      .eq('sesion_id', sesionId);

    if (error) {
      throw new Error(error.message);
    }

    if ((count ?? 0) > 0) {
      throw new Error(
        `La sesión tiene ${count} reserva(s): avisá a los socios antes de cancelarla`,
      );
    }

    const { error: errorBorrado } = await this.cliente
      .from('sesiones_clase')
      .delete()
      .eq('id', sesionId);

    if (errorBorrado) {
      throw new Error(errorBorrado.message);
    }
  }
}
