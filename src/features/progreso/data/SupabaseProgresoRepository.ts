import type { SupabaseClient } from '@supabase/supabase-js';

import type {
  ProgresoPersonal,
  ProgresoRepository,
  VentanasProgreso,
} from '../domain/ProgresoRepository';
import type { MedicionPeso, SesionSemana } from '../domain/progresoPersonal';

/** La semana del gimnasio dura exactamente siete días y Lima no tiene horario de verano. */
const DURACION_SEMANA_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Error de consulta sin sesión iniciada.
 * La pantalla lo distingue de un error de red para no mostrar datos faltantes falsos.
 */
/**
 * Convierte el valor crudo de `profiles.objetivo_peso` al objetivo del dominio.
 *
 * @param valor - Texto tal como lo devuelve la base.
 * @returns El objetivo admitido, o `null` si la cuenta no lo declaró.
 */
function normalizarObjetivoPeso(
  valor: string | null | undefined,
): 'bajar' | 'subir' | 'mantener' | null {
  return OBJETIVOS_PESO.find((objetivo) => objetivo === valor) ?? null;
}

/**
 * Descarta tallas fuera del rango humano admitido por la base.
 *
 * @param valor - Centímetros tal como vienen en la fila.
 * @returns La talla válida, o `null` si falta o está fuera de 100-250 cm.
 */
function normalizarTalla(valor: number | null | undefined): number | null {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) {
    return null;
  }

  return valor >= 100 && valor <= 250 ? Math.round(valor) : null;
}

/** Error de dominio cuando la consulta de progreso corre sin sesión iniciada. */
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

type FilaPerfil = {
  created_at: string | null;
  objetivo_peso: string | null;
  talla_cm: number | null;
};

/** Objetivos de peso admitidos; cualquier otro valor se descarta al leer la fila. */
const OBJETIVOS_PESO = ['bajar', 'subir', 'mantener'] as const;

/** PostgREST puede tipar la relación embebida como objeto o como arreglo según la cardinalidad. */
type FilaReservaSemana = {
  id: string;
  estado: string;
  sesiones_clase: SesionRemota | SesionRemota[] | null;
  asistencias_clase: { reserva_id: string }[] | null;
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

  async obtenerProgresoPersonal(ventanas: VentanasProgreso): Promise<ProgresoPersonal> {
    const { data: authData } = await this.cliente.auth.getUser();
    const usuarioId = authData.user?.id;

    if (!usuarioId) {
      throw new ProgresoSinSesionError();
    }

    const finSemana = new Date(
      Date.parse(ventanas.inicioSemana) + DURACION_SEMANA_MS,
    ).toISOString();

    const [resumen, mediciones, primera, perfil, reservas] = await Promise.all([
      this.cliente.rpc('obtener_progreso_personal'),
      this.cliente
        .from('mediciones_peso')
        .select('peso_kg, medido_en')
        .eq('user_id', usuarioId)
        .gte('medido_en', ventanas.inicioVentana)
        .order('medido_en', { ascending: true }),
      this.cliente
        .from('mediciones_peso')
        .select('peso_kg, medido_en')
        .eq('user_id', usuarioId)
        .order('medido_en', { ascending: true })
        .limit(1),
      this.cliente
        .from('profiles')
        .select('created_at, objetivo_peso, talla_cm')
        .eq('user_id', usuarioId)
        .limit(1),
      this.cliente
        .from('reservas_clase')
        .select('id, estado, sesiones_clase!inner(inicio, fin), asistencias_clase(reserva_id)')
        .eq('user_id', usuarioId)
        .neq('estado', 'cancelada_temprana')
        .gte('sesiones_clase.inicio', ventanas.inicioSemana)
        .lt('sesiones_clase.inicio', finSemana),
    ]);

    const error =
      resumen.error ?? mediciones.error ?? primera.error ?? perfil.error ?? reservas.error;

    if (error) {
      throw new Error(error.message);
    }

    const filaResumen = ((resumen.data ?? []) as FilaResumen[])[0] ?? null;
    const filaPerfil = ((perfil.data ?? []) as FilaPerfil[])[0] ?? null;

    const medicionesPeso = ((mediciones.data ?? []) as FilaMedicion[]).map<MedicionPeso>(
      (fila) => ({
        pesoKg: Number(fila.peso_kg),
        medidoEn: fila.medido_en,
      }),
    );

    const filaPrimera = ((primera.data ?? []) as FilaMedicion[])[0] ?? null;
    const primeraMedicionPeso: MedicionPeso | null = filaPrimera
      ? { pesoKg: Number(filaPrimera.peso_kg), medidoEn: filaPrimera.medido_en }
      : null;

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
      primeraMedicionPeso,
      metaPesoKg: numeroONulo(filaResumen?.meta_peso_kg),
      perfilCreadoEn: filaPerfil?.created_at ?? null,
      objetivoPeso: normalizarObjetivoPeso(filaPerfil?.objetivo_peso),
      tallaCm: normalizarTalla(filaPerfil?.talla_cm),
      objetivoSemanal: numeroONulo(filaResumen?.clases_objetivo_semanal),
      metaSemanalDesde: filaResumen?.meta_semanal_desde ?? null,
      sesionesSemana,
    };
  }

  /**
   * Registra el peso declarado por el titular en la fecha que marca el servidor.
   *
   * `medido_en` no se envía: la tabla lo completa con su `default now()`, así una fecha
   * adelantada o atrasada del dispositivo no reordena la serie de peso.
   * La base valida el rango (30-400 kg) y la política RLS de `mediciones_peso` impide escribir
   * mediciones de otra persona.
   *
   * @param pesoKg - Peso en kilogramos.
   */
  async registrarPeso(pesoKg: number): Promise<void> {
    const { data: authData } = await this.cliente.auth.getUser();
    const usuarioId = authData.user?.id;

    if (!usuarioId) {
      throw new ProgresoSinSesionError();
    }

    const { error } = await this.cliente.from('mediciones_peso').insert({
      user_id: usuarioId,
      peso_kg: Math.round(pesoKg * 10) / 10,
    });

    if (error) {
      throw new Error(error.message);
    }
  }

  /**
   * Define o actualiza el peso objetivo del titular en una sola fila.
   *
   * `metas_peso` tiene `user_id` como clave, así que el upsert reusa la fila de la persona en
   * lugar de acumular metas viejas. `updated_at` no se envía: lo completa el default del
   * servidor, igual que `medido_en` en las mediciones. La política RLS de la tabla impide
   * escribir la meta de otra persona.
   *
   * @param pesoKg - Peso objetivo en kilogramos, ya validado por el dominio.
   */
  async guardarMetaPeso(pesoKg: number): Promise<void> {
    const { data: authData } = await this.cliente.auth.getUser();
    const usuarioId = authData.user?.id;

    if (!usuarioId) {
      throw new ProgresoSinSesionError();
    }

    const { error } = await this.cliente.from('metas_peso').upsert(
      {
        user_id: usuarioId,
        peso_objetivo_kg: Math.round(pesoKg * 10) / 10,
      },
      { onConflict: 'user_id' },
    );

    if (error) {
      throw new Error(error.message);
    }
  }
}
