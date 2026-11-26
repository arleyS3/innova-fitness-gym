/** Datos del formulario de alta de rol. */
export type CamposRol = {
  /** Nombre visible que escribe la persona. */
  nombre?: string;
  /** Rol del que se copian las capacidades; `ninguno` o vacío para empezar sin permisos. */
  copiarDe?: string;
};

/** Rol listo para guardar. */
export type RolValidado = {
  /** Identificador que usa la base. */
  id: string;
  /** Nombre visible. */
  nombre: string;
  /** Rol del que copiar capacidades, o `null` si arranca sin ninguna. */
  copiarDe: string | null;
};

/** Resultado de validar el alta de un rol. */
export type ValidacionRol = {
  /** Indica si se puede guardar. */
  valido: boolean;
  /** Error por campo, listo para mostrar. */
  errores: { nombre?: string };
  /** Valores normalizados. */
  valor: RolValidado;
};

/** Largo máximo del nombre visible de un rol. */
const LARGO_MAXIMO_NOMBRE = 40;

/** Largo mínimo del nombre visible de un rol. */
const LARGO_MINIMO_NOMBRE = 3;

/**
 * Arma el identificador de un rol a partir de su nombre.
 *
 * La base exige `^[a-z][a-z0-9_]{2,31}$`, así que se quitan acentos, se pasa a minúsculas y
 * todo lo que no sea letra o número se vuelve guion bajo. Si el resultado no cumple el formato,
 * devuelve una cadena vacía para que la validación lo rechace.
 *
 * @param nombre - Nombre visible del rol.
 * @returns Identificador válido, o cadena vacía.
 */
export function identificadorDesdeNombre(nombre: string): string {
  const limpio = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);

  return /^[a-z][a-z0-9_]{2,31}$/.test(limpio) ? limpio : '';
}

/**
 * Valida el alta de un rol.
 *
 * El nombre es lo único que se escribe: el identificador se deriva y las capacidades se copian
 * de otro rol o se dejan vacías para encenderlas después.
 *
 * @param campos - Valores del formulario.
 * @returns Si es válido, los errores por campo y los valores normalizados.
 */
export function validarRol(campos: CamposRol): ValidacionRol {
  const nombre = (campos.nombre ?? '').trim();
  const copiarDe = (campos.copiarDe ?? '').trim();
  const id = identificadorDesdeNombre(nombre);
  const errores: { nombre?: string } = {};

  if (nombre.length === 0) {
    errores.nombre = 'El nombre es obligatorio';
  } else if (nombre.length < LARGO_MINIMO_NOMBRE) {
    errores.nombre = `El nombre necesita al menos ${LARGO_MINIMO_NOMBRE} caracteres`;
  } else if (nombre.length > LARGO_MAXIMO_NOMBRE) {
    errores.nombre = `El nombre no puede pasar de ${LARGO_MAXIMO_NOMBRE} caracteres`;
  } else if (id.length === 0) {
    errores.nombre = 'El nombre necesita al menos una letra para armar el identificador';
  }

  return {
    valido: Object.keys(errores).length === 0,
    errores,
    valor: {
      id,
      nombre,
      copiarDe: copiarDe.length === 0 || copiarDe === 'ninguno' ? null : copiarDe,
    },
  };
}

/** Indica si un rol se puede eliminar y, si no, por qué. */
export type DecisionEliminarRol = {
  /** Indica si la eliminación está permitida. */
  permitido: boolean;
  /** Motivo visible cuando no se permite. */
  motivo: string | null;
};

/**
 * Decide si un rol se puede eliminar.
 *
 * Replica en el cliente las guardas que la base ya aplica, para no ofrecer un botón que va a
 * fallar: el rol de sistema no se toca y un rol con personas asignadas se reasigna primero.
 *
 * @param rol - Rol a evaluar.
 * @param rol.sistema - Indica si el rol existe por código.
 * @param rol.personas - Cantidad de personas que lo tienen asignado.
 * @returns Si se permite eliminar y el motivo cuando no.
 */
export function puedeEliminarRol(rol: { sistema: boolean; personas: number }): DecisionEliminarRol {
  if (rol.sistema) {
    return { permitido: false, motivo: 'Es un rol de sistema: no se elimina ni se renombra' };
  }

  if (rol.personas > 0) {
    return {
      permitido: false,
      motivo: `Todavía tiene ${rol.personas} ${rol.personas === 1 ? 'persona asignada' : 'personas asignadas'}`,
    };
  }

  return { permitido: true, motivo: null };
}
