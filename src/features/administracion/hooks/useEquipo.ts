import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { claveRolesPersonales } from './useRolesPersonales';
import { claveRolesPanel } from './useRolesPanel';
import {
  asignarRolPersona,
  crearCuentaEquipo,
  guardarFichaCoach,
  listarEquipo,
  quitarRolPersona,
  type EntradaCuentaEquipo,
  type FichaCoachEditable,
} from '../data/equipoRepositorio';

/** Clave de la consulta que resuelve el equipo. */
export const claveEquipo = ['administracion', 'equipo'] as const;

/**
 * Devuelve las personas del equipo con sus roles y fichas.
 *
 * @returns Personas, estado de carga, error y función para recargar.
 */
export function useEquipo() {
  const consulta = useQuery({ queryKey: claveEquipo, queryFn: listarEquipo });

  return {
    personas: consulta.data ?? [],
    cargando: consulta.isPending,
    error: consulta.error,
    recargar: consulta.refetch,
  };
}

/**
 * Invalida las consultas que dependen de los roles de las personas.
 *
 * Asignar o quitar un rol cambia el conteo por rol del panel de permisos y puede cambiar los
 * módulos de la propia cuenta, así que también se invalida el rol de la sesión.
 */
function useInvalidarEquipo() {
  const cliente = useQueryClient();

  return async () => {
    await Promise.all([
      cliente.invalidateQueries({ queryKey: claveEquipo }),
      cliente.invalidateQueries({ queryKey: claveRolesPanel }),
      cliente.invalidateQueries({ queryKey: claveRolesPersonales }),
    ]);
  };
}

/** Asigna un rol a una persona. */
export function useAsignarRol() {
  const invalidar = useInvalidarEquipo();

  return useMutation({
    mutationFn: (cambio: { userId: string; rol: string }) =>
      asignarRolPersona(cambio.userId, cambio.rol),
    onSuccess: invalidar,
  });
}

/** Quita un rol a una persona. */
export function useQuitarRol() {
  const invalidar = useInvalidarEquipo();

  return useMutation({
    mutationFn: (cambio: { userId: string; rol: string }) =>
      quitarRolPersona(cambio.userId, cambio.rol),
    onSuccess: invalidar,
  });
}

/** Guarda la ficha de coach de una persona. */
export function useGuardarFicha() {
  const invalidar = useInvalidarEquipo();

  return useMutation({
    mutationFn: (cambio: { userId: string; ficha: FichaCoachEditable }) =>
      guardarFichaCoach(cambio.userId, cambio.ficha),
    onSuccess: invalidar,
  });
}

/**
 * Crea una cuenta del equipo con sus roles y su ficha.
 *
 * La alta la valida la Edge Function `crear-cuenta`; al terminar se refrescan el equipo, los
 * conteos por rol y las capacidades de la sesión.
 */
export function useCrearCuentaEquipo() {
  const invalidar = useInvalidarEquipo();

  return useMutation({
    mutationFn: (entrada: EntradaCuentaEquipo) => crearCuentaEquipo(entrada),
    onSuccess: invalidar,
  });
}
