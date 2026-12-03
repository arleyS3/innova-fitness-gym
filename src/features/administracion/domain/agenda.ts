/** Tope de sesiones por serie, para que una repetición larga no cree cientos de filas. */
const MAXIMO_SESIONES = 60;

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const FORMATO_HORA = /^\d{2}:\d{2}$/;
const CUPO_MINIMO = 1;
const CUPO_MAXIMO = 60;
const DURACION_MINIMA = 15;
const DURACION_MAXIMA = 180;
const LARGO_MAXIMO_SALA = 60;

/** Sesión programada tal como la muestra la agenda del panel. */
export type SesionAgenda = {
  /** Identificador de la sesión. */
  id: string;
  /** Inicio en ISO. */
  inicio: string;
  /** Fin en ISO. */
  fin: string;
  /** Cupo de la sesión. */
  cupo: number;
  /** Sala, o `null` si no se definió. */
  sala: string | null;
  /** Cuenta del coach que la dicta. */
  instructorId: string;
  /** Nombre de la clase. */
  claseNombre: string;
  /** Código de la clase. */
  claseCodigo: string;
};

/** Valores tal como llegan del formulario de agenda. */
export type CamposSesion = {
  claseId: string;
  instructorId: string;
  sala: string;
  cupo: string;
  fecha: string;
  hora: string;
  duracionMinutos: string;
  dias: number[];
  hasta: string;
};

/** Datos normalizados que se envían al servidor. */
export type EntradaSesion = {
  claseId: string;
  instructorId: string;
  sala: string | null;
  cupo: number;
  fecha: string;
  hora: string;
  duracionMinutos: number;
  dias: number[];
  hasta: string | null;
};

/** Campos de la agenda que pueden quedar con un error visible. */
export type CampoSesion =
  | 'claseId'
  | 'instructorId'
  | 'sala'
  | 'cupo'
  | 'fecha'
  | 'hora'
  | 'duracionMinutos'
  | 'dias'
  | 'hasta';

/** Resultado de validar el formulario de agenda. */
export type ValidacionSesion = {
  valido: boolean;
  errores: Partial<Record<CampoSesion, string>>;
  valor: EntradaSesion;
};

/** Devuelve la fecha local sin hora, para comparar días. */
function soloFecha(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

/** Día del calendario del control de fecha: año, mes y día, sin hora ni zona. */
const FORMATO_DIA = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Lee el corte de la serie como la fecha local que eligió la persona.
 *
 * El control de fecha entrega el día como ISO corto (`AAAA-MM-DD`) y `new Date` lo lee como su
 * medianoche UTC: en Lima —UTC-5— ese instante todavía es el día anterior, así que la serie se
 * cortaba un día antes de lo que guarda el alta. Guardar arma el corte con la hora de la sesión
 * (`AAAA-MM-DDTHH:MM:00`), es decir, con el día del calendario; acá se lee igual. Un corte que ya
 * trae hora se lee tal cual.
 *
 * @param hasta - Corte tal como lo deja el formulario.
 * @returns El corte en hora local, o `null` si no es una fecha que exista.
 */
function corteDeSerie(hasta: string): Date | null {
  const partes = FORMATO_DIA.exec(hasta.trim());

  if (partes) {
    const anio = Number(partes[1]);
    const mes = Number(partes[2]);
    const dia = Number(partes[3]);
    const fecha = new Date(anio, mes - 1, dia);
    const existe =
      fecha.getFullYear() === anio && fecha.getMonth() === mes - 1 && fecha.getDate() === dia;

    return existe ? fecha : null;
  }

  const fecha = new Date(hasta);

  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

/**
 * Calcula las fechas de una serie semanal.
 *
 * La fecha inicial siempre se incluye si su día está entre los elegidos; sin días elegidos se
 * devuelve solo esa fecha. La serie se corta en la fecha de corte, inclusive, y en
 * {@link MAXIMO_SESIONES} sesiones. Un corte anterior al inicio devuelve una lista vacía.
 *
 * @param inicio - Primera fecha con su hora.
 * @param dias - Días de la semana elegidos, con 0 para domingo y 6 para sábado.
 * @param hasta - Última fecha que puede alcanzar la serie.
 * @returns Las fechas a crear, en orden.
 */
export function fechasDeRepeticion(inicio: Date, dias: number[], hasta: Date): Date[] {
  const corte = soloFecha(hasta);

  if (corte.getTime() < soloFecha(inicio).getTime()) {
    return [];
  }

  if (dias.length === 0) {
    return [inicio];
  }

  const fechas: Date[] = [];
  const cursor = soloFecha(inicio);

  while (cursor.getTime() <= corte.getTime() && fechas.length < MAXIMO_SESIONES) {
    if (dias.includes(cursor.getDay())) {
      fechas.push(
        new Date(
          cursor.getFullYear(),
          cursor.getMonth(),
          cursor.getDate(),
          inicio.getHours(),
          inicio.getMinutes(),
        ),
      );
    }

    cursor.setDate(cursor.getDate() + 1);
  }

  return fechas;
}

/**
 * Valida y normaliza los datos de una sesión antes de enviarlos al servidor.
 *
 * Las reglas replican las restricciones de la base —cupo positivo, fin posterior al inicio y
 * sala de hasta 60 caracteres— para que el error se vea en el campo correspondiente.
 *
 * @param campos - Valores del formulario tal como los escribió la persona.
 * @returns El valor normalizado junto con los errores por campo.
 */
/**
 * Calcula las sesiones que se van a crear con una repetición.
 *
 * Es la vista previa del formulario: antes de programar, la persona ve cuántas sesiones va a
 * crear y cuáles son, sin escribir fechas a mano ni adivinarlas.
 *
 * @param inicio - Fecha y hora de la primera sesión, en ISO local (`AAAA-MM-DDTHH:MM:00`).
 * @param dias - Días de la semana elegidos, con 0 para domingo.
 * @param hasta - Último día del rango, en ISO corto, o vacío si todavía no se eligió.
 * @returns Los inicios previstos en ISO; sin días elegidos, la sesión inicial.
 */
export function sesionesPrevistas(inicio: string, dias: number[], hasta: string): string[] {
  const desde = new Date(inicio);

  if (Number.isNaN(desde.getTime())) {
    return [];
  }

  // Sin días elegidos se guarda una sola sesión y el corte no participa del cálculo: guardar lo
  // ignora, así que la vista previa tampoco puede pedirlo ni contar cero por no tenerlo.
  if (dias.length === 0) {
    return fechasDeRepeticion(desde, dias, desde).map((fecha) => fecha.toISOString());
  }

  const fin = corteDeSerie(hasta);

  if (fin === null) {
    return [];
  }

  return fechasDeRepeticion(desde, dias, fin).map((fecha) => fecha.toISOString());
}

/**
 * Valida y normaliza una sesión antes de programarla.
 *
 * Replica las restricciones de la base para que el error se vea junto al campo y no como un
 * rechazo genérico del servidor.
 *
 * @param campos - Valores del formulario tal como se escribieron.
 * @returns El valor normalizado junto con los errores por campo.
 */
export function validarSesion(campos: CamposSesion): ValidacionSesion {
  const errores: Partial<Record<CampoSesion, string>> = {};
  const claseId = (campos.claseId ?? '').trim();
  const instructorId = (campos.instructorId ?? '').trim();
  const sala = (campos.sala ?? '').trim();
  const cupoCrudo = (campos.cupo ?? '').trim();
  const fecha = (campos.fecha ?? '').trim();
  const hora = (campos.hora ?? '').trim();
  const duracionCruda = (campos.duracionMinutos ?? '').trim();
  const dias = Array.from(
    new Set((campos.dias ?? []).filter((dia) => dia >= 0 && dia <= 6)),
  ).sort();
  const hasta = (campos.hasta ?? '').trim();

  if (claseId.length === 0) {
    errores.claseId = 'Elegí una clase';
  }

  if (instructorId.length === 0) {
    errores.instructorId = 'Elegí quién dicta la sesión';
  }

  if (sala.length > LARGO_MAXIMO_SALA) {
    errores.sala = 'La sala puede tener hasta 60 caracteres';
  }

  let cupo = 0;
  if (
    !/^\d+$/.test(cupoCrudo) ||
    Number(cupoCrudo) < CUPO_MINIMO ||
    Number(cupoCrudo) > CUPO_MAXIMO
  ) {
    errores.cupo = 'El cupo debe ser un número entre 1 y 60';
  } else {
    cupo = Number(cupoCrudo);
  }

  if (!FORMATO_FECHA.test(fecha)) {
    errores.fecha = 'Elegí una fecha';
  } else if (fecha < new Date().toISOString().slice(0, 10)) {
    errores.fecha = 'La fecha no puede estar en el pasado';
  }

  if (!FORMATO_HORA.test(hora) || Number(hora.slice(0, 2)) > 23 || Number(hora.slice(3)) > 59) {
    errores.hora = 'Elegí una hora válida';
  }

  let duracionMinutos = 0;
  if (
    !/^\d+$/.test(duracionCruda) ||
    Number(duracionCruda) < DURACION_MINIMA ||
    Number(duracionCruda) > DURACION_MAXIMA
  ) {
    errores.duracionMinutos = 'La duración debe estar entre 15 y 180 minutos';
  } else {
    duracionMinutos = Number(duracionCruda);
  }

  let hastaNormalizado: string | null = null;
  if (dias.length > 0) {
    if (!FORMATO_FECHA.test(hasta)) {
      errores.hasta = 'Elegí hasta cuándo se repite';
    } else if (FORMATO_FECHA.test(fecha) && hasta < fecha) {
      errores.hasta = 'El corte no puede ser anterior a la fecha inicial';
    } else {
      hastaNormalizado = hasta;
    }
  }

  return {
    valido: Object.keys(errores).length === 0,
    errores,
    valor: {
      claseId,
      instructorId,
      sala: sala.length > 0 ? sala : null,
      cupo,
      fecha,
      hora,
      duracionMinutos,
      dias,
      hasta: hastaNormalizado,
    },
  };
}
