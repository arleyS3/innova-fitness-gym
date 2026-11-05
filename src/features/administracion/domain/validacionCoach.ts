import type { EntradaCoach } from './Coach';

/** Valores tal como llegan del formulario, antes de normalizarse. */
export type CamposCoach = {
  nombre: string;
  email: string;
  password: string;
  especialidad?: string;
  telefono?: string;
};

/** Campos del alta de coach que pueden quedar con un error visible. */
export type CampoCoach = 'nombre' | 'email' | 'password' | 'especialidad' | 'telefono';

/** Resultado de validar el formulario: siempre incluye el valor normalizado. */
export type ValidacionCoach = {
  valido: boolean;
  errores: Partial<Record<CampoCoach, string>>;
  valor: EntradaCoach;
};

const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LARGO_MINIMO_NOMBRE = 3;
const LARGO_MAXIMO_NOMBRE = 80;
const LARGO_MINIMO_CLAVE = 8;
const LARGO_MAXIMO_ESPECIALIDAD = 60;
const LARGO_MAXIMO_TELEFONO = 20;

/** Convierte un texto opcional en `null` cuando queda vacío. */
function opcional(valor: string | undefined): string | null {
  const texto = (valor ?? '').trim();
  return texto.length > 0 ? texto : null;
}

/**
 * Valida y normaliza el alta de un coach antes de llamar a la función del servidor.
 *
 * Las reglas replican las de `crear-coach` para que el error se vea en el campo y no como un
 * rechazo genérico, pero los datos personales y la contraseña se vuelven a validar allí.
 *
 * @param campos - Valores del formulario tal como los escribió la persona.
 * @returns El valor normalizado junto con los errores por campo.
 */
export function validarCoach(campos: CamposCoach): ValidacionCoach {
  const errores: Partial<Record<CampoCoach, string>> = {};
  const nombre = (campos.nombre ?? '').trim();
  const email = (campos.email ?? '').trim().toLowerCase();
  const password = campos.password ?? '';
  const especialidad = opcional(campos.especialidad);
  const telefono = opcional(campos.telefono);

  if (nombre.length < LARGO_MINIMO_NOMBRE || nombre.length > LARGO_MAXIMO_NOMBRE) {
    errores.nombre = 'El nombre debe tener entre 3 y 80 caracteres';
  }

  if (!CORREO_VALIDO.test(email)) {
    errores.email = 'Escribí un correo válido';
  }

  if (password.length < LARGO_MINIMO_CLAVE) {
    errores.password = 'La contraseña debe tener al menos 8 caracteres';
  }

  if (especialidad !== null && especialidad.length > LARGO_MAXIMO_ESPECIALIDAD) {
    errores.especialidad = 'La especialidad puede tener hasta 60 caracteres';
  }

  if (telefono !== null && telefono.length > LARGO_MAXIMO_TELEFONO) {
    errores.telefono = 'El teléfono puede tener hasta 20 caracteres';
  }

  return {
    valido: Object.keys(errores).length === 0,
    errores,
    valor: {
      nombre,
      email,
      password,
      especialidad: errores.especialidad ? null : especialidad,
      telefono: errores.telefono ? null : telefono,
    },
  };
}
