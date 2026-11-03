import { useMutation, useQueryClient } from '@tanstack/react-query';

import { claveConsultaSesionesClases } from '@/features/clases/hooks/useSesionesClases';
import { claveConsultaProgresoPersonal } from '@/features/progreso/hooks/useProgresoPersonal';
import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseReservaRepository } from '../data/SupabaseReservaRepository';
import { claveConsultaMisReservas } from './useMisReservas';

/** Ejecuta la RPC de reserva e invalida las vistas afectadas solo tras éxito. */
export function useReservarSesion() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sesionId: string) =>
      new SupabaseReservaRepository(obtenerClienteSupabase()).reservarSesion(sesionId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: claveConsultaMisReservas }),
        queryClient.invalidateQueries({ queryKey: claveConsultaSesionesClases }),
        queryClient.invalidateQueries({ queryKey: claveConsultaProgresoPersonal }),
      ]);
    },
  });
}
