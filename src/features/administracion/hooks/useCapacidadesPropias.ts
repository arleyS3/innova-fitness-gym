import { useQuery } from '@tanstack/react-query';

import { listarMisCapacidades } from '../data/equipoRepositorio';

/** Clave de la consulta que resuelve las capacidades de la sesión. */
export const claveMisCapacidades = ['administracion', 'mis-capacidades'] as const;

/**
 * Devuelve las capacidades de la cuenta autenticada.
 *
 * La barra lateral se dibuja con esto: un interruptor apagado en la base cambia la navegación
 * sin recargar la sesión, y el servidor sigue siendo quien decide qué se permite.
 *
 * @param habilitado - Permite posponer la consulta hasta tener sesión.
 * @returns Capacidades vigentes y estado de carga.
 */
export function useCapacidadesPropias(habilitado = true) {
  const consulta = useQuery({
    queryKey: claveMisCapacidades,
    enabled: habilitado,
    queryFn: listarMisCapacidades,
  });

  return {
    capacidades: consulta.data ?? [],
    cargando: habilitado && consulta.isPending,
  };
}
