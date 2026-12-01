/**
 * Arimética de fechas y horas para el control nativo del sistema.
 *
 * Son funciones puras y sin `date-fns`: en el móvil la persona escribe `DD/MM/AAAA` o `HH:MM` y
 * aquí se decide si ese día existe de verdad (31/02 no existe, 29/02 depende del año), si esa hora
 * existe (00 a 23 y 00 a 59) y cómo se escribe el valor que guarda el formulario.
 */
const DIGITOS_MAXIMOS = 8;
/** Una hora completa son dos dígitos de hora y dos de minutos. */
const DIGITOS_DE_HORA = 4;
const FORMATO_ISO = /^\d{4}-\d{2}-\d{2}$/;
const FORMATO_LOCAL = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const FORMATO_HORA = /^(\d{2}):(\d{2})$/;

/** Los dos valores que pide el control nativo del sistema. */
export type TipoCampo = 'fecha' | 'hora';

/** Días que tiene cada mes en un año que no es bisiesto. */
const DIAS_POR_MES = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/**
 * Indica si un año es bisiesto.
 *
 * @param anio - Año de cuatro dígitos.
 * @returns `true` si febrero tiene 29 días.
 */
function esBisiesto(anio: number): boolean {
  return (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0;
}

/**
 * Días que tiene un mes en un año concreto.
 *
 * @param mes - Mes de uno a doce.
 * @param anio - Año de cuatro dígitos.
 * @returns La cantidad de días del mes.
 */
function diasDelMes(mes: number, anio: number): number {
  return mes === 2 && esBisiesto(anio) ? 29 : DIAS_POR_MES[mes - 1];
}

/**
 * Formatea lo que se escribe en el móvil con el separador que pide cada tipo.
 *
 * Se queda sólo con los dígitos, los corta en el largo del tipo y agrega el separador: una fecha
 * escribe `3111` y se ve `31/11`, `10112026` se ve `10/11/2026`; una hora escribe `0930` y se ve
 * `09:30`, sin pasar de cuatro dígitos.
 *
 * @param texto - Texto tal como quedó el campo después del último tecleo.
 * @param tipo - Si el campo pide una fecha (por defecto) o una hora.
 * @returns El texto con el separador que ya le corresponde.
 */
export function formatearAlEscribir(texto: string, tipo: TipoCampo = 'fecha'): string {
  const digitos = texto.replace(/\D/g, '');

  if (tipo === 'hora') {
    const hora = digitos.slice(0, DIGITOS_DE_HORA);

    return hora.length <= 2 ? hora : `${hora.slice(0, 2)}:${hora.slice(2)}`;
  }

  const fecha = digitos.slice(0, DIGITOS_MAXIMOS);

  if (fecha.length <= 2) {
    return fecha;
  }

  if (fecha.length <= 4) {
    return `${fecha.slice(0, 2)}/${fecha.slice(2)}`;
  }

  return `${fecha.slice(0, 2)}/${fecha.slice(2, 4)}/${fecha.slice(4)}`;
}

/**
 * Convierte el formato local del móvil en el valor que guarda el formulario.
 *
 * Una fecha incompleta o un día que no existe no se adivinan: devuelven vacío para que el campo
 * vuelva a pedir la fecha en lugar de guardar un día inventado. Con una hora pasa lo mismo, y el
 * valor se queda en `HH:MM` porque es el formato que valida el dominio de la agenda.
 *
 * @param texto - Fecha escrita como `DD/MM/AAAA`, u hora escrita como `HH:MM`.
 * @param tipo - Si el texto es una fecha (por defecto) o una hora.
 * @returns La fecha en `AAAA-MM-DD`, la hora en `HH:MM`, o `''` si el valor no es real.
 */
export function desdeFormatoLocal(texto: string, tipo: TipoCampo = 'fecha'): string {
  const limpio = texto.trim();

  if (tipo === 'hora') {
    const hora = FORMATO_HORA.exec(limpio);

    if (hora === null || Number(hora[1]) > 23 || Number(hora[2]) > 59) {
      return '';
    }

    return limpio;
  }

  const partes = FORMATO_LOCAL.exec(limpio);

  if (partes === null) {
    return '';
  }

  const dia = Number(partes[1]);
  const mes = Number(partes[2]);
  const anio = Number(partes[3]);

  if (mes < 1 || mes > 12 || dia < 1 || dia > diasDelMes(mes, anio)) {
    return '';
  }

  return `${partes[3]}-${partes[2]}-${partes[1]}`;
}

/**
 * Muestra el valor del formulario con el formato local del móvil.
 *
 * @param valor - Fecha en `AAAA-MM-DD`, u hora en `HH:MM`, como las guarda el formulario.
 * @param tipo - Si el valor es una fecha (por defecto) o una hora.
 * @returns La fecha como `DD/MM/AAAA`, la hora como `HH:MM`, o `''` si el valor no es real.
 */
export function aFormatoLocal(valor: string, tipo: TipoCampo = 'fecha'): string {
  if (tipo === 'hora') {
    // La hora ya viaja en `HH:MM`: mostrarla es validarla, no convertirla.
    return desdeFormatoLocal(valor, 'hora');
  }

  if (!FORMATO_ISO.test(valor.trim())) {
    return '';
  }

  const [anio, mes, dia] = valor.trim().split('-');

  const desdeIso = desdeFormatoLocal(`${dia}/${mes}/${anio}`);

  return desdeIso === valor.trim() ? `${dia}/${mes}/${anio}` : '';
}
