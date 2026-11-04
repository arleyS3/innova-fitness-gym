import { useQuery } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseClasesRepository } from '../data/SupabaseClasesRepository';
import type { SesionClase } from '../domain/Clase';

export const claveConsultaSesionesClases = ['clases', 'sesiones-futuras'] as const;

/** Consulta las próximas sesiones de clases activas visibles para el usuario autenticado. */
export function useSesionesClases() {
  return useQuery<SesionClase[]>({
    queryKey: claveConsultaSesionesClases,
    queryFn: () =>
      new SupabaseClasesRepository(obtenerClienteSupabase()).obtenerSesionesFuturas(new Date()),
    staleTime: 1000 * 60,
  });
}
