import {
  OBJETIVOS_PESO,
  TALLA_MAXIMA_CM,
  TALLA_MINIMA_CM,
  type ObjetivoPeso,
} from '../../autenticacion/domain/credencialesRegistro.ts';

/** Largo máximo del nombre visible, igual que la restricción `profiles_nombre_visible_length`. */
export const LARGO_MAXIMO_NOMBRE_VISIBLE = 120;

/**
 * Formatos de teléfono que la base acepta.
 *
 * Es la misma expresión de `profiles_telefono_formato`: un `+` opcional de país y entre 7 y 19
 * caracteres marcables (dígitos, espacios, paréntesis y guiones).
 */
const FORMATO_TELEFONO = /^\+?[0-9][0-9 ()-]{6,18}$/;

/** Formato de fecha que se escribe en el campo: año, mes y día. */
const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** America/Lima se mantiene en UTC-5 todo el año, sin horario de verano. */
const DESFASE_LIMA_MS = 5 * 60 * 60 * 1000;

const MENSAJE_NOMBRE_REQUERIDO = 'Ingresá tu nombre visible.';
const MENSAJE_NOMBRE_LARGO = `El nombre visible puede tener hasta ${LARGO_MAXIMO_NOMBRE_VISIBLE} caracteres.`;
const MENSAJE_TELEFONO = 'Usá un teléfono válido, por ejemplo +51 987 654 321.';
const MENSAJE_FECHA_FORMATO = 'Usá el formato aaaa-mm-dd.';
const MENSAJE_FECHA_FUTURA = 'La fecha de nacimiento no puede estar en el futuro.';
const MENSAJE_OBJETIVO = 'Elegí un objetivo válido: bajar, subir o mantener.';
const MENSAJE_TALLA_ENTERO = 'Usá centímetros sin decimales.';
const MENSAJE_TALLA_RANGO = `La talla debe estar entre ${TALLA_MINIMA_CM} y ${TALLA_MAXIMA_CM} cm.`;

/** Datos personales editables tal como viven en `public.profiles`. */
export type DatosPersonales = {
  /** Nombre visible del perfil; obligatorio. */
  nombreVisible: string;
  /** Teléfono de contacto, o `null` si no lo declaró. */
  telefono: string | null;
  /** Fecha de nacimiento en `aaaa-mm-dd`, o `null`. */
  fechaNacimiento: string | null;
  /** Objetivo de peso declarado, o `null`. */
  objetivoPeso: ObjetivoPeso | null;
  /** Talla en centímetros, o `null`. */
  tallaCm: number | null;
};

/** Valores del formulario: todo es texto hasta que se valida. */
export type BorradorDatosPersonales = {
  /** Nombre visible escrito. */
  nombreVisible: string;
  /** Teléfono escrito. */
  telefono: string;
  /** Fecha de nacimiento escrita como `aaaa-mm-dd`. */
  fechaNacimiento: string;
  /** Objetivo elegido, o cadena vacía mientras no elige ninguno. */
  objetivoPeso: ObjetivoPeso | '';
  /** Talla escrita en centímetros. */
  tallaCm: string;
};

/** Campos del formulario que pueden traer un error. */
export type CampoDatosPersonales = keyof BorradorDatosPersonales;

/** Errores por campo, listos para mostrarse junto a cada control. */
export type ErroresDatosPersonales = Partial<Record<CampoDatosPersonales, string>>;

/** Resultado de validar el formulario: los datos normalizados y los errores encontrados. */
export type ValidacionDatosPersonales = {
  /** Indica si se puede guardar. */
  valido: boolean;
  /** Errores por campo; vacío cuando `valido` es `true`. */
  errores: ErroresDatosPersonales;
  /** Los datos ya normalizados, con los campos opcionales vacíos en `null`. */
  datos: DatosPersonales;
};

/**
 * Fecha de hoy en el calendario del gimnasio.
 *
 * @param ahora - Momento a interpretar; por defecto, el reloj del dispositivo.
 * @returns La fecha de Lima en `aaaa-mm-dd`.
 */
export function fechaLimaDeHoy(ahora: Date = new Date()): string {
  const enLima = new Date(ahora.getTime() - DESFASE_LIMA_MS);
  const anio = String(enLima.getUTCFullYear()).padStart(4, '0');
  const mes = String(enLima.getUTCMonth() + 1).padStart(2, '0');
  const dia = String(enLima.getUTCDate()).padStart(2, '0');

  return `${anio}-${mes}-${dia}`;
}

/**
 * Comprueba que un texto sea una fecha real, sin días ni meses fuera de rango.
 *
 * @param texto - Fecha escrita como `aaaa-mm-dd`.
 * @returns `true` si existe en el calendario.
 */
function esFechaReal(texto: string): boolean {
  if (!FORMATO_FECHA.test(texto)) {
    return false;
  }

  const [anio, mes, dia] = texto.split('-').map(Number) as [number, number, number];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));

  return (
    fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia
  );
}

/**
 * Convierte un texto opcional en `null` cuando queda vacío.
 *
 * @param valor - Texto escrito por la persona.
 * @returns El texto sin espacios, o `null`.
 */
function opcional(valor: string): string | null {
  const texto = valor.trim();
  return texto.length > 0 ? texto : null;
}

/**
 * Interpreta la talla escrita en centímetros enteros.
 *
 * Acepta coma o punto decimal para que el error hable de decimales y no de caracteres raros.
 *
 * @param texto - Talla escrita.
 * @returns Los centímetros, `null` si está vacía, o `NaN` si no es un entero.
 */
function interpretarTalla(texto: string): number | null {
  const limpio = texto.trim().replace(',', '.');

  if (!limpio) {
    return null;
  }

  const talla = Number(limpio);

  return Number.isFinite(talla) && Number.isInteger(talla) ? talla : Number.NaN;
}

/**
 * Valida los campos editables de Configuración de cuenta antes de guardar.
 *
 * Vive en el dominio para poder probarse sin React ni Supabase, y repite del lado del cliente
 * las mismas reglas que `public.actualizar_datos_personales` para no mandar un guardado que la
 * base va a rechazar.
 *
 * @param borrador - Valores tal como están en el formulario.
 * @param hoy - Fecha de Lima contra la que se compara la fecha de nacimiento.
 * @returns Si se puede guardar, los errores por campo y los datos normalizados.
 */
export function validarDatosPersonales(
  borrador: BorradorDatosPersonales,
  hoy: string = fechaLimaDeHoy(),
): ValidacionDatosPersonales {
  const errores: ErroresDatosPersonales = {};
  const nombreVisible = borrador.nombreVisible.trim();
  const telefono = opcional(borrador.telefono);
  const fechaNacimiento = opcional(borrador.fechaNacimiento);
  const objetivoPeso = borrador.objetivoPeso === '' ? null : borrador.objetivoPeso;
  const tallaCm = interpretarTalla(borrador.tallaCm);

  if (nombreVisible.length === 0) {
    errores.nombreVisible = MENSAJE_NOMBRE_REQUERIDO;
  } else if (nombreVisible.length > LARGO_MAXIMO_NOMBRE_VISIBLE) {
    errores.nombreVisible = MENSAJE_NOMBRE_LARGO;
  }

  if (telefono !== null && !FORMATO_TELEFONO.test(telefono)) {
    errores.telefono = MENSAJE_TELEFONO;
  }

  if (fechaNacimiento !== null) {
    if (!esFechaReal(fechaNacimiento)) {
      errores.fechaNacimiento = MENSAJE_FECHA_FORMATO;
    } else if (fechaNacimiento > hoy) {
      errores.fechaNacimiento = MENSAJE_FECHA_FUTURA;
    }
  }

  if (objetivoPeso !== null && !OBJETIVOS_PESO.includes(objetivoPeso)) {
    errores.objetivoPeso = MENSAJE_OBJETIVO;
  }

  if (tallaCm !== null && Number.isNaN(tallaCm)) {
    errores.tallaCm = MENSAJE_TALLA_ENTERO;
  } else if (tallaCm !== null && (tallaCm < TALLA_MINIMA_CM || tallaCm > TALLA_MAXIMA_CM)) {
    errores.tallaCm = MENSAJE_TALLA_RANGO;
  }

  return {
    valido: Object.keys(errores).length === 0,
    errores,
    datos: { nombreVisible, telefono, fechaNacimiento, objetivoPeso, tallaCm },
  };
}

/**
 * Arma el borrador del formulario a partir de los datos guardados.
 *
 * @param datos - Datos del perfil tal como están en la base.
 * @returns Los valores para los controles, con `''` donde no hay dato.
 */
export function borradorDesdeDatosPersonales(datos: DatosPersonales): BorradorDatosPersonales {
  return {
    nombreVisible: datos.nombreVisible,
    telefono: datos.telefono ?? '',
    fechaNacimiento: datos.fechaNacimiento ?? '',
    objetivoPeso: datos.objetivoPeso ?? '',
    tallaCm: datos.tallaCm === null ? '' : String(datos.tallaCm),
  };
}
