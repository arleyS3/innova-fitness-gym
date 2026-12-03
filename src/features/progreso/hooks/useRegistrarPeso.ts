import { useMutation, useQueryClient } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseProgresoRepository } from '../data/SupabaseProgresoRepository';

/**
 * Registra una medición de peso y refresca el progreso.
 *
 * @returns La mutación con su estado para el formulario.
 */
export function useRegistrarPeso() {
  const cache = useQueryClient();

  return useMutation({
    mutationFn: (pesoKg: number) =>
      new SupabaseProgresoRepository(obtenerClienteSupabase()).registrarPeso(pesoKg),
    onSuccess: () => cache.invalidateQueries(),
  });
}
