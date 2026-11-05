import { useMutation } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseRegistroAccesoRepository } from '../data/SupabaseRegistroAccesoRepository';
import type { AccesoRegistrado } from '../domain/AccesoRegistrado';

/**
 * Hook que registra el ingreso del pase escaneado.
 *
 * El servidor valida y consume el pase en la misma llamada, así que el reintento
 * automático queda desactivado: repetir un pase ya consumido solo produce un rechazo.
 */
export function useRegistrarAcceso() {
  return useMutation<AccesoRegistrado, Error, string>({
    mutationFn: (token) =>
      new SupabaseRegistroAccesoRepository(obtenerClienteSupabase()).registrar(token),
    retry: false,
  });
}
