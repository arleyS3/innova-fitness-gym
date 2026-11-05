import { useQuery } from '@tanstack/react-query';

import { useUsuarioActual } from '@/features/autenticacion/hooks/useUsuarioActual';
import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseAsistenciaRepository } from '../data/SupabaseAsistenciaRepository';
import type { Asistencia } from '../domain/Asistencia';

export const claveConsultaHistorialAsistencias = ['asistencias', 'historial'] as const;

/** Hook para obtener el historial real del socio desde Supabase. */
export function useHistorialAsistencias() {
  const usuarioQuery = useUsuarioActual();
  const usuarioId = usuarioQuery.data?.identificador;
  const historialQuery = useQuery<Asistencia[]>({
    queryKey: [...claveConsultaHistorialAsistencias, usuarioId ?? null],
    queryFn: () => {
      if (!usuarioId) {
        throw new Error('Inicia sesión para consultar tu historial de asistencias.');
      }

      return new SupabaseAsistenciaRepository(obtenerClienteSupabase()).obtenerHistorialAsistencias(
        usuarioId,
      );
    },
    enabled: usuarioId !== undefined && !usuarioQuery.isError && !usuarioQuery.isFetching,
    staleTime: 1000 * 60,
  });

  return { ...historialQuery, usuarioQuery };
}
