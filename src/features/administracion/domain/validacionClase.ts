import type { EntradaClase, IntensidadClase } from './Clase';

/** Valores tal como llegan del formulario, antes de normalizarse. */
export type CamposClase = {
  codigo: string;
  nombre: string;
  descripcion?: string;
  intensidad?: string | null;
  kcalEstimadas?: string | null;
  activa?: boolean;
  imagenUrl?: string | null;
};

/** Campos que pueden quedar con un error visible. */
export type CampoClase = 'codigo' | 'nombre' | 'descripcion' | 'intensidad' | 'kcalEstimadas';

/** Resultado de validar el formulario: siempre incluye el valor normalizado. */
export type ValidacionClase = {
  valido: boolean;
  errores: Partial<Record<CampoClase, string>>;
  valor: EntradaClase;
};

const INTENSIDADES: readonly IntensidadClase[] = ['baja', 'media', 'alta'];
const CODIGO_VALIDO = /^[A-Z0-9-]+$/;
const LARGO_MINIMO_CODIGO = 3;
const LARGO_MAXIMO_CODIGO = 24;
const LARGO_MINIMO_NOMBRE = 3;
const LARGO_MAXIMO_NOMBRE = 80;
const LARGO_MAXIMO_DESCRIPCION = 240;
const KCAL_MINIMAS = 50;
const KCAL_MAXIMAS = 2000;

/**
 * Valida y normaliza los datos de una clase antes de enviarlos al servidor.
 *
 * Las reglas replican las restricciones de la base para que el error se vea en el campo
 * correspondiente y no como un rechazo genérico del servidor.
 *
 * @param campos - Valores del formulario tal como los escribió la persona.
 * @returns El valor normalizado junto con los errores por campo.
 */
export function validarClase(campos: CamposClase): ValidacionClase {
  const errores: Partial<Record<CampoClase, string>> = {};
  const codigo = (campos.codigo ?? '').trim().toUpperCase();
  const nombre = (campos.nombre ?? '').trim();
  const descripcion = (campos.descripcion ?? '').trim();
  const intensidadCruda = (campos.intensidad ?? '').trim().toLowerCase();
  const kcalCrudas = (campos.kcalEstimadas ?? '').trim();

  if (codigo.length === 0) {
    errores.codigo = 'El código es obligatorio';
  } else if (
    !CODIGO_VALIDO.test(codigo) ||
    codigo.length < LARGO_MINIMO_CODIGO ||
    codigo.length > LARGO_MAXIMO_CODIGO
  ) {
    errores.codigo = 'Usá entre 3 y 24 caracteres: letras, números y guiones';
  }

  if (nombre.length < LARGO_MINIMO_NOMBRE || nombre.length > LARGO_MAXIMO_NOMBRE) {
    errores.nombre = 'El nombre debe tener entre 3 y 80 caracteres';
  }

  if (descripcion.length > LARGO_MAXIMO_DESCRIPCION) {
    errores.descripcion = 'La descripción no puede superar 240 caracteres';
  }

  const intensidad = intensidadCruda.length > 0 ? intensidadCruda : null;
  if (intensidad !== null && !INTENSIDADES.includes(intensidad as IntensidadClase)) {
    errores.intensidad = 'La intensidad debe ser baja, media o alta';
  }

  let kcalEstimadas: number | null = null;
  if (kcalCrudas.length > 0) {
    const numero = Number(kcalCrudas);
    if (!Number.isInteger(numero) || numero < KCAL_MINIMAS || numero > KCAL_MAXIMAS) {
      errores.kcalEstimadas = 'Las calorías deben ser un número entre 50 y 2000';
    } else {
      kcalEstimadas = numero;
    }
  }

  return {
    valido: Object.keys(errores).length === 0,
    errores,
    valor: {
      codigo,
      nombre,
      descripcion,
      intensidad: errores.intensidad ? null : (intensidad as IntensidadClase | null),
      kcalEstimadas,
      activa: campos.activa ?? true,
      imagenUrl: campos.imagenUrl ?? null,
    },
  };
}
