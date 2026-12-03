/** Capacidad del panel que la base verifica antes de cada operación. */
export type Capacidad =
  | 'cobrar_membresia'
  | 'abrir_cupos'
  | 'registrar_ingreso'
  | 'programar_sesiones'
  | 'cancelar_sesion'
  | 'cancelar_reserva'
  | 'marcar_asistencia'
  | 'ver_ingresos'
  | 'exportar_reportes'
  | 'ver_catalogo'
  | 'editar_catalogo'
  | 'gestionar_equipo'
  | 'gestionar_permisos';

/** Área de la matriz a la que pertenece una capacidad. */
export type AreaCapacidad = 'mostrador' | 'agenda' | 'reportes' | 'catalogo' | 'equipo';

/** Definición de una capacidad tal como la muestra la matriz de permisos. */
export type DefinicionCapacidad = {
  /** Identificador que usan la base y el dominio. */
  id: Capacidad;
  /** Área de la matriz. */
  area: AreaCapacidad;
  /** Nombre visible. */
  nombre: string;
  /** Qué habilita, en una línea. */
  detalle: string;
  /** Indica si se cambia con una migración y no desde el panel. */
  fija: boolean;
  /** Indica si solo administración puede tenerla. */
  soloAdmin: boolean;
};

/** Capacidades del panel, en el orden en que las agrupa la matriz. */
export const CAPACIDADES: readonly DefinicionCapacidad[] = [
  {
    id: 'cobrar_membresia',
    area: 'mostrador',
    nombre: 'Cobrar una membresía',
    detalle: 'Registra el pago y extiende la cobertura',
    fija: false,
    soloAdmin: false,
  },
  {
    id: 'abrir_cupos',
    area: 'mostrador',
    nombre: 'Abrir cupos extra',
    detalle: 'Suma lugares a una sesión llena',
    fija: false,
    soloAdmin: false,
  },
  {
    id: 'registrar_ingreso',
    area: 'mostrador',
    nombre: 'Registrar ingreso al gimnasio',
    detalle: 'Escanea el pase desde el teléfono o el mostrador',
    fija: false,
    soloAdmin: false,
  },
  {
    id: 'programar_sesiones',
    area: 'agenda',
    nombre: 'Programar sesiones',
    detalle: 'Crea o repite sesiones del catálogo',
    fija: false,
    soloAdmin: false,
  },
  {
    id: 'cancelar_sesion',
    area: 'agenda',
    nombre: 'Cancelar una sesión',
    detalle: 'Avisa a los socios inscritos',
    fija: false,
    soloAdmin: false,
  },
  {
    id: 'cancelar_reserva',
    area: 'agenda',
    nombre: 'Cancelar la reserva de un socio',
    detalle: 'Libera el cupo y avisa a la persona',
    fija: false,
    soloAdmin: false,
  },
  {
    id: 'marcar_asistencia',
    area: 'agenda',
    nombre: 'Marcar asistencia',
    detalle: 'Confirma quién llegó a la sesión',
    fija: false,
    soloAdmin: false,
  },
  {
    id: 'ver_ingresos',
    area: 'reportes',
    nombre: 'Ver ingresos del mes',
    detalle: 'Cobros, ticket promedio y por plan',
    fija: false,
    soloAdmin: false,
  },
  {
    id: 'exportar_reportes',
    area: 'reportes',
    nombre: 'Exportar reportes',
    detalle: 'Descarga el detalle de cobros',
    fija: false,
    soloAdmin: false,
  },
  {
    id: 'ver_catalogo',
    area: 'catalogo',
    nombre: 'Ver clases y planes',
    detalle: 'Consulta el catálogo sin poder editarlo',
    fija: true,
    soloAdmin: false,
  },
  {
    id: 'editar_catalogo',
    area: 'catalogo',
    nombre: 'Editar clases, planes y precios',
    detalle: 'Cambia lo que se cobra y lo que se ofrece',
    fija: true,
    soloAdmin: true,
  },
  {
    id: 'gestionar_equipo',
    area: 'equipo',
    nombre: 'Gestionar equipo',
    detalle: 'Crea cuentas y asigna roles',
    fija: true,
    soloAdmin: true,
  },
  {
    id: 'gestionar_permisos',
    area: 'equipo',
    nombre: 'Gestionar roles y permisos',
    detalle: 'Cambia qué puede cada rol',
    fija: true,
    soloAdmin: true,
  },
];

/**
 * Roles que existen por código y no se crean ni se borran desde el panel.
 *
 * `admin` no se puede quedar sin capacidades y `socio` no usa el panel: vive en la app.
 */
export const ROLES_SISTEMA = ['admin', 'socio'] as const;

/**
 * Capacidades que trae cada rol del personal cuando la base no tiene otra configuración.
 *
 * Es el punto de partida, no la verdad: la base guarda la configuración vigente en
 * `rol_capacidad` y este mapa solo replica el estado inicial de las migraciones.
 */
const CAPACIDADES_POR_ROL: Record<string, readonly Capacidad[]> = {
  admin: CAPACIDADES.map((capacidad) => capacidad.id),
  staff: ['cobrar_membresia', 'registrar_ingreso', 'programar_sesiones', 'ver_catalogo'],
  // El coach no usa el panel: trabaja en `/mi-clase`, que se resuelve por rol y por la sesión
  // que dicta, nunca por una capacidad. La clave se deja vacía en vez de borrarla para que el
  // mapa siga diciendo que el rol existe y que no aporta ningún módulo del panel.
  coach: [],
  socio: [],
};

/** Indica si el rol es de sistema y por lo tanto no se edita desde el panel. */
export function esRolSistema(rol: string): boolean {
  return (ROLES_SISTEMA as readonly string[]).includes(rol);
}

/**
 * Reúne las capacidades de una cuenta a partir de sus roles.
 *
 * Los roles desconocidos aportan lo que declare `capacidadesExtra`, que es lo que permite que
 * un rol nuevo creado en el panel funcione igual que el rol del que copió sus capacidades.
 *
 * @param roles - Roles de la cuenta en `roles_personal`.
 * @param capacidadesExtra - Capacidades guardadas para roles creados desde el panel.
 * @returns Capacidades sin repetir, en el orden de `CAPACIDADES`.
 */
export function capacidadesDeRoles(
  roles: readonly string[],
  capacidadesExtra: Readonly<Record<string, readonly string[]>> = {},
): Capacidad[] {
  const reunidas = new Set<string>();

  for (const rol of roles) {
    for (const capacidad of CAPACIDADES_POR_ROL[rol] ?? capacidadesExtra[rol] ?? []) {
      reunidas.add(capacidad);
    }
  }

  return CAPACIDADES.filter((capacidad) => reunidas.has(capacidad.id)).map(
    (capacidad) => capacidad.id,
  );
}

/** Indica si la cuenta tiene una capacidad concreta. */
export function puede(capacidades: readonly string[], capacidad: Capacidad): boolean {
  return capacidades.includes(capacidad);
}

/** Módulo del panel. */
export type ModuloPanel =
  'hoy' | 'ingreso' | 'membresias' | 'agenda' | 'clases' | 'equipo' | 'permisos' | 'reportes';

/** Definición de un módulo del panel y las capacidades que lo habilitan. */
export type DefinicionModulo = {
  /** Identificador del módulo. */
  id: ModuloPanel;
  /** Etiqueta visible en la barra lateral. */
  etiqueta: string;
  /** Capacidades que abren el módulo; con una alcanza. */
  capacidades: readonly Capacidad[];
};

/** Módulos del panel y las capacidades que habilitan cada uno. */
export const MODULOS: readonly DefinicionModulo[] = [
  {
    id: 'hoy',
    etiqueta: 'Hoy',
    capacidades: [
      'cobrar_membresia',
      'registrar_ingreso',
      'programar_sesiones',
      'cancelar_sesion',
      'marcar_asistencia',
      'editar_catalogo',
    ],
  },
  // El escaneo del mostrador es el mismo módulo de recepción que ya existe en `/recepcion`:
  // el panel lo ofrece con su propia entrada y lo abre solo la capacidad de registrar ingresos.
  { id: 'ingreso', etiqueta: 'Ingreso', capacidades: ['registrar_ingreso'] },
  { id: 'membresias', etiqueta: 'Membresías', capacidades: ['cobrar_membresia'] },
  { id: 'clases', etiqueta: 'Clases', capacidades: ['ver_catalogo', 'editar_catalogo'] },
  {
    id: 'agenda',
    etiqueta: 'Agenda',
    capacidades: ['programar_sesiones', 'cancelar_sesion', 'marcar_asistencia'],
  },
  { id: 'equipo', etiqueta: 'Equipo', capacidades: ['gestionar_equipo'] },
  { id: 'permisos', etiqueta: 'Roles y permisos', capacidades: ['gestionar_permisos'] },
  { id: 'reportes', etiqueta: 'Reportes', capacidades: ['ver_ingresos', 'exportar_reportes'] },
];

/**
 * Elige los módulos que abre una cuenta según sus capacidades.
 *
 * La vista se deriva de las capacidades y nunca se configura aparte: un módulo sin capacidad
 * que lo abra no existe, y una capacidad sin módulo tampoco se muestra.
 *
 * @param capacidades - Capacidades vigentes de la cuenta.
 * @returns Los módulos visibles, en el orden de `MODULOS`.
 */
export function modulosVisibles(capacidades: readonly string[]): ModuloPanel[] {
  return MODULOS.filter((modulo) =>
    modulo.capacidades.some((capacidad) => capacidades.includes(capacidad)),
  ).map((modulo) => modulo.id);
}

/** Devuelve la etiqueta visible de un módulo. */
export function etiquetaDeModulo(modulo: ModuloPanel): string {
  return MODULOS.find((candidato) => candidato.id === modulo)?.etiqueta ?? modulo;
}

/** Rutas del panel que ya existen como pantalla. */
export type RutaModulo =
  | '/administracion/hoy'
  | '/administracion/ingreso'
  | '/administracion/clases'
  | '/administracion/agenda'
  | '/administracion/membresias'
  | '/administracion/permisos'
  | '/administracion/equipo'
  | '/administracion/reportes';

/** Módulo del panel con su ruta y su etiqueta. */
export type ModuloNavegable = {
  /** Identificador del módulo. */
  id: ModuloPanel;
  /** Ruta de expo-router. */
  ruta: RutaModulo;
  /** Etiqueta visible. */
  etiqueta: string;
};

/**
 * Rutas de los módulos que ya tienen pantalla.
 *
 * Cada módulo declarado arriba tiene su archivo en `src/app/administracion`: un módulo sin
 * ruta no se ofrece en la barra lateral, porque un enlace a una pantalla que no existe es peor
 * que no mostrarlo. Por eso el mapa está completo.
 */
const RUTAS_POR_MODULO: Partial<Record<ModuloPanel, RutaModulo>> = {
  hoy: '/administracion/hoy',
  ingreso: '/administracion/ingreso',
  clases: '/administracion/clases',
  agenda: '/administracion/agenda',
  membresias: '/administracion/membresias',
  permisos: '/administracion/permisos',
  equipo: '/administracion/equipo',
  reportes: '/administracion/reportes',
};

/**
 * Traduce módulos visibles a enlaces de la barra lateral.
 *
 * @param capacidades - Capacidades vigentes de la cuenta.
 * @returns Los módulos con ruta, en el orden del panel.
 */
export function modulosDelPanelConCapacidades(capacidades: readonly string[]): ModuloNavegable[] {
  return modulosVisibles(capacidades).flatMap((modulo) => {
    const ruta = RUTAS_POR_MODULO[modulo];

    return ruta ? [{ id: modulo, ruta, etiqueta: etiquetaDeModulo(modulo) }] : [];
  });
}

/**
 * Elige los módulos del panel que puede abrir una cuenta a partir de sus roles.
 *
 * Recepción y administración comparten el catálogo. La guarda del servidor vuelve a comprobar
 * el permiso en cada escritura, así que esto decide qué se muestra, nunca qué se permite.
 *
 * @param roles - Roles de la cuenta en `roles_personal`.
 * @returns Los módulos navegables visibles, en el orden del panel.
 */
export function modulosDelPanel(roles: readonly string[]): ModuloNavegable[] {
  return modulosDelPanelConCapacidades(capacidadesDeRoles(roles));
}

/**
 * Indica a qué módulo pertenece una ruta del panel.
 *
 * Sirve para impedir que alguien entre por URL a un módulo que su rol no habilita: la barra
 * lateral no lo ofrece, pero la ruta existe igual.
 *
 * @param ruta - Ruta actual del panel, por ejemplo `/administracion/equipo`.
 * @returns El módulo dueño de la ruta, o `null` si no es una ruta de módulo.
 */
export function moduloDeRuta(ruta: string): ModuloPanel | null {
  const entradas = Object.entries(RUTAS_POR_MODULO) as [ModuloPanel, RutaModulo][];
  const encontrado = entradas.find(
    ([, rutaModulo]) => ruta === rutaModulo || ruta.startsWith(`${rutaModulo}/`),
  );

  return encontrado ? encontrado[0] : null;
}
