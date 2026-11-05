/** Roles que habilitan la operación de recepción en el teléfono. */
const ROLES_RECEPCION = ['admin', 'staff'];

/** Rutas a las que puede entrar una cuenta después de iniciar sesión. */
export type DestinoInicial = '/administracion/clases' | '/recepcion' | '/(tabs)';

/**
 * Decide a dónde entra una cuenta después de iniciar sesión.
 *
 * En web, la administración va al panel y el resto a la app del socio. En el teléfono, el
 * personal de recepción entra a la pantalla de escaneo; los socios y los coaches siguen en las
 * pestañas, porque la asistencia del coach todavía no tiene pantalla propia.
 *
 * @param plataforma - `Platform.OS` del dispositivo.
 * @param roles - Roles de la cuenta en `roles_personal`.
 * @returns La ruta inicial que corresponde.
 */
export function calcularDestinoInicial(plataforma: string, roles: string[]): DestinoInicial {
  if (plataforma === 'web') {
    return roles.includes('admin') ? '/administracion/clases' : '/(tabs)';
  }

  return roles.some((rol) => ROLES_RECEPCION.includes(rol)) ? '/recepcion' : '/(tabs)';
}
