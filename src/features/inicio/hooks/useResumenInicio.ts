import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { useHistorialAsistencias } from '@/features/asistencia/hooks/useHistorialAsistencias';
import { useMisReservas } from '@/features/reservas/hooks/useMisReservas';
import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseDetalleSesionRepository } from '../data/SupabaseDetalleSesionRepository';
import type { DetalleSesion } from '../domain/DetalleSesion';
import { resumirInicio, type ResumenInicio } from '../domain/resumenInicio';

export const claveConsultaDetalleSesion = ['inicio', 'detalle-sesion'] as const;

type ResumenInicioConsultado = {
  resumen: ResumenInicio;
  cargando: boolean;
  error: boolean;
  reintentar: () => void;
  detalleSesion: DetalleSesion | null;
};

/**
 * Resumen real del inicio: asistencias del mes, racha, reservas de la semana y
 * próxima clase. Reutiliza los hooks de asistencias y reservas para compartir
 * caché con las pantallas que ya consultan esos datos.
 */
export function useResumenInicio(): ResumenInicioConsultado {
  const historial = useHistorialAsistencias();
  const { reservasQuery } = useMisReservas();

  const resumen = useMemo(
    () =>
      resumirInicio({
        asistencias: historial.data ?? [],
        reservas: reservasQuery.data ?? [],
      }),
    [historial.data, reservasQuery.data],
  );

  const sesionId = resumen.proximaClase?.sesionId ?? null;
  const detalleQuery = useQuery<DetalleSesion | null>({
    queryKey: [...claveConsultaDetalleSesion, sesionId],
    queryFn: () =>
      new SupabaseDetalleSesionRepository(obtenerClienteSupabase()).obtenerDetalleSesion(
        sesionId ?? '',
      ),
    enabled: Boolean(sesionId),
    staleTime: 1000 * 60,
  });

  return {
    resumen,
    cargando: historial.isPending || reservasQuery.isPending,
    error: historial.isError || reservasQuery.isError,
    reintentar: () => {
      void historial.refetch();
      void reservasQuery.refetch();
    },
    detalleSesion: detalleQuery.data ?? null,
  };
}
