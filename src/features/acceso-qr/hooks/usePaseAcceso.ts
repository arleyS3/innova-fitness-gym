import { useQuery } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabasePaseAccesoRepository } from '../data/SupabasePaseAccesoRepository';
import type { PaseAcceso } from '../domain/PaseAcceso';

export const claveConsultaPaseAcceso = ['acceso-qr', 'pase'] as const;

/** Adelanto con el que se pide un pase nuevo antes de que el servidor lo venza. */
const MARGEN_RENOVACION_MS = 30_000;

/** Espera mínima entre intentos para no golpear el servidor si el reloj va adelantado. */
const ESPERA_MINIMA_MS = 5_000;

/**
 * Hook que emite el pase de acceso y lo renueva solo mientras la pantalla lo muestra.
 *
 * El pase es de un solo uso, por eso cada montaje pide uno nuevo y el reintento
 * automático queda desactivado: un rechazo del servidor se muestra al socio.
 */
export function usePaseAcceso() {
  return useQuery<PaseAcceso>({
    queryKey: claveConsultaPaseAcceso,
    queryFn: async () => {
      const repositorio = new SupabasePaseAccesoRepository(obtenerClienteSupabase());
      return repositorio.emitir();
    },
    staleTime: 0,
    refetchOnMount: 'always',
    retry: false,
    refetchInterval: (consulta) => {
      const pase = consulta.state.data;
      if (!pase) return false;
      const restante = new Date(pase.expiraEn).getTime() - Date.now() - MARGEN_RENOVACION_MS;
      return Math.max(ESPERA_MINIMA_MS, restante);
    },
  });
}
