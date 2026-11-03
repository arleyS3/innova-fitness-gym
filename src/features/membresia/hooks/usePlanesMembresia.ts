import { useQuery } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseMembresiaRepository } from '../data/SupabaseMembresiaRepository';
import type { PlanMembresia } from '../domain/PlanMembresia';

export const claveConsultaPlanesMembresia = ['membresia', 'planes'] as const;

/** Hook para consultar el catálogo de planes de membresía vigentes. */
export function usePlanesMembresia() {
  return useQuery<PlanMembresia[]>({
    queryKey: claveConsultaPlanesMembresia,
    queryFn: async () => {
      const repositorio = new SupabaseMembresiaRepository(obtenerClienteSupabase());
      return repositorio.obtenerPlanes();
    },
    staleTime: 1000 * 60 * 15,
  });
}
