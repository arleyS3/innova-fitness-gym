import { useQuery } from '@tanstack/react-query';

import { listarInstructores } from '../data/equipoRepositorio';

/** Clave de la consulta que resuelve los instructores asignables. */
export const claveInstructores = ['administracion', 'instructores'] as const;

/**
 * Devuelve los instructores que se pueden asignar a una sesión.
 *
 * @returns Instructores, estado de carga y error.
 */
export function useInstructores() {
  const consulta = useQuery({ queryKey: claveInstructores, queryFn: listarInstructores });

  return {
    data: consulta.data ?? [],
    isPending: consulta.isPending,
    error: consulta.error,
  };
}
