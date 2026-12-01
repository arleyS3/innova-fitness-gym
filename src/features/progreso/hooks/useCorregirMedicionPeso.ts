import { useMutation, useQueryClient } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseProgresoRepository } from '../data/SupabaseProgresoRepository';
import { claveConsultaProgresoPersonal } from './useProgresoPersonal';

/** Corrección de una medición: la fila que se corrige y el peso nuevo. */
export type CorreccionPeso = {
  /** Identidad de la fila en `mediciones_peso`. */
  id: string;
  /** Peso corregido en kilogramos, ya validado por el dominio. */
  pesoKg: number;
};

/**
 * Corrige el peso de un pesaje ya guardado y refresca el progreso.
 *
 * Invalida el prefijo `['progreso', 'personal']` de la consulta que arma la pantalla: la
 * corrección se refleja en la gráfica, la tarjeta «Tu peso hoy», el IMC, el anillo `OBJETIVO` y la
 * línea de meta sin recargar a mano, porque todos leen la misma entrada de caché.
 *
 * @returns La mutación con su estado para el historial.
 */
export function useCorregirMedicionPeso() {
  const cache = useQueryClient();

  return useMutation({
    mutationFn: (correccion: CorreccionPeso) =>
      new SupabaseProgresoRepository(obtenerClienteSupabase()).corregirMedicionPeso(
        correccion.id,
        correccion.pesoKg,
      ),
    onSuccess: () => cache.invalidateQueries({ queryKey: claveConsultaProgresoPersonal }),
  });
}
