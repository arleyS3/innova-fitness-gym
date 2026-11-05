import { useMutation, useQueryClient } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseNotificacionRepository } from '../data/SupabaseNotificacionRepository';
import { claveConsultaNotificaciones } from './useNotificaciones';

/** Hook que provee mutaciones para marcar una o todas las notificaciones como leídas. */
export function useMarcarNotificaciones() {
  const queryClient = useQueryClient();

  const marcarUna = useMutation({
    mutationFn: async (id: string) => {
      const repositorio = new SupabaseNotificacionRepository(obtenerClienteSupabase());
      await repositorio.marcarComoLeida(id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: claveConsultaNotificaciones });
    },
  });

  const marcarTodas = useMutation({
    mutationFn: async () => {
      const repositorio = new SupabaseNotificacionRepository(obtenerClienteSupabase());
      await repositorio.marcarTodasComoLeidas();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: claveConsultaNotificaciones });
    },
  });

  return {
    marcarComoLeida: (id: string) => marcarUna.mutate(id),
    marcarTodasComoLeidas: () => marcarTodas.mutate(),
    estaMarcando: marcarUna.isPending || marcarTodas.isPending,
    errorMarcado: marcarUna.error ?? marcarTodas.error ?? null,
    limpiarErrorMarcado: () => {
      marcarUna.reset();
      marcarTodas.reset();
    },
  };
}
