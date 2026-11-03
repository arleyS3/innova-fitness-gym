import type { SupabaseClient } from '@supabase/supabase-js';

import type { ProgresoPersonal, ProgresoRepository } from '../domain/ProgresoRepository';
import type { MedicionPeso, SesionSemana } from '../domain/progresoPersonal';

/** Cantidad de mediciones usadas por la serie: alcanza para leer la evolución reciente. */
const LIMITE_MEDICIONES = 20;

/** La semana del gimnasio dura exactamente siete días y Lima no tiene horario de verano. */
const DURACION_SEMANA_MS = 7 * 24 * 60 * 60 * 1000;

/** Progreso vacío para una persona sin sesión iniciada; nunca datos demostrativos. */
export const PROGRESO_VACIO: ProgresoPersonal = {
  medicionesPeso: [],
  metaPesoKg: null,
  objetivoSemanal: null,
  metaSemanalDesde: null,
  sesionesSemana: [],
};

/**
 * Error de consulta sin sesión iniciada.
 * La pantalla lo distingue de un error de red para no mostrar datos faltantes falsos.
 */
export class ProgresoSinSesionError extends Error {
  constructor() {
    super('Iniciá sesión para consultar tu progreso.');
    this.name = 'ProgresoSinSesionError';
  }
}

type SesionRemota = {
  inicio: string;
  fin: string;
};

type FilaResumen = {
  peso_actual_kg: number | string | null;
  meta_peso_kg: number | string | null;
  clases_objetivo_semanal: number | null;
  meta_semanal_desde: string | null;
};

type FilaMedicion = {
  peso_kg: number | string;
  medido_en: string;
};

/** PostgREST puede tipar la relación embebida como objeto o como arreglo según la cardinalidad. */
type FilaReservaSemana = {
  id: string;
  estado: string;
  sesiones_clase: SesionRemota | SesionRemota[] | null;
  asistencias_clase: { id: string }[] | null;
};

/** Convierte valores numéricos de PostgREST, que llegan como texto en `numeric`. */
function numeroONulo(valor: number | string | null | undefined): number | null {
  if (valor === null || valor === undefined) {
    return null;
  }

  const numero = Number(valor);

  return Number.isFinite(numero) ? numero : null;
}

/** Normaliza la sesión embebida, que puede llegar como objeto o como arreglo de uno. */
function sesionDeFila(fila: FilaReservaSemana): SesionRemota | null {
  const sesion = fila.sesiones_clase;

  if (!sesion) {
    return null;
  }

  return Array.isArray(sesion) ? (sesion[0] ?? null) : sesion;
}

/** Implementación del repositorio de progreso sobre los objetos ya existentes en Supabase. */
export class SupabaseProgresoRepository implements ProgresoRepository {
  private readonly cliente: SupabaseClient;

  constructor(cliente: SupabaseClient) {
    this.cliente = cliente;
  }

  async obtenerProgresoPersonal(inicioSemana: string): Promise<ProgresoPersonal> {
    const { data: authData } = await this.cliente.auth.getUser();
    const usuarioId = authData.user?.id;

    if (!usuarioId) {
      throw new ProgresoSinSesionError();
    }

    const finSemana = new Date(Date.parse(inicioSemana) + DURACION_SEMANA_MS).toISOString();

    const [resumen, mediciones, reservas] = await Promise.all([
      this.cliente.rpc('obtener_progreso_personal'),
      this.cliente
        .from('mediciones_peso')
        .select('peso_kg, medido_en')
        .eq('user_id', usuarioId)
        .order('medido_en', { ascending: false })
        .limit(LIMITE_MEDICIONES),
      this.cliente
        .from('reservas_clase')
        .select('id, estado, sesiones_clase!inner(inicio, fin), asistencias_clase(id)')
        .eq('user_id', usuarioId)
        .neq('estado', 'cancelada_temprana')
        .gte('sesiones_clase.inicio', inicioSemana)
        .lt('sesiones_clase.inicio', finSemana),
    ]);

    const error = resumen.error ?? mediciones.error ?? reservas.error;

    if (error) {
      throw new Error(error.message);
    }

    const filaResumen = ((resumen.data ?? []) as FilaResumen[])[0] ?? null;

    const medicionesPeso = ((mediciones.data ?? []) as FilaMedicion[])
      .map<MedicionPeso>((fila) => ({
        pesoKg: Number(fila.peso_kg),
        medidoEn: fila.medido_en,
      }))
      .reverse();

    const sesionesSemana = ((reservas.data ?? []) as FilaReservaSemana[]).flatMap<SesionSemana>(
      (fila) => {
        const sesion = sesionDeFila(fila);

        if (!sesion) {
          return [];
        }

        return [
          {
            inicio: sesion.inicio,
            fin: sesion.fin,
            asistio: (fila.asistencias_clase ?? []).length > 0,
          },
        ];
      },
    );

    return {
      medicionesPeso,
      metaPesoKg: numeroONulo(filaResumen?.meta_peso_kg),
      objetivoSemanal: numeroONulo(filaResumen?.clases_objetivo_semanal),
      metaSemanalDesde: filaResumen?.meta_semanal_desde ?? null,
      sesionesSemana,
    };
  }
}
