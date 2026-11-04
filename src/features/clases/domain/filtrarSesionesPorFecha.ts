import type { FiltroFechaClases, SesionClase } from './Clase';

const ZONA_HORARIA_GIMNASIO = 'America/Lima';

type PartesFecha = {
  anio: number;
  mes: number;
  dia: number;
};

function partesFechaEnLima(fecha: Date): PartesFecha {
  if (!Number.isFinite(fecha.getTime())) {
    throw new RangeError('La fecha de referencia no es válida.');
  }

  const partes = new Intl.DateTimeFormat('en-US', {
    day: '2-digit',
    month: '2-digit',
    timeZone: ZONA_HORARIA_GIMNASIO,
    year: 'numeric',
  }).formatToParts(fecha);
  const obtenerParte = (tipo: Intl.DateTimeFormatPartTypes) =>
    Number(partes.find((parte) => parte.type === tipo)?.value);

  return {
    anio: obtenerParte('year'),
    mes: obtenerParte('month'),
    dia: obtenerParte('day'),
  };
}

function claveFecha({ anio, mes, dia }: PartesFecha): string {
  return `${anio.toString().padStart(4, '0')}-${mes.toString().padStart(2, '0')}-${dia
    .toString()
    .padStart(2, '0')}`;
}

function desplazarFecha(fecha: PartesFecha, dias: number): PartesFecha {
  const desplazada = new Date(Date.UTC(fecha.anio, fecha.mes - 1, fecha.dia + dias));

  return {
    anio: desplazada.getUTCFullYear(),
    mes: desplazada.getUTCMonth() + 1,
    dia: desplazada.getUTCDate(),
  };
}

function inicioSemana(fecha: PartesFecha): PartesFecha {
  const diaSemana = new Date(Date.UTC(fecha.anio, fecha.mes - 1, fecha.dia)).getUTCDay();
  const diasDesdeLunes = (diaSemana + 6) % 7;

  return desplazarFecha(fecha, -diasDesdeLunes);
}

function claveFechaSesion(inicio: string): string {
  const fecha = new Date(inicio);

  if (!Number.isFinite(fecha.getTime())) {
    throw new RangeError(`La sesión contiene una fecha de inicio inválida: ${inicio}`);
  }

  return claveFecha(partesFechaEnLima(fecha));
}

/** Filtra sesiones por día o semana calendario de Lima, con la semana iniciando el lunes. */
export function filtrarSesionesPorFecha(
  sesiones: SesionClase[],
  filtro: FiltroFechaClases,
  ahora: Date = new Date(),
): SesionClase[] {
  const hoy = partesFechaEnLima(ahora);
  const hoyClave = claveFecha(hoy);
  const mananaClave = claveFecha(desplazarFecha(hoy, 1));
  const lunes = inicioSemana(hoy);
  const lunesSiguiente = desplazarFecha(lunes, 7);
  const lunesClave = claveFecha(lunes);
  const lunesSiguienteClave = claveFecha(lunesSiguiente);

  return sesiones.filter((sesion) => {
    const fechaSesion = claveFechaSesion(sesion.inicio);

    switch (filtro) {
      case 'hoy':
        return fechaSesion === hoyClave;
      case 'manana':
        return fechaSesion === mananaClave;
      case 'semana':
        return fechaSesion >= lunesClave && fechaSesion < lunesSiguienteClave;
    }
  });
}

/** Formatea fecha y hora de una sesión usando la zona horaria del gimnasio. */
export function formatearSesionEnLima(
  inicio: string,
  fin: string,
): {
  fecha: string;
  horario: string;
  duracionMinutos: number;
} {
  const fechaInicio = new Date(inicio);
  const fechaFin = new Date(fin);

  if (!Number.isFinite(fechaInicio.getTime()) || !Number.isFinite(fechaFin.getTime())) {
    throw new RangeError('No se puede formatear una sesión con fechas inválidas.');
  }

  const fecha = new Intl.DateTimeFormat('es-PE', {
    day: 'numeric',
    month: 'long',
    timeZone: ZONA_HORARIA_GIMNASIO,
    weekday: 'long',
  }).format(fechaInicio);
  const horario = new Intl.DateTimeFormat('es-PE', {
    hour: '2-digit',
    hourCycle: 'h23',
    minute: '2-digit',
    timeZone: ZONA_HORARIA_GIMNASIO,
  });

  return {
    fecha: fecha.charAt(0).toLocaleUpperCase('es-PE') + fecha.slice(1),
    horario: `${horario.format(fechaInicio)} – ${horario.format(fechaFin)}`,
    duracionMinutos: Math.round((fechaFin.getTime() - fechaInicio.getTime()) / 60_000),
  };
}
