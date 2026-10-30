import { useQuery } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseNotificacionRepository } from '../data/SupabaseNotificacionRepository';
import type { Notificacion } from '../domain/Notificacion';

export const claveConsultaNotificaciones = ['notificaciones'] as const;

/** Hook para consultar las notificaciones del socio. */
export function useNotificaciones() {
  return useQuery<Notificacion[]>({
    queryKey: claveConsultaNotificaciones,
    queryFn: async () => {
      const repositorio = new SupabaseNotificacionRepository(obtenerClienteSupabase());
      return repositorio.obtenerNotificaciones();
    },
    staleTime: 1000 * 60 * 2,
  });
}
