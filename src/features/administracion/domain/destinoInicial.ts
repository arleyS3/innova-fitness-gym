/** Roles del personal que abren el panel de gestión en el navegador. */
const ROLES_PANEL = ['admin', 'staff'];

/** Roles que habilitan la operación de recepción en el teléfono. */
const ROLES_RECEPCION = ['admin', 'staff'];

/** Rutas a las que puede entrar una cuenta después de iniciar sesión. */
export type DestinoInicial = '/administracion/hoy' | '/recepcion' | '/mi-clase' | '/(socio)/(tabs)';

/**
 * Decide a dónde entra una cuenta después de iniciar sesión.
 *
 * En web el panel es el armazón del personal: administración y recepción entran a la mesa de
 * trabajo del día, donde cada rol ve solo sus módulos, un coach entra a su clase y el socio a
 * sus pestañas. En el teléfono no hay panel: el personal de recepción entra al escaneo, un coach
 * entra a su clase y los socios siguen en las pestañas.
 *
 * @param plataforma - `Platform.OS` del dispositivo.
 * @param roles - Roles de la cuenta en `roles_personal`.
 * @returns La ruta inicial que corresponde.
 */
export function calcularDestinoInicial(plataforma: string, roles: string[]): DestinoInicial {
  if (plataforma === 'web') {
    if (roles.some((rol) => ROLES_PANEL.includes(rol))) {
      return '/administracion/hoy';
    }

    return roles.includes('coach') ? '/mi-clase' : '/(socio)/(tabs)';
  }

  if (roles.includes('coach')) {
    return '/mi-clase';
  }

  return roles.some((rol) => ROLES_RECEPCION.includes(rol)) ? '/recepcion' : '/(socio)/(tabs)';
}
