import { DIAS_POR_VENCER, claveFechaLima, diasHasta } from './hoy';
import type { SocioMembresia } from './SocioMembresia';

/**
 * Reglas de la renovación de un socio en la pantalla de Membresías.
 *
 * La acción, el aviso y el período se resuelven con el estado que devuelve
 * `listar_socios_membresia()` y con el calendario de America/Lima, el mismo que usa la base para
 * cobrar: el último día cubierto que expone la RPC es el punto de partida real de la renovación.
 */

const MS_POR_DIA = 24 * 60 * 60 * 1000;

/** Meses abreviados del calendario, en español; se usan en la vista previa. */
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];

type PartesFecha = {
  anio: number;
  mes: number;
  dia: number;
};

/** Acción de membresía que ofrece la fila de un socio. */
export type AccionMembresiaSocio = {
  /** Caso que resuelve la acción; decide el icono. */
  tipo: 'activar' | 'renovar' | 'reactivar';
  /** Rótulo visible y accesible de la acción. */
  etiqueta: 'Activar membresía' | 'Renovar' | 'Reactivar';
};

/** Aviso de vencimiento próximo de una membresía vigente. */
export type AvisoVencimiento = {
  /** Días de calendario de Lima que faltan; `0` es hoy mismo. */
  dias: number;
  /** Texto del aviso, por ejemplo «Vence en 3 días». */
  texto: string;
};

/** Período que cubriría el próximo cobro. */
export type PeriodoProximo = {
  /** Primer día cubierto, en formato ISO corto. */
  inicio: string;
  /** Último día cubierto, en formato ISO corto, tal como lo calcularía la base. */
  fin: string;
  /** Días cubiertos contando el primero y el último. */
  dias: number;
  /** De dónde arranca el período: la cobertura actual o el día de hoy. */
  motivo: 'renovacion' | 'hoy';
};

/** Último día del mes calendario, contando el bisiesto. */
function ultimoDiaDelMes(anio: number, mes: number): number {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

/** Lee una fecha corta de la base en sus partes de calendario, sin pasar por zonas horarias. */
function partesFecha(fecha: string): PartesFecha | null {
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha);

  if (!coincidencia) {
    return null;
  }

  const anio = Number(coincidencia[1]);
  const mes = Number(coincidencia[2]);
  const dia = Number(coincidencia[3]);

  if (mes < 1 || mes > 12 || dia < 1 || dia > ultimoDiaDelMes(anio, mes)) {
    return null;
  }

  return { anio, mes, dia };
}

/** Día calendario en ISO corto, para comparar y publicar. */
function claveFecha({ anio, mes, dia }: PartesFecha): string {
  return `${anio.toString().padStart(4, '0')}-${mes.toString().padStart(2, '0')}-${dia
    .toString()
    .padStart(2, '0')}`;
}

/** Suma días de calendario, sin horas: el día siguiente de un vencimiento. */
function sumarDias(fecha: PartesFecha, dias: number): PartesFecha {
  const instante = new Date(Date.UTC(fecha.anio, fecha.mes - 1, fecha.dia + dias));

  return {
    anio: instante.getUTCFullYear(),
    mes: instante.getUTCMonth() + 1,
    dia: instante.getUTCDate(),
  };
}

/**
 * Suma meses de calendario con el recorte de Postgres.
 *
 * `date + make_interval(months => n)` conserva el día y lo recorta al último del mes destino:
 * el 31 de enero más un mes es el 28 de febrero, y el 29 de febrero más doce meses es el 28 de
 * febrero del año siguiente. La vista previa tiene que dar la misma fecha que va a guardar la RPC.
 */
function sumarMeses(fecha: PartesFecha, meses: number): PartesFecha {
  const total = fecha.anio * 12 + (fecha.mes - 1) + meses;
  const anio = Math.floor(total / 12);
  const mes = (total % 12) + 1;

  return { anio, mes, dia: Math.min(fecha.dia, ultimoDiaDelMes(anio, mes)) };
}

/** Días entre dos fechas de calendario, contando el primero y el último. */
function diasInclusivos(desde: PartesFecha, hasta: PartesFecha): number {
  const diferencia =
    Date.UTC(hasta.anio, hasta.mes - 1, hasta.dia) - Date.UTC(desde.anio, desde.mes - 1, desde.dia);

  return Math.round(diferencia / MS_POR_DIA) + 1;
}

/** Texto del aviso según los días que faltan. */
function textoDeAviso(dias: number): string {
  if (dias === 0) {
    return 'Vence hoy';
  }

  return dias === 1 ? 'Vence mañana' : `Vence en ${dias} días`;
}

/**
 * Rótulo de la acción de membresía según el estado real del socio.
 *
 * Renovar no se restringe por días restantes: con la membresía vigente se puede renovar el primer
 * día del período, y el servidor encadena el período nuevo al último día cubierto.
 *
 * @param socio - Socio con el estado y el último día cubierto que expone la RPC.
 * @param ahora - Reloj de referencia; por defecto, este momento.
 * @returns La acción con su rótulo: activar sin membresía, renovar vigente y reactivar vencida.
 */
export function accionMembresiaSocio(
  socio: SocioMembresia,
  ahora: Date = new Date(),
): AccionMembresiaSocio {
  if (socio.estado === 'sin membresía' || socio.vigenteHasta === null) {
    return { tipo: 'activar', etiqueta: 'Activar membresía' };
  }

  const dias = diasHasta(socio.vigenteHasta, ahora);
  // El reloj de Lima decide antes que el estado leído: una página vieja no debe rotular como
  // renovación algo que ya venció.
  const vencida = dias === null ? socio.estado === 'vencida' : dias < 0;

  return vencida
    ? { tipo: 'reactivar', etiqueta: 'Reactivar' }
    : { tipo: 'renovar', etiqueta: 'Renovar' };
}

/**
 * Aviso de vencimiento próximo, dentro de la ventana que ya usa la mesa de trabajo.
 *
 * @param socio - Socio con su estado de membresía.
 * @param ahora - Reloj de referencia; por defecto, este momento.
 * @returns El aviso, o `null` cuando falta más de la ventana o la membresía ya venció.
 */
export function avisoVencimiento(
  socio: SocioMembresia,
  ahora: Date = new Date(),
): AvisoVencimiento | null {
  if (socio.vigenteHasta === null) {
    return null;
  }

  const dias = diasHasta(socio.vigenteHasta, ahora);

  if (dias === null || dias < 0 || dias > DIAS_POR_VENCER) {
    return null;
  }

  return { dias, texto: textoDeAviso(dias) };
}

/**
 * Período que cobraría un plan sobre la cobertura real del socio.
 *
 * Replica el cálculo de `registrar_membresia_y_pago`: el inicio es el día siguiente al último
 * cubierto —o hoy si ya venció— y el fin suma los meses del plan con el recorte de mes calendario
 * de Postgres. La RPC cobra los dos extremos, así que los días cubiertos los cuentan a ambos.
 *
 * @param socio - Socio con el último día cubierto que expone la RPC.
 * @param periodoMeses - Meses del plan que se va a cobrar.
 * @param ahora - Reloj de referencia; por defecto, este momento.
 * @returns El período proyectado, con los días cubiertos contando el primero y el último.
 * @throws {RangeError} Cuando los meses del plan no son un entero de al menos uno.
 */
export function periodoProximo(
  socio: SocioMembresia,
  periodoMeses: number,
  ahora: Date = new Date(),
): PeriodoProximo {
  if (!Number.isInteger(periodoMeses) || periodoMeses < 1) {
    throw new RangeError('El período del plan debe ser de al menos un mes.');
  }

  const hoy = partesFecha(claveFechaLima(ahora));

  if (hoy === null) {
    throw new RangeError('No se pudo leer el día de Lima de la fecha de referencia.');
  }

  const ultimoCubierto = socio.vigenteHasta === null ? null : partesFecha(socio.vigenteHasta);
  // La RPC arranca en `greatest(hoy, max(fecha_fin) + 1)`: el día siguiente al último cubierto
  // solo manda cuando todavía está por delante; una membresía vencida se cobra desde hoy.
  const diaSiguiente = ultimoCubierto === null ? null : sumarDias(ultimoCubierto, 1);
  const inicio =
    diaSiguiente !== null && claveFecha(diaSiguiente) > claveFecha(hoy) ? diaSiguiente : hoy;
  const fin = sumarMeses(inicio, periodoMeses);

  return {
    inicio: claveFecha(inicio),
    fin: claveFecha(fin),
    dias: diasInclusivos(inicio, fin),
    motivo: claveFecha(inicio) === claveFecha(hoy) ? 'hoy' : 'renovacion',
  };
}

/**
 * Escribe una fecha corta en palabras, para la vista previa del diálogo.
 *
 * @param fecha - Fecha en formato ISO corto.
 * @returns El día, el mes abreviado y el año, por ejemplo «21 nov 2026»; el texto tal cual si no
 * es una fecha corta, para que un dato inesperado del servidor no rompa el diálogo.
 */
export function fechaEnPalabras(fecha: string): string {
  const partes = partesFecha(fecha);

  if (partes === null) {
    return fecha;
  }

  return `${partes.dia} ${MESES[partes.mes - 1]} ${partes.anio}`;
}
