/**
 * Cálculos del resumen del inicio.
 *
 * Todo se mide en el calendario de America/Lima: el gimnasio abre y programa en
 * esa zona, así que "este mes" y "esta semana" no dependen de la zona del
 * dispositivo. Las funciones reciben el reloj para poder probarlas.
 */

const ZONA_HORARIA_GIMNASIO = 'America/Lima';
const DESFASE_LIMA_MS = 5 * 60 * 60 * 1000;
const MS_POR_SEMANA = 7 * 24 * 60 * 60 * 1000;
/** Tope de seguridad para no recorrer el calendario sin fin con datos corruptos. */
const SEMANAS_MAXIMAS_RACHA = 520;

/** Asistencia mínima necesaria para el resumen. */
export type AsistenciaResumen = {
  /** Inicio de la sesión asistida; nulo si la relación no lo trajo. */
  inicio: string | null;
  /** Momento en que se registró la asistencia. */
  registradaEn: string;
};

/** Reserva mínima necesaria para el resumen. */
export type ReservaResumen = {
  sesionId: string;
  estado: string;
  inicio: string | null;
  nombreClase: string | null;
};

/** Cifras y próxima clase que muestra la pantalla de inicio. */
export type ResumenInicio = {
  asistenciasDelMes: number;
  rachaSemanas: number;
  reservasDeLaSemana: number;
  proximaClase: ReservaResumen | null;
};

const FORMATO_DIA = new Intl.DateTimeFormat('es-PE', {
  timeZone: ZONA_HORARIA_GIMNASIO,
  weekday: 'short',
});

const FORMATO_HORA = new Intl.DateTimeFormat('es-PE', {
  hour: '2-digit',
  hourCycle: 'h23',
  minute: '2-digit',
  timeZone: ZONA_HORARIA_GIMNASIO,
});

/** Convierte un instante al reloj de pared de Lima expresado en campos UTC. */
function fechaLima(instante: Date): Date {
  return new Date(instante.getTime() - DESFASE_LIMA_MS);
}

/** Lunes 00:00 de la semana de `ahora`, en milisegundos UTC. */
export function inicioSemanaLimaMs(ahora: Date): number {
  const enLima = fechaLima(ahora);
  const diasDesdeLunes = (enLima.getUTCDay() + 6) % 7;

  return Date.UTC(
    enLima.getUTCFullYear(),
    enLima.getUTCMonth(),
    enLima.getUTCDate() - diasDesdeLunes,
    5,
  );
}

/** Primer día 00:00 del mes de `ahora`, en milisegundos UTC. */
export function inicioMesLimaMs(ahora: Date): number {
  const enLima = fechaLima(ahora);

  return Date.UTC(enLima.getUTCFullYear(), enLima.getUTCMonth(), 1, 5);
}

function instanteDeAsistencia(asistencia: AsistenciaResumen): number {
  return Date.parse(asistencia.inicio ?? asistencia.registradaEn);
}

/** Cantidad de clases asistidas durante el mes en curso. */
export function contarAsistenciasDelMes(
  asistencias: AsistenciaResumen[],
  ahora: Date = new Date(),
): number {
  const desde = inicioMesLimaMs(ahora);
  const hasta = inicioMesLimaMs(new Date(desde + 32 * 24 * 60 * 60 * 1000));

  return asistencias.filter((asistencia) => {
    const instante = instanteDeAsistencia(asistencia);

    return Number.isFinite(instante) && instante >= desde && instante < hasta;
  }).length;
}

/**
 * Semanas consecutivas con al menos una asistencia.
 *
 * Si la semana en curso todavía no tiene asistencias, la racha se cuenta desde
 * la semana anterior: quien entrenó el domingo no pierde la racha el lunes.
 */
export function calcularRachaSemanas(
  asistencias: AsistenciaResumen[],
  ahora: Date = new Date(),
): number {
  const semanas = new Set<number>();

  for (const asistencia of asistencias) {
    const instante = instanteDeAsistencia(asistencia);

    if (Number.isFinite(instante)) {
      semanas.add(inicioSemanaLimaMs(new Date(instante)));
    }
  }

  if (semanas.size === 0) {
    return 0;
  }

  const semanaActual = inicioSemanaLimaMs(ahora);
  let cursor = semanas.has(semanaActual) ? semanaActual : semanaActual - MS_POR_SEMANA;
  let racha = 0;

  while (racha < SEMANAS_MAXIMAS_RACHA && semanas.has(cursor)) {
    racha += 1;
    cursor -= MS_POR_SEMANA;
  }

  return racha;
}

/** Cantidad de clases reservadas y todavía vigentes dentro de la semana en curso. */
export function contarReservasDeLaSemana(
  reservas: ReservaResumen[],
  ahora: Date = new Date(),
): number {
  const desde = inicioSemanaLimaMs(ahora);
  const hasta = desde + MS_POR_SEMANA;

  return reservas.filter((reserva) => {
    if (reserva.estado !== 'reservada' || !reserva.inicio) {
      return false;
    }

    const instante = Date.parse(reserva.inicio);

    return Number.isFinite(instante) && instante >= desde && instante < hasta;
  }).length;
}

/** Reserva vigente más cercana en el tiempo; `null` si no queda ninguna por venir. */
export function seleccionarProximaClase<T extends ReservaResumen>(
  reservas: T[],
  ahora: Date = new Date(),
): T | null {
  const limite = ahora.getTime();
  let proxima: T | null = null;
  let proximoInstante = Number.POSITIVE_INFINITY;

  for (const reserva of reservas) {
    if (reserva.estado !== 'reservada' || !reserva.inicio) {
      continue;
    }

    const instante = Date.parse(reserva.inicio);

    if (Number.isFinite(instante) && instante >= limite && instante < proximoInstante) {
      proxima = reserva;
      proximoInstante = instante;
    }
  }

  return proxima;
}

/** Día corto y hora de una sesión, en el calendario del gimnasio. */
export function formatearDiaYHora(inicio: string): { dia: string; hora: string } {
  const fecha = new Date(inicio);

  if (!Number.isFinite(fecha.getTime())) {
    throw new RangeError('No se puede formatear una sesión con una fecha inválida.');
  }

  const dia = FORMATO_DIA.format(fecha).replace(/\.$/, '').toLocaleUpperCase('es-PE');

  return { dia, hora: FORMATO_HORA.format(fecha) };
}

/** Reúne las cifras del inicio a partir del historial y las reservas del socio. */
export function resumirInicio(params: {
  asistencias: AsistenciaResumen[];
  reservas: ReservaResumen[];
  ahora?: Date;
}): ResumenInicio {
  const ahora = params.ahora ?? new Date();

  return {
    asistenciasDelMes: contarAsistenciasDelMes(params.asistencias, ahora),
    rachaSemanas: calcularRachaSemanas(params.asistencias, ahora),
    reservasDeLaSemana: contarReservasDeLaSemana(params.reservas, ahora),
    proximaClase: seleccionarProximaClase(params.reservas, ahora),
  };
}
