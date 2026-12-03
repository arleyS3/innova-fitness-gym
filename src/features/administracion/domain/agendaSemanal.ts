import { validarCuposExtra } from './abrirCupos.ts';
import type { SesionAgenda } from './agenda';
import { claveFechaLima } from './hoy.ts';

/**
 * Cálculos de la agenda semanal del panel.
 *
 * La semana se lee en el calendario de America/Lima, de lunes a domingo, y abarca desde el lunes
 * 00:00 hasta el lunes siguiente 00:00: el rango es semiabierto, así el domingo entero entra y la
 * semana próxima no se solapa. Todas las funciones reciben el reloj para probarlas sin esperar a
 * que cambie el día.
 */

const ZONA_HORARIA_GIMNASIO = 'America/Lima';

/** Lima se mantiene en UTC-5 todo el año, sin horario de verano. */
const DESFASE_LIMA_HORAS = 5;

const MS_POR_HORA = 60 * 60 * 1000;
const MS_POR_DIA = 24 * MS_POR_HORA;
const DIAS_DE_LA_SEMANA = 7;

/** Día de la semana en el orden en que lo dibuja la tabla. */
export type DiaSemanaAgenda = {
  /** Día calendario de Lima, en ISO corto (`AAAA-MM-DD`). */
  clave: string;
  /** Nombre corto con el número del día, por ejemplo «Lun 23». */
  etiqueta: string;
  /** Instante UTC en que empieza el día de Lima. */
  inicio: Date;
  /** Indica si es el día de hoy en Lima. */
  esHoy: boolean;
};

/** Semana visible de la agenda. */
export type SemanaAgenda = {
  /** Lunes 00:00 de Lima: primer instante incluido. */
  desde: Date;
  /** Lunes siguiente 00:00 de Lima: primer instante excluido. */
  hasta: Date;
  /** Rango escrito para la cabecera, por ejemplo «23 – 29 de noviembre». */
  etiqueta: string;
  /** Los siete días, del lunes al domingo. */
  dias: DiaSemanaAgenda[];
  /** Indica si es la semana que contiene el día de hoy en Lima. */
  esSemanaActual: boolean;
};

/** Día de la semana con sus sesiones; un día sin sesiones solo aparece si es hoy. */
export type GrupoDiaAgenda = {
  /** Día del grupo. */
  dia: DiaSemanaAgenda;
  /** Sesiones del día, de la más temprana a la más tarde. */
  sesiones: SesionAgenda[];
};

/** Estado de una sesión respecto del reloj, con el texto que muestra la tabla. */
export type EstadoSesionAgenda = 'Próxima' | 'En curso' | 'Finalizada';

const FORMATO_DIA = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  timeZone: ZONA_HORARIA_GIMNASIO,
  weekday: 'short',
});

const FORMATO_MES_CORTO = new Intl.DateTimeFormat('es-PE', {
  month: 'short',
  timeZone: ZONA_HORARIA_GIMNASIO,
});

const FORMATO_MES_LARGO = new Intl.DateTimeFormat('es-PE', {
  month: 'long',
  timeZone: ZONA_HORARIA_GIMNASIO,
});

const FORMATO_ANIO = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONA_HORARIA_GIMNASIO,
  year: 'numeric',
});

const FORMATO_HORA = new Intl.DateTimeFormat('es-PE', {
  hour: '2-digit',
  hourCycle: 'h23',
  minute: '2-digit',
  timeZone: ZONA_HORARIA_GIMNASIO,
});

type PartesDia = {
  anio: number;
  mes: number;
  dia: number;
};

/** Lee un día ISO corto como sus partes. */
function partesDeClave(clave: string): PartesDia {
  const [anio, mes, dia] = clave.split('-').map(Number);

  return { anio, mes, dia };
}

/** Día de la semana de una fecha ISO corta, con 0 para domingo. */
function diaDeLaSemana(partes: PartesDia): number {
  return new Date(Date.UTC(partes.anio, partes.mes - 1, partes.dia)).getUTCDay();
}

/** Instante UTC de la medianoche de Lima de un día calendario. */
function inicioDeDiaLima(partes: PartesDia): Date {
  return new Date(Date.UTC(partes.anio, partes.mes - 1, partes.dia, DESFASE_LIMA_HORAS));
}

/** Nombre del mes en minúscula y sin el punto de la abreviatura. */
function nombreDeMes(formato: Intl.DateTimeFormat, fecha: Date): string {
  return formato.format(fecha).replace(/\.$/, '').toLocaleLowerCase('es-PE');
}

/** Día de la semana con su número, con la inicial en mayúscula: «Lun 23». */
function etiquetaDeDia(inicio: Date): string {
  const texto = FORMATO_DIA.format(inicio).replace(/\.$/, '');

  return `${texto.charAt(0).toLocaleUpperCase('es-PE')}${texto.slice(1)}`;
}

/**
 * Escribe el rango de la semana para la cabecera.
 *
 * Dentro del mismo mes solo se nombra el mes una vez; al cruzar de mes se abrevian los dos, y al
 * cruzar de año se agregan los años para que la flecha no confunda dos semanas iguales.
 *
 * @param desde - Lunes de la semana.
 * @param hasta - Lunes siguiente.
 * @returns El rango, por ejemplo «23 – 29 de noviembre» o «30 nov – 6 dic».
 */
function etiquetaDeSemana(desde: Date, hasta: Date): string {
  const domingo = new Date(hasta.getTime() - MS_POR_DIA);
  const inicio = partesDeClave(claveFechaLima(desde));
  const fin = partesDeClave(claveFechaLima(domingo));

  if (inicio.anio === fin.anio && inicio.mes === fin.mes) {
    return `${inicio.dia} – ${fin.dia} de ${nombreDeMes(FORMATO_MES_LARGO, desde)}`;
  }

  const desdeCorto = `${inicio.dia} ${nombreDeMes(FORMATO_MES_CORTO, desde)}`;
  const hastaCorto = `${fin.dia} ${nombreDeMes(FORMATO_MES_CORTO, domingo)}`;

  if (inicio.anio === fin.anio) {
    return `${desdeCorto} – ${hastaCorto}`;
  }

  return `${desdeCorto} ${FORMATO_ANIO.format(desde)} – ${hastaCorto} ${FORMATO_ANIO.format(domingo)}`;
}

/** Lunes 00:00 de Lima de la semana a la que pertenece un instante. */
function lunesDe(ahora: Date): Date {
  const partes = partesDeClave(claveFechaLima(ahora));
  const desdeHoy = (diaDeLaSemana(partes) + 6) % DIAS_DE_LA_SEMANA;

  return new Date(inicioDeDiaLima(partes).getTime() - desdeHoy * MS_POR_DIA);
}

/** Arma la semana que empieza en el lunes indicado, con sus siete días. */
function construirSemana(lunes: Date, ahora: Date): SemanaAgenda {
  const claveDeHoy = claveFechaLima(ahora);
  const desde = new Date(lunes);
  const hasta = new Date(lunes.getTime() + DIAS_DE_LA_SEMANA * MS_POR_DIA);
  const dias: DiaSemanaAgenda[] = [];

  for (let indice = 0; indice < DIAS_DE_LA_SEMANA; indice += 1) {
    const inicio = new Date(desde.getTime() + indice * MS_POR_DIA);
    const clave = claveFechaLima(inicio);

    dias.push({
      clave,
      etiqueta: etiquetaDeDia(inicio),
      inicio,
      esHoy: clave === claveDeHoy,
    });
  }

  return {
    desde,
    hasta,
    etiqueta: etiquetaDeSemana(desde, hasta),
    dias,
    esSemanaActual: desde.getTime() === lunesDe(ahora).getTime(),
  };
}

/**
 * Semana de Lima a la que pertenece un instante.
 *
 * @param ahora - Reloj de referencia.
 * @returns La semana del lunes al domingo que contiene ese instante en Lima.
 */
export function semanaDeLima(ahora: Date): SemanaAgenda {
  return construirSemana(lunesDe(ahora), ahora);
}

/**
 * Mueve la semana visible la cantidad de semanas pedida.
 *
 * @param semana - Semana de partida.
 * @param semanas - Semanas a mover; negativo va al pasado.
 * @param ahora - Reloj de referencia, para marcar el día de hoy y la semana actual.
 * @returns La semana desplazada.
 */
export function desplazarSemana(semana: SemanaAgenda, semanas: number, ahora: Date): SemanaAgenda {
  return construirSemana(
    new Date(semana.desde.getTime() + semanas * DIAS_DE_LA_SEMANA * MS_POR_DIA),
    ahora,
  );
}

/**
 * Agrupa las sesiones por día de Lima, en orden y con los días vacíos omitidos.
 *
 * La excepción es el día de hoy de la semana actual: su grupo siempre existe, aunque no tenga
 * sesiones, para que la pantalla pueda decir que hoy no hay nada programado.
 *
 * @param sesiones - Sesiones de la semana, en cualquier orden.
 * @param semana - Semana visible.
 * @returns Los grupos del lunes al domingo.
 */
export function agruparPorDia(sesiones: SesionAgenda[], semana: SemanaAgenda): GrupoDiaAgenda[] {
  const porDia = new Map<string, SesionAgenda[]>();

  for (const sesion of sesiones) {
    const clave = claveFechaLima(new Date(sesion.inicio));
    const lista = porDia.get(clave) ?? [];

    lista.push(sesion);
    porDia.set(clave, lista);
  }

  const grupos: GrupoDiaAgenda[] = [];

  for (const dia of semana.dias) {
    const lista = porDia.get(dia.clave) ?? [];

    if (lista.length === 0 && !dia.esHoy) {
      continue;
    }

    grupos.push({
      dia,
      sesiones: [...lista].sort(
        (una, otra) => new Date(una.inicio).getTime() - new Date(otra.inicio).getTime(),
      ),
    });
  }

  return grupos;
}

/**
 * Estado de una sesión respecto del reloj.
 *
 * @param sesion - Sesión a clasificar.
 * @param ahora - Reloj de referencia.
 * @returns «Próxima», «En curso» o «Finalizada».
 */
export function estadoSesion(sesion: SesionAgenda, ahora: Date): EstadoSesionAgenda {
  const inicio = new Date(sesion.inicio).getTime();
  const fin = new Date(sesion.fin).getTime();
  const instante = ahora.getTime();

  if (instante < inicio) {
    return 'Próxima';
  }

  return instante < fin ? 'En curso' : 'Finalizada';
}

/**
 * Indica si la sesión todavía admite acciones.
 *
 * Editar, abrir cupos y cancelar se ofrecen solo mientras la sesión no terminó: la tabla de la
 * semana muestra los días pasados, y una sesión pasada no se toca desde acá.
 *
 * @param sesion - Sesión a evaluar.
 * @param ahora - Reloj de referencia.
 * @returns `true` si la sesión todavía no terminó.
 */
export function admiteAcciones(sesion: SesionAgenda, ahora: Date): boolean {
  return estadoSesion(sesion, ahora) !== 'Finalizada';
}

/**
 * Hora de inicio en el reloj de Lima, en formato `HH:MM`.
 *
 * @param inicio - Inicio de la sesión en ISO.
 * @returns La hora de Lima.
 */
export function horaLima(inicio: string): string {
  return FORMATO_HORA.format(new Date(inicio));
}

/**
 * Escribe la capacidad como total de la sesión.
 *
 * @param cupo - Cupo total.
 * @returns «1 cupo» o «18 cupos».
 */
export function textoCupos(cupo: number): string {
  return cupo === 1 ? '1 cupo' : `${cupo} cupos`;
}

/**
 * Suma en vivo los cupos extra que se están escribiendo.
 *
 * Reutiliza la validación que después exige el servidor: mientras el monto no se pueda enviar, el
 * formulario no muestra un total.
 *
 * @param actual - Cupo actual de la sesión.
 * @param extraCrudo - Lo que se escribió en «Cupos extra», tal cual.
 * @returns El cupo final, o `null` si el monto todavía no es válido.
 */
export function sumaCupos(actual: number, extraCrudo: string): number | null {
  const validacion = validarCuposExtra(extraCrudo);

  return validacion.valido ? actual + validacion.cuposExtra : null;
}
