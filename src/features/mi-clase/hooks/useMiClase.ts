import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseMiClaseRepository } from '../data/SupabaseMiClaseRepository';
import type { AsistenciaRegistrada, SesionDelCoach } from '../domain/MiClase';

export const claveMiClase = ['mi-clase', 'sesiones'] as const;

/** Lee las sesiones de hoy que dicta el coach autenticado. */
export function useMisSesionesDelDia() {
  return useQuery<SesionDelCoach[]>({
    queryKey: claveMiClase,
    queryFn: () => new SupabaseMiClaseRepository(obtenerClienteSupabase()).listarHoy(),
  });
}

/**
 * Marca la asistencia de un pase escaneado.
 *
 * No reintenta: el pase es de un solo uso y el servidor ya lo consumió, así que repetir la
 * llamada solo devolvería un rechazo.
 */
export function useRegistrarAsistencia() {
  const clienteConsultas = useQueryClient();

  return useMutation<AsistenciaRegistrada, Error, { sesionId: string; token: string }>({
    mutationFn: ({ sesionId, token }) =>
      new SupabaseMiClaseRepository(obtenerClienteSupabase()).registrar(sesionId, token),
    retry: false,
    onSuccess: () => clienteConsultas.invalidateQueries({ queryKey: claveMiClase }),
  });
}
