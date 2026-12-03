import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseAgendaRepository } from '../data/SupabaseAgendaRepository';
import type { EntradaSesion, SesionAgenda } from '../domain/agenda';
import type { SemanaAgenda } from '../domain/agendaSemanal';

/** Clave de la consulta que resuelve agendaadministracion del panel. */
export const claveAgendaAdministracion = ['administracion', 'agenda'] as const;

/**
 * Clave de la semana visible.
 *
 * Cuelga de {@link claveAgendaAdministracion}: cada semana leída se guarda con su propio rango,
 * así que cambiar de semana con las flechas no reutiliza la anterior, e invalidar la agenda
 * invalida de una vez todas las semanas ya leídas.
 *
 * @param semana - Semana visible.
 * @returns La clave de la consulta de esa semana.
 */
export function claveAgendaSemanal(semana: SemanaAgenda) {
  return [
    ...claveAgendaAdministracion,
    'semana',
    semana.desde.toISOString(),
    semana.hasta.toISOString(),
  ] as const;
}

/** Lee las sesiones próximas de la agenda. */
export function useSesionesAgenda() {
  return useQuery<SesionAgenda[]>({
    queryKey: claveAgendaAdministracion,
    queryFn: () =>
      new SupabaseAgendaRepository(obtenerClienteSupabase()).listarProximas(new Date()),
  });
}

/**
 * Lee las sesiones de la semana visible.
 *
 * Pide el rango de la semana de Lima con `listarEnRango` en vez de filtrar la lista corta de
 * próximas: la tabla necesita también los días que ya pasaron y el domingo completo.
 *
 * @param semana - Semana visible.
 * @returns Sesiones del rango, estado de carga, error y función para reintentar.
 */
export function useSesionesAgendaSemanal(semana: SemanaAgenda) {
  return useQuery<SesionAgenda[]>({
    queryKey: claveAgendaSemanal(semana),
    queryFn: () =>
      new SupabaseAgendaRepository(obtenerClienteSupabase()).listarEnRango(
        semana.desde,
        semana.hasta,
      ),
  });
}

/**
 * Crea una sesión o su serie semanal y refresca la agenda.
 *
 * No reintenta: si una fecha ya existe, repetir la escritura solo vuelve a fallar.
 */
export function useCrearSesiones() {
  const clienteConsultas = useQueryClient();

  return useMutation<number, Error, EntradaSesion>({
    mutationFn: (entrada) => new SupabaseAgendaRepository(obtenerClienteSupabase()).crear(entrada),
    retry: false,
    onSuccess: () => clienteConsultas.invalidateQueries({ queryKey: claveAgendaAdministracion }),
  });
}

/** Cancela una sesión sin reservas y refresca la agenda. */
export function useCancelarSesion() {
  const clienteConsultas = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: (sesionId) =>
      new SupabaseAgendaRepository(obtenerClienteSupabase()).cancelar(sesionId),
    retry: false,
    onSuccess: () => clienteConsultas.invalidateQueries({ queryKey: claveAgendaAdministracion }),
  });
}

/** Cambia cupo, sala o instructor de una sesión y refresca la agenda. */
export function useActualizarSesion() {
  const clienteConsultas = useQueryClient();

  return useMutation<
    void,
    Error,
    { sesionId: string; cupo: number; sala: string | null; instructorId: string }
  >({
    mutationFn: ({ sesionId, cupo, sala, instructorId }) =>
      new SupabaseAgendaRepository(obtenerClienteSupabase()).actualizarSesion(
        sesionId,
        cupo,
        sala,
        instructorId,
      ),
    retry: false,
    onSuccess: () => clienteConsultas.invalidateQueries({ queryKey: claveAgendaAdministracion }),
  });
}

/**
 * Suma lugares al cupo de una sesión y refresca la agenda.
 *
 * La cuenta la hace `abrir_cupos_sesion()` en la base, que exige la capacidad `abrir_cupos`.
 * No reintenta: si falta el permiso, repetir la escritura solo vuelve a fallar.
 */
export function useAbrirCupos() {
  const clienteConsultas = useQueryClient();

  return useMutation<number, Error, { sesionId: string; cuposExtra: number }>({
    mutationFn: ({ sesionId, cuposExtra }) =>
      new SupabaseAgendaRepository(obtenerClienteSupabase()).abrirCupos(sesionId, cuposExtra),
    retry: false,
    onSuccess: () => clienteConsultas.invalidateQueries({ queryKey: claveAgendaAdministracion }),
  });
}
