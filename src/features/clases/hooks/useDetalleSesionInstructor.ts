import { useQuery } from '@tanstack/react-query';

import type { DetalleSesion } from '@/features/inicio/domain/DetalleSesion';
import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseDetallesSesionesRepository } from '../data/SupabaseDetallesSesionesRepository';
import { claveConsultaDetallesSesiones } from './useCatalogoClases';

/**
 * Instructor y sala de una sesión.
 *
 * Comparte el prefijo de caché con el catálogo para no pedir dos veces el mismo
 * detalle cuando la persona vuelve de la lista.
 */
export function useDetalleSesionInstructor(sesionId?: string) {
  return useQuery<DetalleSesion | null>({
    queryKey: [...claveConsultaDetallesSesiones, sesionId ? [sesionId] : []],
    queryFn: async () => {
      const detalles = await new SupabaseDetallesSesionesRepository(
        obtenerClienteSupabase(),
      ).obtenerDetalles([sesionId as string]);

      return detalles.get(sesionId as string) ?? null;
    },
    enabled: Boolean(sesionId),
    staleTime: 1000 * 60,
  });
}
