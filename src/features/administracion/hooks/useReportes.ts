import { useQuery } from '@tanstack/react-query';

import { ingresosPorPlan, resumenIngresos } from '../data/reportesRepositorio';

/** Clave de la consulta de reportes. */
export const claveReportes = ['administracion', 'reportes'] as const;

/**
 * Devuelve el resumen de ingresos y el desglose por plan.
 *
 * @param mes - Mes a consultar en ISO corto; sin valor usa el mes en curso.
 * @returns Resumen, desglose, estado de carga y error.
 */
export function useReportes(mes?: string) {
  const consulta = useQuery({
    queryKey: [...claveReportes, mes ?? 'mes'],
    queryFn: async () => {
      const [resumen, porPlan] = await Promise.all([resumenIngresos(mes), ingresosPorPlan(mes)]);

      return { resumen, porPlan };
    },
  });

  return {
    resumen: consulta.data?.resumen ?? null,
    porPlan: consulta.data?.porPlan ?? [],
    cargando: consulta.isPending,
    error: consulta.error,
    recargar: consulta.refetch,
  };
}
