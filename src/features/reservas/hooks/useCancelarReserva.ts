import { useMutation, useQueryClient } from '@tanstack/react-query';

import { claveConsultaSesionesClases } from '@/features/clases/hooks/useSesionesClases';
import { claveConsultaProgresoPersonal } from '@/features/progreso/hooks/useProgresoPersonal';
import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseReservaRepository } from '../data/SupabaseReservaRepository';
import { claveConsultaMisReservas } from './useMisReservas';

/** Cancela mediante la RPC y refresca los datos propios afectados por el cambio. */
export function useCancelarReserva() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (reservaId: string) =>
      new SupabaseReservaRepository(obtenerClienteSupabase()).cancelarReserva(reservaId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: claveConsultaMisReservas }),
        queryClient.invalidateQueries({ queryKey: claveConsultaSesionesClases }),
        queryClient.invalidateQueries({ queryKey: claveConsultaProgresoPersonal }),
      ]);
    },
  });
}
