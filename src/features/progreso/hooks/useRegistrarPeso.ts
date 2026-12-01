import { useMutation, useQueryClient } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseProgresoRepository } from '../data/SupabaseProgresoRepository';
import { claveConsultaProgresoPersonal } from './useProgresoPersonal';

/**
 * Registra una medición de peso y refresca el progreso.
 *
 * Invalida el prefijo `['progreso', 'personal']` de la consulta que arma la pantalla: así se vuelven
 * a pedir las métricas, la gráfica y la tarjeta «Tu peso hoy» de Progreso, y también la tarjeta
 * «Peso actual» de Inicio, que comparte esa misma entrada de caché. El `staleTime` de la consulta
 * no cambia: la invalidación la marca como vencida y la vuelve a ejecutar.
 *
 * @returns La mutación con su estado para el formulario.
 */
export function useRegistrarPeso() {
  const cache = useQueryClient();

  return useMutation({
    mutationFn: (pesoKg: number) =>
      new SupabaseProgresoRepository(obtenerClienteSupabase()).registrarPeso(pesoKg),
    onSuccess: () => cache.invalidateQueries({ queryKey: claveConsultaProgresoPersonal }),
  });
}
