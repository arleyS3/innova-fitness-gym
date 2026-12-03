import { useRolesPersonales } from './useRolesPersonales';

/** Clave de la consulta que resuelve el rol de la cuenta autenticada. */
export { claveRolesPersonales as claveRolAdministracion } from './useRolesPersonales';

/**
 * Indica qué puede hacer la cuenta autenticada dentro del panel de gestión.
 *
 * @param habilitado - Permite evitar la consulta en plataformas que no usan el panel.
 * @returns Estado de carga, si la cuenta administra el gimnasio y si es personal del panel.
 */
export function useRolAdministracion(habilitado = true) {
  const { cargando, esAdministrador, esRecepcion } = useRolesPersonales(habilitado);

  return { cargando, esAdministrador, esRecepcion };
}
