import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { useMisReservas } from '@/features/reservas/hooks/useMisReservas';
import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseDetallesSesionesRepository } from '../data/SupabaseDetallesSesionesRepository';
import type { DetalleSesion } from '@/features/inicio/domain/DetalleSesion';
import type { SesionClase } from '../domain/Clase';
import { presentarSesionCatalogo, type PresentacionSesion } from '../domain/presentacionCatalogo';
import { useSesionesClases } from './useSesionesClases';

export const claveConsultaDetallesSesiones = ['clases', 'detalles-sesiones'] as const;

/** Tarjeta del catálogo: la sesión y lo que muestra su tarjeta. */
export type TarjetaCatalogo = {
  sesion: SesionClase;
  presentacion: PresentacionSesion;
};

type CatalogoClases = {
  tarjetas: TarjetaCatalogo[];
  cargando: boolean;
  error: boolean;
  reintentar: () => void;
};

/**
 * Catálogo de clases con instructor, sala y estado de reserva.
 *
 * Junta las sesiones futuras, el detalle por lote (una sola llamada para toda la
 * lista) y las reservas propias, que llegan de la caché compartida de reservas.
 */
export function useCatalogoClases(): CatalogoClases {
  const sesionesQuery = useSesionesClases();
  const { reservasQuery } = useMisReservas();
  const sesiones = useMemo(() => sesionesQuery.data ?? [], [sesionesQuery.data]);
  const sesionIds = useMemo(() => sesiones.map((sesion) => sesion.id), [sesiones]);

  const detallesQuery = useQuery<Map<string, DetalleSesion>>({
    queryKey: [...claveConsultaDetallesSesiones, sesionIds],
    queryFn: () =>
      new SupabaseDetallesSesionesRepository(obtenerClienteSupabase()).obtenerDetalles(sesionIds),
    enabled: sesionIds.length > 0,
    staleTime: 1000 * 60,
  });

  const tarjetas = useMemo(() => {
    const reservadas = new Set(
      (reservasQuery.data ?? [])
        .filter((reserva) => reserva.estado === 'reservada')
        .map((reserva) => reserva.sesionId),
    );

    return sesiones.map((sesion) => ({
      sesion,
      presentacion: presentarSesionCatalogo({
        sesion,
        detalle: detallesQuery.data?.get(sesion.id) ?? null,
        reservada: reservadas.has(sesion.id),
      }),
    }));
  }, [sesiones, detallesQuery.data, reservasQuery.data]);

  return {
    tarjetas,
    cargando: sesionesQuery.isPending || reservasQuery.isPending,
    error: sesionesQuery.isError || reservasQuery.isError,
    reintentar: () => {
      void sesionesQuery.refetch();
      void reservasQuery.refetch();
      void detallesQuery.refetch();
    },
  };
}
