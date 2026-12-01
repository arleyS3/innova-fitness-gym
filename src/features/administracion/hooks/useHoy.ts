import { useQuery } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { cargarTableroHoy } from '../data/hoyRepositorio';
import { claveFechaLima } from '../domain/hoy';

/** Clave de la consulta que resuelve la mesa de trabajo del día. */
export const claveHoy = ['administracion', 'hoy'] as const;

/**
 * Devuelve la mesa de trabajo del día.
 *
 * La clave incluye el día de Lima para que la pantalla se refresque al cambiar la fecha y no
 * reutilice el tablero de ayer.
 *
 * @param ahora - Reloj de referencia; por defecto, el del dispositivo.
 * @returns Tablero, estado de carga, error y función para reintentar.
 */
export function useHoy(ahora: Date = new Date()) {
  const consulta = useQuery({
    queryKey: [...claveHoy, claveFechaLima(ahora)],
    queryFn: () => cargarTableroHoy(obtenerClienteSupabase(), ahora),
  });

  return {
    tablero: consulta.data ?? null,
    cargando: consulta.isPending,
    error: consulta.error,
    recargar: consulta.refetch,
  };
}
