/**
 * Reglas de la pantalla de Equipo: quién es del equipo, cómo se busca, qué roles se ofrecen y
 * qué dice la ficha de coach.
 *
 * Son funciones sin React ni Supabase para que la pantalla y la tabla compartan la misma regla y
 * se pueda probar sin render ni base de datos.
 */

/** Rol que marca la membresía del socio: se gestiona en Membresías, no en Equipo. */
export const ROL_SOCIO = 'socio';

/** Texto de la validación cuando el selector de roles se queda vacío. */
export const ERROR_SIN_ROLES = 'Elegí al menos un rol de equipo';

/** Lo mínimo que la tabla necesita de una persona para decidir si es del equipo. */
export type PersonaConRoles = {
  /** Nombre visible del perfil. */
  nombre: string;
  /** Correo de la cuenta. */
  email: string;
  /** Roles asignados en `roles_personal`, incluida la marca de socio. */
  roles: string[];
};

/** Persona con la ficha de coach que devuelve `listar_personas`. */
export type PersonaConFicha = PersonaConRoles & {
  /** Especialidad de la ficha, o `null`. */
  especialidad: string | null;
  /** Teléfono de la ficha, o `null`. */
  telefono: string | null;
  /** Indica si la ficha está activa; `null` cuando no hay ficha. */
  coachActivo: boolean | null;
};

/** Rol del catálogo, reducido a lo que la tabla y el selector necesitan. */
export type RolAsignable = {
  /** Identificador que se guarda en `roles_personal`. */
  id: string;
  /** Nombre visible. */
  nombre: string;
};

/** Ficha de coach mientras se edita. */
export type FichaEquipo = {
  /** Especialidad declarada. */
  especialidad: string;
  /** Teléfono de contacto. */
  telefono: string;
  /** Indica si sigue dictando clases. */
  activo: boolean;
};

/** Resultado de validar el conjunto de roles que se va a guardar. */
export type ValidacionRoles = {
  /** Indica si se puede guardar. */
  valido: boolean;
  /** Mensaje para mostrar junto al selector, o `null`. */
  error: string | null;
  /** Roles normalizados que se mandan al RPC. */
  roles: string[];
};

/** Resumen de la ficha de coach para la columna de la tabla. */
export type ResumenFicha = {
  /** Especialidad declarada, o `null`. */
  especialidad: string | null;
  /** Indica si la especialidad y el teléfono están completos. */
  completa: boolean;
  /** Qué falta para completarla, o `null`. */
  falta: string | null;
  /** Indica si sigue dictando clases. */
  dictaClases: boolean;
};

/** Recorta un texto y lo devuelve como `null` cuando queda vacío. */
function textoOpcional(valor: string | null): string | null {
  const texto = (valor ?? '').trim();
  return texto.length > 0 ? texto : null;
}

/**
 * Quita la marca de socio de una lista de roles.
 *
 * @param roles - Roles tal como están guardados.
 * @returns Solo los roles de equipo, en el orden recibido.
 */
export function rolesDeEquipo(roles: string[]): string[] {
  return roles.filter((rol) => rol !== ROL_SOCIO);
}

/**
 * Roles que se muestran como insignias: los de equipo y, al final, la marca de socio.
 *
 * Es solo para mostrar. La selección del modal y el payload de `reemplazar_roles_equipo` salen de
 * `rolesDeEquipo`, que nunca incluye `socio`: el socio se gestiona en Membresías.
 *
 * @param roles - Roles tal como están guardados.
 * @returns Los roles de equipo en su orden y `socio` al final cuando también es socio.
 */
export function rolesVisibles(roles: string[]): string[] {
  const delEquipo = rolesDeEquipo(roles);

  return roles.includes(ROL_SOCIO) ? [...delEquipo, ROL_SOCIO] : delEquipo;
}

/**
 * Indica si una persona pertenece al equipo.
 *
 * Quien perdió todos sus roles de equipo desaparece de la lista aunque siga siendo socio: su
 * marcador de socio se gestiona en Membresías.
 *
 * @param persona - Persona con sus roles.
 * @returns `true` cuando le queda al menos un rol de equipo.
 */
export function esDelEquipo(persona: PersonaConRoles): boolean {
  return rolesDeEquipo(persona.roles).length > 0;
}

/**
 * Deja en la lista solo a quienes son parte del equipo.
 *
 * @param personas - Personas tal como las devuelve `listar_personas`, que incluye a los socios.
 * @returns Las personas con al menos un rol de equipo, en el mismo orden.
 */
export function personasDelEquipo<T extends PersonaConRoles>(personas: T[]): T[] {
  return personas.filter(esDelEquipo);
}

/**
 * Normaliza un texto para buscar: sin acentos, sin mayúsculas y sin espacios de los costados.
 *
 * @param texto - Texto escrito en el buscador.
 * @returns El texto comparable.
 */
export function normalizarBusqueda(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

/**
 * Filtra el equipo por nombre o correo.
 *
 * La búsqueda es local porque la lista de personas con roles ya vino entera, y compara sin
 * acentos ni mayúsculas para que «reategui» encuentre a «Reátegui».
 *
 * @param personas - Personas del equipo.
 * @param busqueda - Texto escrito en el buscador; vacío devuelve toda la lista.
 * @returns Las personas que coinciden, en el mismo orden.
 */
export function filtrarPersonas<T extends PersonaConRoles>(personas: T[], busqueda: string): T[] {
  const texto = normalizarBusqueda(busqueda);

  if (texto === '') {
    return personas;
  }

  return personas.filter(
    (persona) =>
      normalizarBusqueda(persona.nombre).includes(texto) ||
      normalizarBusqueda(persona.email).includes(texto),
  );
}

/**
 * Deja en el catálogo solo los roles que se asignan desde Equipo.
 *
 * @param roles - Catálogo completo de `public.roles`.
 * @returns Los roles sin la marca de socio.
 */
export function rolesAsignables<T extends { id: string }>(roles: T[]): T[] {
  return roles.filter((rol) => rol.id !== ROL_SOCIO);
}

/**
 * Traduce el identificador de un rol a su nombre visible.
 *
 * Un rol que desapareció del catálogo se muestra por su identificador en vez de quedar en
 * blanco.
 *
 * @param roles - Catálogo de roles.
 * @param id - Identificador guardado en la persona.
 * @returns El nombre visible o el identificador.
 */
export function nombreDeRol(roles: RolAsignable[], id: string): string {
  return roles.find((rol) => rol.id === id)?.nombre ?? id;
}

/**
 * Resume la ficha de coach para la columna de la tabla.
 *
 * @param persona - Persona del equipo con su ficha.
 * @returns El resumen, o `null` cuando no tiene el rol de coach.
 */
export function resumenFichaCoach(persona: PersonaConFicha): ResumenFicha | null {
  if (!persona.roles.includes('coach')) {
    return null;
  }

  const especialidad = textoOpcional(persona.especialidad);
  const telefono = textoOpcional(persona.telefono);
  const falta =
    especialidad && telefono
      ? null
      : especialidad
        ? 'el teléfono'
        : telefono
          ? 'la especialidad'
          : 'la especialidad y el teléfono';

  return {
    especialidad,
    completa: falta === null,
    falta,
    dictaClases: persona.coachActivo ?? true,
  };
}

/**
 * Valida y normaliza los roles elegidos en el selector.
 *
 * La base vuelve a validar la lista completa; acá se ataja el caso obvio antes de llamar y se
 * manda una lista sin repetidos ni espacios.
 *
 * @param seleccion - Roles marcados en el selector.
 * @returns Si se puede guardar, el mensaje cuando no, y los roles normalizados.
 */
export function validarSeleccionRoles(seleccion: string[]): ValidacionRoles {
  const roles = [
    ...new Set(rolesDeEquipo(seleccion.map((rol) => rol.trim()).filter((rol) => rol.length > 0))),
  ];

  if (roles.length === 0) {
    return { error: ERROR_SIN_ROLES, roles: [], valido: false };
  }

  return { error: null, roles, valido: true };
}

/**
 * Indica si hay que escribir la ficha de coach al guardar los roles.
 *
 * Un coach recién creado todavía no tiene fila en `coaches`: guardar sus roles la estrena con lo
 * que haya en el formulario. Después, la ficha solo se escribe cuando cambió algo.
 *
 * @param ficha - Ficha tal como está en el formulario.
 * @param persona - Persona con la ficha guardada.
 * @param rolesVigentes - Roles que quedaron después de guardar.
 * @returns `true` cuando corresponde escribir la ficha.
 */
export function necesitaGuardarFicha(
  ficha: FichaEquipo,
  persona: PersonaConFicha,
  rolesVigentes: string[],
): boolean {
  if (!rolesVigentes.includes('coach')) {
    return false;
  }

  return persona.coachActivo === null || fichaCambiada(ficha, persona);
}

/**
 * Indica si la ficha editada se diferencia de la guardada.
 *
 * Se compara con los espacios recortados para que pasar por el campo sin escribir nada no mande
 * una escritura de más.
 *
 * @param ficha - Ficha tal como está en el formulario.
 * @param persona - Persona con la ficha guardada.
 * @returns `true` cuando hay algo para guardar.
 */
export function fichaCambiada(ficha: FichaEquipo, persona: PersonaConFicha): boolean {
  return (
    textoOpcional(ficha.especialidad) !== textoOpcional(persona.especialidad) ||
    textoOpcional(ficha.telefono) !== textoOpcional(persona.telefono) ||
    ficha.activo !== (persona.coachActivo ?? true)
  );
}
