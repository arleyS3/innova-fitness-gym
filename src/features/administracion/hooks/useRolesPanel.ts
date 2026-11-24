import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { claveRolesPersonales } from './useRolesPersonales';
import {
  alternarCapacidadRol,
  crearRolPanel,
  eliminarRolPanel,
  listarCapacidadesDelRol,
  listarCapacidadesPanel,
  listarRolesPanel,
  renombrarRolPanel,
  type EntradaRolPanel,
} from '../data/rolesPanelRepositorio';

/** Clave de la consulta que resuelve roles y capacidades del panel. */
export const claveRolesPanel = ['administracion', 'roles-panel'] as const;

/**
 * Devuelve los roles con sus personas y el catálogo de capacidades.
 *
 * @returns Roles, capacidades, estado de carga y error.
 */
export function useRolesPanel() {
  const consulta = useQuery({
    queryKey: claveRolesPanel,
    queryFn: async () => {
      const [roles, capacidades] = await Promise.all([
        listarRolesPanel(),
        listarCapacidadesPanel(),
      ]);

      return { roles, capacidades };
    },
  });

  return {
    roles: consulta.data?.roles ?? [],
    capacidades: consulta.data?.capacidades ?? [],
    cargando: consulta.isPending,
    error: consulta.error,
    recargar: consulta.refetch,
  };
}

/**
 * Devuelve las capacidades encendidas de un rol.
 *
 * @param rol - Rol elegido; con `null` no se consulta.
 * @returns Capacidades del rol, estado de carga y error.
 */
export function useCapacidadesDelRol(rol: string | null) {
  const consulta = useQuery({
    queryKey: [...claveRolesPanel, 'matriz', rol],
    enabled: Boolean(rol),
    queryFn: () => listarCapacidadesDelRol(rol as string),
  });

  return {
    capacidades: consulta.data ?? [],
    cargando: Boolean(rol) && consulta.isPending,
    error: consulta.error,
  };
}

/**
 * Invalida las consultas que dependen de los permisos.
 *
 * Cambiar una capacidad puede cambiar qué módulos ve la propia cuenta, así que también se
 * invalida el rol de la sesión.
 */
function useInvalidarPanel() {
  const cliente = useQueryClient();

  return async () => {
    await Promise.all([
      cliente.invalidateQueries({ queryKey: claveRolesPanel }),
      cliente.invalidateQueries({ queryKey: claveRolesPersonales }),
    ]);
  };
}

/** Alta de rol con copia opcional de capacidades. */
export function useCrearRol() {
  const invalidar = useInvalidarPanel();

  return useMutation({
    mutationFn: (entrada: EntradaRolPanel) => crearRolPanel(entrada),
    onSuccess: invalidar,
  });
}

/** Enciende o apaga una capacidad del rol elegido. */
export function useAlternarCapacidad() {
  const invalidar = useInvalidarPanel();

  return useMutation({
    mutationFn: (cambio: { rol: string; capacidad: string; activo: boolean }) =>
      alternarCapacidadRol(cambio.rol, cambio.capacidad, cambio.activo),
    onSuccess: invalidar,
  });
}

/** Renombra un rol propio. */
export function useRenombrarRol() {
  const invalidar = useInvalidarPanel();

  return useMutation({
    mutationFn: (cambio: { rol: string; nombre: string }) =>
      renombrarRolPanel(cambio.rol, cambio.nombre),
    onSuccess: invalidar,
  });
}

/** Elimina un rol propio sin personas asignadas. */
export function useEliminarRol() {
  const invalidar = useInvalidarPanel();

  return useMutation({
    mutationFn: (rol: string) => eliminarRolPanel(rol),
    onSuccess: invalidar,
  });
}
