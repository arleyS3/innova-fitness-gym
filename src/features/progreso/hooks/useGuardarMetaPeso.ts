import { useMutation, useQueryClient } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseProgresoRepository } from '../data/SupabaseProgresoRepository';
import { claveConsultaProgresoPersonal } from './useProgresoPersonal';

/**
 * Define o actualiza la meta de peso y refresca el progreso.
 *
 * Invalida el prefijo `['progreso', 'personal']` de la consulta que arma la pantalla: así se
 * vuelven a pedir la gráfica, la tarjeta «Tu peso hoy», el anillo `OBJETIVO` y el badge
 * `EN CAMINO` / `A REVISAR`, que leen `meta_peso_kg` de la misma entrada de caché. El
 * `staleTime` de la consulta no cambia: la invalidación la marca como vencida y la vuelve a
 * ejecutar sin esperar a que venza.
 *
 * @returns La mutación con su estado para el formulario.
 */
export function useGuardarMetaPeso() {
  const cache = useQueryClient();

  return useMutation({
    mutationFn: (pesoKg: number) =>
      new SupabaseProgresoRepository(obtenerClienteSupabase()).guardarMetaPeso(pesoKg),
    onSuccess: () => cache.invalidateQueries({ queryKey: claveConsultaProgresoPersonal }),
  });
}
