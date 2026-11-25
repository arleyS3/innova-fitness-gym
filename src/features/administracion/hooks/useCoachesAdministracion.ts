import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseCoachRepository } from '../data/SupabaseCoachRepository';
import type { Coach, EntradaCoach } from '../domain/Coach';
import type { FichaCoach } from '../domain/fichaCoach';

/** Clave de la consulta que resuelve coachesadministracion del panel. */
export const claveCoachesAdministracion = ['administracion', 'coaches'] as const;

/** Lee los coaches con su ficha para el panel. */
export function useCoachesAdministracion() {
  return useQuery<Coach[]>({
    queryKey: claveCoachesAdministracion,
    queryFn: () => new SupabaseCoachRepository(obtenerClienteSupabase()).listar(),
  });
}

/**
 * Da de alta un coach y refresca la lista.
 *
 * No reintenta: si el correo ya está registrado, repetir la llamada solo repite el rechazo.
 */
export function useCrearCoach() {
  const clienteConsultas = useQueryClient();

  return useMutation<string, Error, EntradaCoach>({
    mutationFn: (entrada) => new SupabaseCoachRepository(obtenerClienteSupabase()).crear(entrada),
    retry: false,
    onSuccess: () => clienteConsultas.invalidateQueries({ queryKey: claveCoachesAdministracion }),
  });
}

/** Actualiza la ficha de un coach y refresca la lista. */
export function useActualizarCoach() {
  const clienteConsultas = useQueryClient();

  return useMutation<void, Error, { userId: string; ficha: FichaCoach }>({
    mutationFn: ({ userId, ficha }) =>
      new SupabaseCoachRepository(obtenerClienteSupabase()).actualizar(userId, ficha),
    retry: false,
    onSuccess: () => clienteConsultas.invalidateQueries({ queryKey: claveCoachesAdministracion }),
  });
}
