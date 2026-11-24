/** Módulo del panel de gestión y roles que pueden abrirlo. */
type ModuloPanel = {
  ruta:
    | '/administracion/clases'
    | '/administracion/agenda'
    | '/administracion/membresias'
    | '/administracion/coaches';
  etiqueta: string;
  roles: readonly string[];
};

/** Módulos del panel, en el orden en que los muestra la barra lateral. */
const MODULOS_PANEL: readonly ModuloPanel[] = [
  { ruta: '/administracion/clases', etiqueta: 'Clases', roles: ['admin', 'staff'] },
  { ruta: '/administracion/agenda', etiqueta: 'Agenda', roles: ['admin', 'staff'] },
  { ruta: '/administracion/membresias', etiqueta: 'Membresías', roles: ['admin', 'staff'] },
  { ruta: '/administracion/coaches', etiqueta: 'Coaches', roles: ['admin'] },
];

/**
 * Elige los módulos del panel que puede abrir una cuenta.
 *
 * Recepción lee el catálogo y opera la agenda y el cobro; el alta de coaches queda para
 * administración. La guarda del servidor vuelve a comprobar el rol en cada escritura, así que
 * esto decide qué se muestra, nunca qué se permite.
 *
 * @param roles - Roles de la cuenta en `roles_personal`.
 * @returns Los módulos visibles, en el orden del panel.
 */
export function modulosDelPanel(roles: readonly string[]): readonly ModuloPanel[] {
  return MODULOS_PANEL.filter((modulo) => modulo.roles.some((rol) => roles.includes(rol)));
}
