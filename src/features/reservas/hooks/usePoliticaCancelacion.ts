import { useQuery } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseReservaRepository } from '../data/SupabaseReservaRepository';

export const claveConsultaPoliticaCancelacion = ['reservas', 'politica-cancelacion'] as const;

/**
 * Horas de antelación con las que la cancelación no tiene cargo.
 *
 * La política vive en `configuracion_gimnasio` y la define el gimnasio; la app la
 * lee pero no la impone. Si no está disponible, la pantalla lo dice sin inventar
 * un plazo.
 */
export function usePoliticaCancelacion() {
  return useQuery<number | null>({
    queryKey: claveConsultaPoliticaCancelacion,
    queryFn: () =>
      new SupabaseReservaRepository(obtenerClienteSupabase()).obtenerHorasCancelacionTemprana(),
    staleTime: 1000 * 60 * 10,
  });
}
