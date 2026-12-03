import {
  modulosDelPanelConCapacidades,
  type ModuloPanel,
} from '../../administracion/domain/capacidades.ts';
import { ROL_COACH } from './accesoMiClase.ts';

/** Ancho a partir del cual el coach usa la barra lateral, igual que el panel de gestión. */
export const ANCHO_MARCO_ESCRITORIO = 900;

/** Ruta de la pantalla del coach. */
export const RUTA_MI_CLASE = '/mi-clase';

/**
 * Icono que presta «Mi clase».
 *
 * El catálogo de trazos está tipado contra `ModuloPanel` y «Mi clase» no es un módulo del panel,
 * así que la fila del coach toma el trazo de Agenda —un calendario con reloj, que es la sesión
 * programada— en vez de declarar una clave nueva en un mapa que no le pertenece.
 */
const ICONO_MI_CLASE: ModuloPanel = 'agenda';

/** Enlace que dibuja la barra lateral del marco de «Mi clase». */
export type EnlaceMarcoMiClase = {
  /** Módulo del panel cuyo trazo presta el icono. */
  id: ModuloPanel;
  /** Etiqueta visible de la fila. */
  etiqueta: string;
  /** Ruta de expo-router a la que navega. */
  ruta: string;
};

/**
 * Decide si el marco de «Mi clase» dibuja la barra lateral.
 *
 * Repite el corte del panel de gestión: web ancha usa la barra y las pantallas angostas y el
 * móvil conservan la pantalla del coach con su propia cabecera. En nativo no hay barra lateral.
 *
 * @param plataforma - `Platform.OS` del dispositivo.
 * @param ancho - Ancho disponible en píxeles.
 * @returns Si corresponde montar la barra lateral.
 */
export function usaBarraLateral(plataforma: string, ancho: number): boolean {
  return plataforma === 'web' && ancho >= ANCHO_MARCO_ESCRITORIO;
}

/**
 * Roles que la guarda del panel admite.
 *
 * Replica el predicado vigente —`useRolAdministracion().esRecepcion`, que es el mismo que usa
 * `src/app/administracion/_layout.tsx` para decidir quién entra—: el panel sólo admite `admin` y
 * `staff`. No existe hoy un predicado puro exportado, así que se repite la misma comprobación en
 * vez de cambiar la política de rutas. Una capacidad concedida no sustituye al rol: sin `admin`
 * ni `staff` la cuenta no entra a `/administracion/*` y la barra no debe ofrecerlo.
 */
const ROLES_PANEL = ['admin', 'staff'];

/**
 * Indica si la cuenta entra al panel de gestión.
 *
 * @param roles - Roles de la cuenta en `roles_personal`.
 * @returns Si la guarda del panel la admite.
 */
export function admitePanel(roles: readonly string[]): boolean {
  return roles.some((rol) => ROLES_PANEL.includes(rol));
}

/**
 * Arma la navegación del marco de «Mi clase» con el modelo de roles y capacidades vigente.
 *
 * Los módulos del panel salen de las capacidades, igual que en la barra de administración: la
 * barra no otorga nada, sólo dibuja lo que la cuenta ya puede abrir. Además, sólo aparecen si la
 * cuenta entra al panel: una capacidad concedida no admite a un coach, porque `/administracion/*`
 * exige `admin` o `staff` y lo devolvería al inicio. «Mi clase» se suma al final sólo cuando la
 * cuenta tiene el rol `coach`, el mismo rol que exige la guarda de la ruta. Así un coach ve
 * únicamente su clase —aunque le hayan concedido una capacidad—, y una cuenta que además es del
 * personal del panel conserva sus módulos autorizados y suma su clase.
 *
 * @param capacidades - Capacidades vigentes de la cuenta.
 * @param roles - Roles de la cuenta en `roles_personal`.
 * @returns Los enlaces del panel en su orden y, si corresponde, «Mi clase» al final.
 */
export function enlacesDelMarco(
  capacidades: readonly string[],
  roles: readonly string[],
): EnlaceMarcoMiClase[] {
  const delPanel = admitePanel(roles) ? modulosDelPanelConCapacidades(capacidades) : [];
  const miClase: EnlaceMarcoMiClase[] = roles.includes(ROL_COACH)
    ? [{ id: ICONO_MI_CLASE, etiqueta: 'Mi clase', ruta: RUTA_MI_CLASE }]
    : [];

  return [...delPanel, ...miClase];
}
