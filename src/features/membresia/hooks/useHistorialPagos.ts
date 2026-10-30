import { useQuery } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseMembresiaRepository } from '../data/SupabaseMembresiaRepository';
import type { Pago } from '../domain/Pago';

export const claveConsultaHistorialPagos = ['membresia', 'pagos'] as const;

/** Hook para consultar el historial de pagos y recibos del usuario. */
export function useHistorialPagos() {
  return useQuery<Pago[]>({
    queryKey: claveConsultaHistorialPagos,
    queryFn: async () => {
      const repositorio = new SupabaseMembresiaRepository(obtenerClienteSupabase());
      return repositorio.obtenerHistorialPagos();
    },
    staleTime: 1000 * 60 * 5,
  });
}
