import { useQuery } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseProgresoRepository } from '../data/SupabaseProgresoRepository';
import type { ProgresoPersonal } from '../domain/ProgresoRepository';
import { inicioSemanaLima, inicioVentanaSemestral } from '../domain/progresoPersonal';

export const claveConsultaProgresoPersonal = ['progreso', 'personal'] as const;

/** Hook para consultar el progreso del socio en la semana y el semestre del gimnasio. */
export function useProgresoPersonal() {
  return useQuery<ProgresoPersonal>({
    queryKey: claveConsultaProgresoPersonal,
    queryFn: async () => {
      const repositorio = new SupabaseProgresoRepository(obtenerClienteSupabase());

      return repositorio.obtenerProgresoPersonal({
        inicioSemana: inicioSemanaLima(),
        inicioVentana: inicioVentanaSemestral(),
      });
    },
    staleTime: 1000 * 60 * 5,
  });
}
