import type { EntradaClase, IntensidadClase } from './Clase';
import { codigoDesdeNombre } from './codigos.ts';

/** Valores tal como llegan del formulario, antes de normalizarse. */
export type CamposClase = {
  /** Código existente al editar. Vacío al crear: se deriva del nombre. */
  codigo?: string;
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
const LARGO_MINIMO_NOMBRE = 3;
const LARGO_MAXIMO_NOMBRE = 80;
const LARGO_MAXIMO_DESCRIPCION = 240;
const KCAL_MINIMAS = 50;
const KCAL_MAXIMAS = 2000;

/** Calorías que se proponen para cada intensidad cuando nadie las escribe. */
const KCAL_POR_INTENSIDAD: Record<IntensidadClase, number> = {
  baja: 250,
  media: 350,
  alta: 450,
};

/**
 * Calorías sugeridas para una intensidad.
 *
 * Es el valor por defecto del formulario: nadie necesita saber cuántas calorías quemar para
 * cargar una clase, y el campo queda editable cuando el gimnasio tiene su propia medición.
 *
 * @param intensidad - Intensidad escrita en el formulario.
 * @returns Las calorías sugeridas, o `null` si la intensidad no es válida.
 */
export function kcalPorIntensidad(intensidad: string | null | undefined): number | null {
  const normalizada = (intensidad ?? '').trim().toLowerCase() as IntensidadClase;

  return KCAL_POR_INTENSIDAD[normalizada] ?? null;
}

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
  const nombre = (campos.nombre ?? '').trim();
  const codigo =
    (campos.codigo ?? '').trim().toUpperCase() ||
    (nombre.length > 0 ? codigoDesdeNombre(nombre) : '');
  const descripcion = (campos.descripcion ?? '').trim();
  const intensidadCruda = (campos.intensidad ?? '').trim().toLowerCase();
  const kcalCrudas = (campos.kcalEstimadas ?? '').trim();

  // El código no se pide: se deriva del nombre. El error se muestra en el nombre porque es el
  // campo que la persona puede corregir.
  if (nombre.length > 0 && (!CODIGO_VALIDO.test(codigo) || codigo.length < LARGO_MINIMO_CODIGO)) {
    errores.nombre = 'El nombre debe generar un código de al menos 3 letras o números';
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

  // Sin calorías escritas se propone el valor de la intensidad: nadie tiene que saberlo de memoria.
  let kcalEstimadas: number | null = kcalPorIntensidad(intensidad);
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
