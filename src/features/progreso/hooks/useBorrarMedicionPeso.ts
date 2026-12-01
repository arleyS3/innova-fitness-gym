import { useMutation, useQueryClient } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseProgresoRepository } from '../data/SupabaseProgresoRepository';
import { claveConsultaProgresoPersonal } from './useProgresoPersonal';

/**
 * Borra un pesaje del titular y refresca el progreso.
 *
 * Invalida el prefijo `['progreso', 'personal']` de la consulta que arma la pantalla: al borrar el
 * último pesaje la gráfica vuelve a su estado vacío y el IMC, el anillo `OBJETIVO` y la línea de
 * meta siguen el mismo refresco, sin recargar a mano y sin esperar el `staleTime` de la consulta.
 *
 * @returns La mutación con su estado para el historial.
 */
export function useBorrarMedicionPeso() {
  const cache = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      new SupabaseProgresoRepository(obtenerClienteSupabase()).borrarMedicionPeso(id),
    onSuccess: () => cache.invalidateQueries({ queryKey: claveConsultaProgresoPersonal }),
  });
}
