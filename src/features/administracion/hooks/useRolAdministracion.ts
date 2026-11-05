import { useRolesPersonales } from './useRolesPersonales';

/** Clave de la consulta que resuelve el rol de la cuenta autenticada. */
export { claveRolesPersonales as claveRolAdministracion } from './useRolesPersonales';

/**
 * Indica si la cuenta autenticada administra el gimnasio.
 *
 * @param habilitado - Permite evitar la consulta en plataformas que no usan el panel.
 * @returns Estado de carga y si la cuenta administra el gimnasio.
 */
export function useRolAdministracion(habilitado = true) {
  const { cargando, esAdministrador } = useRolesPersonales(habilitado);

  return { cargando, esAdministrador };
}
