import type { SesionAgenda } from './agenda';
import type { SocioMembresia } from './SocioMembresia';

/**
 * Cálculos de la mesa de trabajo «Hoy en Innova».
 *
 * Todo se mide en el calendario de America/Lima: el gimnasio programa y cobra en esa zona, así
 * que «hoy» no depende de la zona del dispositivo. Las funciones reciben el reloj para poder
 * probarlas sin esperar a que cambie el día.
 */

const ZONA_HORARIA_GIMNASIO = 'America/Lima';

/** Lima se mantiene en UTC-5 todo el año, sin horario de verano. */
const DESFASE_LIMA_HORAS = 5;

const MS_POR_DIA = 24 * 60 * 60 * 1000;

/** Días hacia adelante que la cola de mostrador trata como «por vencer». */
export const DIAS_POR_VENCER = 7;

type PartesFecha = {
  anio: number;
  mes: number;
  dia: number;
};

/** Estado de una clase del día respecto del reloj. */
export type EstadoClaseHoy = 'en curso' | 'por empezar' | 'terminada';

/** Clase del día tal como la muestra la mesa de trabajo. */
export type ClaseDeHoy = {
  /** Identificador de la sesión. */
  id: string;
  /** Hora de inicio en el reloj de Lima, `HH:MM`. */
  hora: string;
  /** Nombre de la clase. */
  nombre: string;
  /** Sala donde se dicta, o «Sin sala» cuando no se definió. */
  detalle: string;
  /** Cupo de la sesión. */
  cupo: number;
  /** Momento de la clase respecto del reloj. */
  estado: EstadoClaseHoy;
};

/** Motivo por el que una membresía entra a la cola de mostrador. */
export type TipoFilaCola = 'cobro' | 'renovación';

/** Fila de la cola de hoy: una membresía vencida o por vencer. */
export type FilaColaHoy = {
  /** Cuenta del socio. */
  userId: string;
  /** Nombre visible del socio. */
  nombre: string;
  /** Acción que pide la fila. */
  tipo: TipoFilaCola;
  /** Motivo legible, por ejemplo «Mensual · vence en 2 días». */
  detalle: string;
  /** Último día cubierto, en formato ISO corto. */
  vence: string;
};

/** Cifras de la banda de estado del día. */
export type CifrasDeHoy = {
  /** Clases programadas para hoy. */
  clases: number;
  /** Clases que están ocurriendo en este momento. */
  enCurso: number;
  /** Clases que todavía no empiezan. */
  porEmpezar: number;
  /** Membresías que necesitan mostrador hoy. */
  pendientes: number;
  /** Membresías que vencen dentro de la ventana de renovación. */
  porVencer: number;
};

const FORMATO_PARTES = new Intl.DateTimeFormat('en-US', {
  day: '2-digit',
  month: '2-digit',
  timeZone: ZONA_HORARIA_GIMNASIO,
  year: 'numeric',
});

const FORMATO_FECHA_COMPLETA = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  month: 'long',
  timeZone: ZONA_HORARIA_GIMNASIO,
  weekday: 'long',
});

const FORMATO_HORA = new Intl.DateTimeFormat('es-PE', {
  hour: '2-digit',
  hourCycle: 'h23',
  minute: '2-digit',
  timeZone: ZONA_HORARIA_GIMNASIO,
});

/** Fecha del calendario de Lima que corresponde a un instante. */
function partesFechaEnLima(fecha: Date): PartesFecha {
  exigirFechaValida(fecha);

  const partes = FORMATO_PARTES.formatToParts(fecha);
  const obtenerParte = (tipo: Intl.DateTimeFormatPartTypes) =>
    Number(partes.find((parte) => parte.type === tipo)?.value);

  return {
    anio: obtenerParte('year'),
    mes: obtenerParte('month'),
    dia: obtenerParte('day'),
  };
}

/** Rechaza un reloj inválido antes de formatear nada. */
function exigirFechaValida(fecha: Date): void {
  if (!Number.isFinite(fecha.getTime())) {
    throw new RangeError('La fecha de referencia no es válida.');
  }
}

/** Día calendario en ISO corto, para comparar y ordenar. */
function claveDe(partes: PartesFecha): string {
  const mes = partes.mes.toString().padStart(2, '0');
  const dia = partes.dia.toString().padStart(2, '0');

  return `${partes.anio.toString().padStart(4, '0')}-${mes}-${dia}`;
}

/** Día calendario de Lima que corresponde a un instante, en ISO corto. */
export function claveFechaLima(fecha: Date): string {
  return claveDe(partesFechaEnLima(fecha));
}

/**
 * Instante UTC en que empieza el día de Lima de la fecha dada.
 *
 * La agenda filtra por `inicio > desde`, así que se le pasa el comienzo del día para que las
 * clases de hoy ya empezadas sigan apareciendo en la mesa de trabajo.
 *
 * @param ahora - Reloj de referencia.
 * @returns El inicio del día de Lima, como instante UTC.
 */
export function inicioDelDiaLima(ahora: Date): Date {
  const { anio, mes, dia } = partesFechaEnLima(ahora);

  return new Date(Date.UTC(anio, mes - 1, dia, DESFASE_LIMA_HORAS));
}

/**
 * Fecha de hoy escrita para la cabecera, por ejemplo «Miércoles 25 de noviembre».
 *
 * El «de» se arma a mano: el formato de `es-PE` lo omite, y la cabecera del artboard lo lleva.
 *
 * @param ahora - Reloj de referencia.
 * @returns El día de la semana, el día del mes y el mes, en español.
 */
export function fechaDeHoy(ahora: Date): string {
  exigirFechaValida(ahora);
  const partes = FORMATO_FECHA_COMPLETA.formatToParts(ahora);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) =>
    partes.find((parte) => parte.type === tipo)?.value ?? '';
  const diaSemana = valor('weekday');
  const nombreDia = `${diaSemana.charAt(0).toLocaleUpperCase()}${diaSemana.slice(1)}`;

  return `${nombreDia} ${valor('day')} de ${valor('month')}`;
}

/** Lee una fecha corta (`AAAA-MM-DD`) de la base. */
function fechaCorta(valor: string): PartesFecha | null {
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor);

  if (!coincidencia) {
    return null;
  }

  return {
    anio: Number(coincidencia[1]),
    mes: Number(coincidencia[2]),
    dia: Number(coincidencia[3]),
  };
}

/**
 * Días que faltan para una fecha corta, contados en el calendario de Lima.
 *
 * @param valor - Fecha ISO corta que devuelve la base.
 * @param ahora - Reloj de referencia.
 * @returns Los días de diferencia; negativo cuando la fecha ya pasó, `null` si no se entiende.
 */
export function diasHasta(valor: string, ahora: Date): number | null {
  const destino = fechaCorta(valor);

  if (!destino) {
    return null;
  }

  const hoy = partesFechaEnLima(ahora);
  const diferencia =
    Date.UTC(destino.anio, destino.mes - 1, destino.dia) - Date.UTC(hoy.anio, hoy.mes - 1, hoy.dia);

  return Math.round(diferencia / MS_POR_DIA);
}

/** Estado de una sesión respecto del reloj. */
function estadoDe(sesion: SesionAgenda, ahora: Date): EstadoClaseHoy {
  const inicio = new Date(sesion.inicio).getTime();
  const fin = new Date(sesion.fin).getTime();
  const instante = ahora.getTime();

  if (instante < inicio) {
    return 'por empezar';
  }

  return instante < fin ? 'en curso' : 'terminada';
}

/**
 * Filtra las sesiones de hoy y las ordena por hora.
 *
 * @param sesiones - Sesiones que devuelve la agenda.
 * @param ahora - Reloj de referencia.
 * @returns Las clases del día de Lima, de la más temprana a la más tarde.
 */
export function clasesDeHoy(sesiones: readonly SesionAgenda[], ahora: Date): ClaseDeHoy[] {
  const hoy = claveFechaLima(ahora);

  return sesiones
    .filter((sesion) => {
      const inicio = new Date(sesion.inicio);

      if (!Number.isFinite(inicio.getTime())) {
        throw new RangeError(`La sesión contiene una fecha de inicio inválida: ${sesion.inicio}`);
      }

      return claveFechaLima(inicio) === hoy;
    })
    .sort((primera, segunda) => Date.parse(primera.inicio) - Date.parse(segunda.inicio))
    .map((sesion) => ({
      id: sesion.id,
      hora: FORMATO_HORA.format(new Date(sesion.inicio)),
      nombre: sesion.claseNombre,
      detalle: sesion.sala ?? 'Sin sala',
      cupo: sesion.cupo,
      estado: estadoDe(sesion, ahora),
    }));
}

/** Texto del motivo de una fila de la cola. */
function detalleDe(socio: SocioMembresia, dias: number): string {
  const plan = socio.plan ?? 'Sin plan';

  if (dias === 0) {
    return `${plan} · vence hoy`;
  }

  if (dias === -1) {
    return `${plan} · venció ayer`;
  }

  if (dias < 0) {
    return `${plan} · venció hace ${-dias} días`;
  }

  return `${plan} · vence en ${dias} ${dias === 1 ? 'día' : 'días'}`;
}

/**
 * Arma la cola de mostrador con las membresías que piden una acción hoy.
 *
 * Lo vencido se cobra y lo que vence dentro de la ventana de renovación se renueva. El orden
 * pone primero lo vencido más reciente —es lo que la persona viene a resolver— y después lo
 * que vence antes.
 *
 * @param socios - Socios con el estado de su membresía más reciente.
 * @param ahora - Reloj de referencia.
 * @returns Las filas de la cola, sin repetir socio.
 */
export function colaDeHoy(socios: readonly SocioMembresia[], ahora: Date): FilaColaHoy[] {
  const filas: (FilaColaHoy & { dias: number })[] = [];

  for (const socio of socios) {
    if (!socio.vigenteHasta) {
      continue;
    }

    const dias = diasHasta(socio.vigenteHasta, ahora);

    if (dias === null || dias > DIAS_POR_VENCER) {
      continue;
    }

    filas.push({
      userId: socio.userId,
      nombre: socio.nombre,
      tipo: dias <= 0 ? 'cobro' : 'renovación',
      detalle: detalleDe(socio, dias),
      vence: socio.vigenteHasta,
      dias,
    });
  }

  return filas
    .sort((primera, segunda) => {
      if (primera.tipo !== segunda.tipo) {
        return primera.tipo === 'cobro' ? -1 : 1;
      }

      const porFecha =
        primera.tipo === 'cobro' ? segunda.dias - primera.dias : primera.dias - segunda.dias;

      return porFecha === 0 ? primera.nombre.localeCompare(segunda.nombre, 'es') : porFecha;
    })
    .map((fila) => ({
      userId: fila.userId,
      nombre: fila.nombre,
      tipo: fila.tipo,
      detalle: fila.detalle,
      vence: fila.vence,
    }));
}

/**
 * Resume el día para la banda de estado.
 *
 * @param clases - Clases de hoy ya resueltas.
 * @param cola - Cola de mostrador ya resuelta.
 * @param socios - Socios leídos para la cola.
 * @param ahora - Reloj de referencia.
 * @returns Las cifras de la banda.
 */
export function cifrasDeHoy(
  clases: readonly ClaseDeHoy[],
  cola: readonly FilaColaHoy[],
  socios: readonly SocioMembresia[],
  ahora: Date,
): CifrasDeHoy {
  const porVencer = socios.filter((socio) => {
    if (!socio.vigenteHasta) {
      return false;
    }

    const dias = diasHasta(socio.vigenteHasta, ahora);

    return dias !== null && dias >= 0 && dias <= DIAS_POR_VENCER;
  }).length;

  return {
    clases: clases.length,
    enCurso: clases.filter((clase) => clase.estado === 'en curso').length,
    porEmpezar: clases.filter((clase) => clase.estado === 'por empezar').length,
    pendientes: cola.length,
    porVencer,
  };
}
