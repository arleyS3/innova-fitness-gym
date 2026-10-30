import { useQuery } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseMembresiaRepository } from '../data/SupabaseMembresiaRepository';
import type { Membresia } from '../domain/Membresia';

export const claveConsultaMembresiaActual = ['membresia', 'actual'] as const;

/** Hook para consultar la membresía actual del socio autenticado. */
export function useMembresiaActual() {
  return useQuery<Membresia | null>({
    queryKey: claveConsultaMembresiaActual,
    queryFn: async () => {
      const repositorio = new SupabaseMembresiaRepository(obtenerClienteSupabase());
      return repositorio.obtenerMembresiaActual();
    },
    staleTime: 1000 * 60 * 5,
  });
}
