import type { EntradaPlan } from './Plan';

/** Valores tal como llegan del formulario, antes de normalizarse. */
export type CamposPlan = {
  nombre: string;
  precio: string | number;
  periodoMeses: string | number;
  beneficios?: string;
  activo?: boolean;
};

/** Campos del plan que pueden quedar con un error visible. */
export type CampoPlan = 'codigo' | 'nombre' | 'precio' | 'periodoMeses' | 'beneficios';

/** Resultado de validar el formulario: siempre incluye el valor normalizado. */
export type ValidacionPlan = {
  valido: boolean;
  errores: Partial<Record<CampoPlan, string>>;
  valor: EntradaPlan;
};

const PRECIO_VALIDO = /^\d+(\.\d{1,2})?$/;
const LARGO_MINIMO_CODIGO = 3;
const LARGO_MAXIMO_CODIGO = 24;
const LARGO_MINIMO_NOMBRE = 3;
const LARGO_MAXIMO_NOMBRE = 80;
const PERIODO_MINIMO = 1;
const PERIODO_MAXIMO = 36;
const MAXIMO_BENEFICIOS = 10;
const LARGO_MAXIMO_BENEFICIO = 120;

/** Convierte los beneficios escritos en líneas a una lista sin vacíos. */
function normalizarBeneficios(texto: string): string[] {
  return texto
    .split('\n')
    .map((linea) => linea.trim())
    .filter((linea) => linea.length > 0);
}

/**
 * Genera el código del plan a partir de su nombre.
 *
 * Quita los acentos, pasa a mayúsculas y reemplaza cualquier separador por un guion, que es el
 * formato que acepta la base. El código no se escribe a mano para que el catálogo quede
 * consistente y no dependa de lo que tipee cada persona.
 *
 * @param nombre - Nombre visible del plan.
 * @returns El código derivado, sin guiones al inicio ni al final, de hasta 24 caracteres.
 */
export function codigoDesdeNombre(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, LARGO_MAXIMO_CODIGO)
    .replace(/-+$/, '');
}

/**
 * Valida y normaliza un plan de membresía antes de enviarlo al servidor.
 *
 * Las reglas replican las restricciones de la base para que el error se vea en el campo
 * correspondiente y no como un rechazo genérico del servidor.
 *
 * @param campos - Valores del formulario tal como los escribió la persona.
 * @returns El valor normalizado junto con los errores por campo.
 */
export function validarPlan(campos: CamposPlan): ValidacionPlan {
  const errores: Partial<Record<CampoPlan, string>> = {};
  const nombre = (campos.nombre ?? '').trim();
  const codigo = codigoDesdeNombre(nombre);
  const precioCrudo = String(campos.precio ?? '').trim();
  const periodoCrudo = String(campos.periodoMeses ?? '').trim();
  const beneficios = normalizarBeneficios(campos.beneficios ?? '');

  if (codigo.length < LARGO_MINIMO_CODIGO) {
    errores.codigo = 'El nombre debe generar un código de al menos 3 caracteres';
  }

  if (nombre.length < LARGO_MINIMO_NOMBRE || nombre.length > LARGO_MAXIMO_NOMBRE) {
    errores.nombre = 'El nombre debe tener entre 3 y 80 caracteres';
  }

  let precio = 0;
  if (!PRECIO_VALIDO.test(precioCrudo)) {
    errores.precio = 'Escribí un precio con hasta dos decimales';
  } else {
    precio = Number(precioCrudo);
    if (!Number.isFinite(precio) || precio <= 0) {
      errores.precio = 'El precio debe ser mayor que cero';
    }
  }

  let periodoMeses = 0;
  if (!/^\d+$/.test(periodoCrudo)) {
    errores.periodoMeses = 'El período debe ser un número entero de meses';
  } else {
    periodoMeses = Number(periodoCrudo);
    if (periodoMeses < PERIODO_MINIMO || periodoMeses > PERIODO_MAXIMO) {
      errores.periodoMeses = 'El período debe estar entre 1 y 36 meses';
    }
  }

  if (beneficios.length > MAXIMO_BENEFICIOS) {
    errores.beneficios = 'Escribí hasta 10 beneficios, uno por línea';
  } else if (beneficios.some((beneficio) => beneficio.length > LARGO_MAXIMO_BENEFICIO)) {
    errores.beneficios = 'Cada beneficio puede tener hasta 120 caracteres';
  }

  return {
    valido: Object.keys(errores).length === 0,
    errores,
    valor: {
      codigo,
      nombre,
      precio,
      periodoMeses,
      beneficios,
      activo: campos.activo ?? true,
    },
  };
}
