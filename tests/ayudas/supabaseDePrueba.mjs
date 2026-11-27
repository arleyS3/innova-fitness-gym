/**
 * Cliente de Supabase falso para las pruebas de consultas con caché.
 *
 * Guarda qué cuenta tiene la sesión, qué roles tiene cada cuenta y cuántas veces se consultó
 * `roles_personal`. Eso último es lo que hay que observar cuando la cuenta cambia en el mismo
 * dispositivo: si el número no sube, la consulta respondió con datos de la cuenta anterior.
 */

const estado = {
  cuentaActual: null,
  consultasDeRoles: 0,
  rolesPorCuenta: new Map(),
};

/**
 * Cambia la cuenta que responde `auth.getSession()`.
 *
 * @param {string | null} identificador - Cuenta con sesión, o `null` si no hay sesión.
 */
export function simularCuenta(identificador) {
  estado.cuentaActual = identificador;
}

/**
 * Define los roles que devuelve `roles_personal` para una cuenta.
 *
 * @param {string} identificador - Cuenta cuyos roles se simulan.
 * @param {string[]} roles - Roles asignados a esa cuenta.
 */
export function definirRoles(identificador, roles) {
  estado.rolesPorCuenta.set(identificador, roles);
}

/**
 * Cuenta cuántas veces se consultó la tabla de roles desde que arrancó el proceso.
 *
 * @returns El total acumulado de consultas a `roles_personal`.
 */
export function contarConsultasDeRoles() {
  return estado.consultasDeRoles;
}

/**
 * Devuelve un cliente con la forma que usan los hooks, sin red.
 *
 * @returns El cliente falso con `auth.getSession()` y `from('roles_personal')`.
 */
export function obtenerClienteSupabase() {
  return {
    auth: {
      getSession: async () => ({
        data: {
          session: estado.cuentaActual ? { user: { id: estado.cuentaActual } } : null,
        },
      }),
    },
    from: () => ({
      select: () => ({
        eq: async (_columna, identificador) => {
          estado.consultasDeRoles += 1;

          return {
            data: (estado.rolesPorCuenta.get(identificador) ?? []).map((rol) => ({ rol })),
            error: null,
          };
        },
      }),
    }),
  };
}
