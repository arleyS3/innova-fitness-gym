/** Tope de lugares que se suman de una vez, el mismo que valida la base. */
export const MAXIMO_CUPOS_EXTRA = 60;

/** Mensaje único de un monto fuera de rango; lo repite la función de la base. */
const MENSAJE_CUPOS_EXTRA = 'Los cupos extra deben ser un número entre 1 y 60';

/** Resultado de validar el monto que se escribe en el formulario de cupos. */
export type ValidacionCupos = {
  /** Indica si el monto se puede enviar al servidor. */
  valido: boolean;
  /** Mensaje para mostrar junto al campo, o `null` si no hay error. */
  error: string | null;
  /** Lugares a sumar; `0` cuando el valor no es válido. */
  cuposExtra: number;
};

/** Cliente mínimo que necesita la operación: la llamada a la función de la base. */
export type ClienteCupos = {
  rpc: (
    nombre: string,
    argumentos: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

/**
 * Valida el monto de lugares que se van a sumar a una sesión.
 *
 * Replica el rango de `abrir_cupos_sesion()` —entre 1 y {@link MAXIMO_CUPOS_EXTRA}— para que el
 * rechazo se vea junto al campo y no como un error del servidor.
 *
 * @param valor - Lo que se escribió en el campo, tal cual.
 * @returns El monto normalizado junto con el error, si lo hay.
 */
export function validarCuposExtra(valor: string): ValidacionCupos {
  const crudo = (valor ?? '').trim();

  if (/^\d+$/.test(crudo)) {
    const cuposExtra = Number(crudo);

    if (cuposExtra >= 1 && cuposExtra <= MAXIMO_CUPOS_EXTRA) {
      return { valido: true, error: null, cuposExtra };
    }
  }

  return { valido: false, error: MENSAJE_CUPOS_EXTRA, cuposExtra: 0 };
}

/**
 * Redacta la confirmación de la suma.
 *
 * @param cuposExtra - Lugares que se sumaron.
 * @param cupoTotal - Cupo de la sesión después de la suma.
 * @returns El aviso que se muestra al terminar.
 */
export function mensajeCuposAbiertos(cuposExtra: number, cupoTotal: number): string {
  const sumados =
    cuposExtra === 1 ? 'Se sumó 1 cupo extra' : `Se sumaron ${cuposExtra} cupos extra`;

  return `${sumados}: la sesión queda con ${cupoTotal} lugares`;
}

/**
 * Suma lugares a una sesión con la función guardada de la base.
 *
 * La cuenta la hace `abrir_cupos_sesion()`: exige la capacidad `abrir_cupos`, valida el monto y
 * devuelve el cupo resultante sin tocar las reservas.
 *
 * @param cliente - Cliente con la llamada `rpc`.
 * @param sesionId - Sesión a la que se le suman lugares.
 * @param cuposExtra - Lugares nuevos, ya validados con {@link validarCuposExtra}.
 * @returns El cupo total de la sesión después de la suma.
 * @throws {Error} Con el mensaje del servidor si falta la capacidad o el monto no sirve.
 */
export async function abrirCuposSesion(
  cliente: ClienteCupos,
  sesionId: string,
  cuposExtra: number,
): Promise<number> {
  const { data, error } = await cliente.rpc('abrir_cupos_sesion', {
    p_sesion_id: sesionId,
    p_cupos_extra: cuposExtra,
  });

  if (error) {
    throw new Error(error.message);
  }

  if (typeof data !== 'number') {
    throw new Error('El servidor no devolvió el cupo actualizado');
  }

  return data;
}
