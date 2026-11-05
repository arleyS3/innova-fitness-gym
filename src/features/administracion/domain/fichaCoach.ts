/** Datos editables de la ficha de un coach. */
export type FichaCoach = {
  /** Especialidad declarada, o `null`. */
  especialidad: string | null;
  /** Teléfono de contacto, o `null`. */
  telefono: string | null;
  /** Indica si sigue dictando clases. */
  activo: boolean;
};

/** Valores tal como llegan del formulario de ficha. */
export type CamposFichaCoach = {
  especialidad?: string;
  telefono?: string;
  activo?: boolean;
};

/** Resultado de validar la ficha de un coach. */
export type ValidacionFichaCoach = {
  valido: boolean;
  errores: { especialidad?: string; telefono?: string };
  valor: FichaCoach;
};

const LARGO_MAXIMO_ESPECIALIDAD = 60;
const LARGO_MAXIMO_TELEFONO = 20;

/** Convierte un texto opcional en `null` cuando queda vacío. */
function opcional(valor: string | undefined): string | null {
  const texto = (valor ?? '').trim();
  return texto.length > 0 ? texto : null;
}

/**
 * Valida los datos editables de un coach.
 *
 * El nombre y el correo no se editan acá: el nombre vive en el perfil de la persona y el correo
 * en su cuenta de acceso, que se administran desde Supabase.
 *
 * @param campos - Valores del formulario.
 * @returns La ficha normalizada junto con los errores por campo.
 */
export function validarFichaCoach(campos: CamposFichaCoach): ValidacionFichaCoach {
  const errores: ValidacionFichaCoach['errores'] = {};
  const especialidad = opcional(campos.especialidad);
  const telefono = opcional(campos.telefono);

  if (especialidad !== null && especialidad.length > LARGO_MAXIMO_ESPECIALIDAD) {
    errores.especialidad = 'La especialidad puede tener hasta 60 caracteres';
  }

  if (telefono !== null && telefono.length > LARGO_MAXIMO_TELEFONO) {
    errores.telefono = 'El teléfono puede tener hasta 20 caracteres';
  }

  return {
    valido: Object.keys(errores).length === 0,
    errores,
    valor: { especialidad, telefono, activo: campos.activo ?? true },
  };
}
