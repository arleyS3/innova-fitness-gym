/** Una medición de peso autodeclarada por la persona titular. */
export type MedicionPeso = {
  pesoKg: number;
  medidoEn: string;
};

/** Sesión de clase que la persona titular ya completó. */
export type SesionCompletada = {
  inicio: string;
  fin: string;
};

/** Punto de la serie de peso usada por la gráfica. */
export type PuntoPeso = {
  fecha: string;
  pesoKg: number;
};

/** Estados de la serie de peso: sin datos, un solo punto o evolución real. */
export type EstadoSeriePeso = 'sin-registros' | 'unico-registro' | 'con-evolucion';

/** Serie de peso lista para presentación, con los datos faltantes explícitos. */
export type SeriePeso = {
  estado: EstadoSeriePeso;
  puntos: PuntoPeso[];
  pesoActualKg: number | null;
  metaPesoKg: number | null;
  variacionKg: number | null;
  mensaje: string | null;
  mensajeMeta: string | null;
};

/** Cumplimiento de la meta semanal de sesiones. */
export type CumplimientoSemanal = {
  estado: 'sin-meta' | 'sin-objetivo' | 'sin-registros' | 'con-avance' | 'cumplida';
  objetivo: number | null;
  cumplidas: number;
  detalle: string;
};

/** Tiempo entrenando acumulado a partir de las sesiones completadas. */
export type TiempoEntrenando = {
  estado: 'sin-registros' | 'con-registros';
  minutos: number;
  detalle: string;
};

/** Resumen semanal consultado desde las reservas del titular. */
export type ResumenSemanal = {
  objetivo: number | null;
  asistidas: number;
  registradas: number;
};

/** Reserva de la semana en curso con su marca de asistencia. */
export type SesionSemana = {
  inicio: string;
  fin: string;
  asistio: boolean;
};

const MENSAJE_SIN_PESO = 'Todavía no registraste tu peso.';
const MENSAJE_PESO_UNICO = 'Con una sola medición todavía no se puede mostrar una tendencia.';
const MENSAJE_SIN_META_PESO = 'Todavía no definiste tu meta de peso.';
const MENSAJE_SIN_META_SEMANAL = 'Todavía no definiste tu meta semanal.';
const MENSAJE_RITMO_SIN_META = 'Sin meta de peso definida.';
const MENSAJE_SIN_OBJETIVO = 'Tu meta de esta semana es de 0 sesiones.';
const MENSAJE_SIN_REGISTROS_SEMANA = 'Todavía no completaste sesiones esta semana.';
const MENSAJE_SIN_TIEMPO = 'Todavía no hay sesiones completadas para calcular tu tiempo.';

/** Formatea un peso con coma decimal, como se lee en el gimnasio. */
export function formatearPesoKg(valor: number): string {
  return `${valor.toFixed(1).replace('.', ',')} kg`;
}

/**
 * Fecha corta en el calendario de America/Lima.
 * El eje y los mensajes no deben depender de la zona horaria del dispositivo.
 */
export function formatearFechaCorta(iso: string): string {
  const enLima = new Date(Date.parse(iso) - DESFASE_LIMA_MS);
  const dia = String(enLima.getUTCDate()).padStart(2, '0');
  const mes = String(enLima.getUTCMonth() + 1).padStart(2, '0');

  return `${dia}/${mes}`;
}

/** America/Lima se mantiene en UTC-5 todo el año, sin horario de verano. */
const DESFASE_LIMA_MS = 5 * 60 * 60 * 1000;

/** Redondea a un decimal para no arrastrar el error de punto flotante a la interfaz. */
function redondearUnDecimal(valor: number): number {
  return Math.round(valor * 10) / 10;
}

/** Ordena mediciones por fecha de medición sin mutar la entrada. */
function ordenarPorFecha(mediciones: MedicionPeso[]): MedicionPeso[] {
  return [...mediciones].sort((a, b) => Date.parse(a.medidoEn) - Date.parse(b.medidoEn));
}

/**
 * Construye la serie de peso del titular.
 * Una sola medición no genera tendencia ni variación: se informa el dato faltante.
 */
export function construirSeriePeso(
  mediciones: MedicionPeso[],
  metaPesoKg: number | null,
): SeriePeso {
  const ordenadas = ordenarPorFecha(mediciones);
  const puntos = ordenadas.map((medicion) => ({
    fecha: medicion.medidoEn,
    pesoKg: medicion.pesoKg,
  }));
  const mensajeMeta = metaPesoKg === null ? MENSAJE_SIN_META_PESO : null;

  if (puntos.length === 0) {
    return {
      estado: 'sin-registros',
      puntos,
      pesoActualKg: null,
      metaPesoKg,
      variacionKg: null,
      mensaje: MENSAJE_SIN_PESO,
      mensajeMeta,
    };
  }

  const pesoActualKg = puntos[puntos.length - 1].pesoKg;

  if (puntos.length === 1) {
    return {
      estado: 'unico-registro',
      puntos,
      pesoActualKg,
      metaPesoKg,
      variacionKg: null,
      mensaje: MENSAJE_PESO_UNICO,
      mensajeMeta,
    };
  }

  return {
    estado: 'con-evolucion',
    puntos,
    pesoActualKg,
    metaPesoKg,
    variacionKg: redondearUnDecimal(pesoActualKg - puntos[0].pesoKg),
    mensaje: null,
    mensajeMeta,
  };
}

/**
 * Calcula el cumplimiento de la meta semanal de sesiones.
 * Sin meta o sin reservas se informa el dato faltante en lugar de un porcentaje inventado.
 */
export function calcularCumplimientoSemanal(resumen: ResumenSemanal): CumplimientoSemanal {
  const { objetivo, asistidas, registradas } = resumen;

  if (objetivo === null) {
    return {
      estado: 'sin-meta',
      objetivo: null,
      cumplidas: asistidas,
      detalle: MENSAJE_SIN_META_SEMANAL,
    };
  }

  if (objetivo <= 0) {
    return {
      estado: 'sin-objetivo',
      objetivo,
      cumplidas: 0,
      detalle: MENSAJE_SIN_OBJETIVO,
    };
  }

  if (registradas <= 0) {
    return {
      estado: 'sin-registros',
      objetivo,
      cumplidas: asistidas,
      detalle: MENSAJE_SIN_REGISTROS_SEMANA,
    };
  }

  if (asistidas >= objetivo) {
    return {
      estado: 'cumplida',
      objetivo,
      cumplidas: objetivo,
      detalle: `Meta de ${objetivo} sesiones alcanzada.`,
    };
  }

  return {
    estado: 'con-avance',
    objetivo,
    cumplidas: asistidas,
    detalle: `${asistidas} de ${objetivo} sesiones`,
  };
}

/**
 * Porcentaje de la meta solo cuando hay avance real medido contra una meta positiva.
 * Sin meta o sin sesiones completadas devuelve null para no inventar un porcentaje.
 */
export function porcentajeCumplimiento(cumplimiento: CumplimientoSemanal): number | null {
  if (cumplimiento.objetivo === null || cumplimiento.objetivo <= 0) {
    return null;
  }

  if (cumplimiento.estado !== 'con-avance' && cumplimiento.estado !== 'cumplida') {
    return null;
  }

  return Math.round((cumplimiento.cumplidas / cumplimiento.objetivo) * 100);
}

/**
 * Resume las sesiones de la semana que ya terminaron.
 * Una reserva futura todavía no es cumplimiento ni ausencia: no se cuenta.
 */
export function resumirSemana(
  objetivo: number | null,
  sesiones: SesionSemana[],
  ahora: Date = new Date(),
): ResumenSemanal {
  const terminadas = sesiones.filter((sesion) => Date.parse(sesion.fin) <= ahora.getTime());

  return {
    objetivo,
    asistidas: terminadas.filter((sesion) => sesion.asistio).length,
    registradas: terminadas.length,
  };
}

/**
 * Devuelve las sesiones asistidas que ya terminaron, para no contar como
 * entrenamiento una clase que todavía está en curso.
 */
export function sesionesCompletadas(
  sesiones: SesionSemana[],
  ahora: Date = new Date(),
): SesionCompletada[] {
  return sesiones
    .filter((sesion) => sesion.asistio && Date.parse(sesion.fin) <= ahora.getTime())
    .map((sesion) => ({ inicio: sesion.inicio, fin: sesion.fin }));
}

/**
 * Devuelve el lunes 00:00 de America/Lima de la semana en curso, en ISO/UTC.
 * La semana del gimnasio empieza el lunes y nunca se calcula en la zona del dispositivo.
 */
export function inicioSemanaLima(ahora: Date = new Date()): string {
  const enLima = new Date(ahora.getTime() - DESFASE_LIMA_MS);
  const diasDesdeLunes = (enLima.getUTCDay() + 6) % 7;

  return new Date(
    Date.UTC(
      enLima.getUTCFullYear(),
      enLima.getUTCMonth(),
      enLima.getUTCDate() - diasDesdeLunes,
      5,
    ),
  ).toISOString();
}

/** Convierte minutos en una etiqueta legible, sin inventar segundos. */
export function formatearMinutos(minutos: number): string {
  const total = Math.round(minutos);

  if (total < 60) {
    return `${total} min`;
  }

  const horas = Math.floor(total / 60);
  const resto = total % 60;

  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}

/**
 * Suma la duración de las sesiones completadas.
 * Las duraciones inválidas se descartan para no inflar el total.
 */
export function calcularTiempoEntrenando(sesiones: SesionCompletada[]): TiempoEntrenando {
  const minutos = sesiones.reduce((total, sesion) => {
    const duracion = (Date.parse(sesion.fin) - Date.parse(sesion.inicio)) / 60000;

    return duracion > 0 ? total + duracion : total;
  }, 0);

  if (minutos <= 0) {
    return { estado: 'sin-registros', minutos: 0, detalle: MENSAJE_SIN_TIEMPO };
  }

  const redondeado = Math.round(minutos);

  return { estado: 'con-registros', minutos: redondeado, detalle: formatearMinutos(redondeado) };
}

/** Un semestre de referencia para la recta de ritmo recomendado. */
const HORIZONTE_SEMESTRE_MS = 182 * 24 * 60 * 60 * 1000;

/** Días de referencia para convertir antigüedad en meses. */
const DIAS_POR_MES = 30;

/** Marcas del eje vertical de peso. */
const TICKS_EJE = 4;

const MESES_CORTOS = [
  'ENE',
  'FEB',
  'MAR',
  'ABR',
  'MAY',
  'JUN',
  'JUL',
  'AGO',
  'SEP',
  'OCT',
  'NOV',
  'DIC',
];

/** Tendencia porcentual del peso dentro de la ventana mostrada. */
export type TendenciaPeso = {
  porcentaje: number | null;
  direccion: 'baja' | 'sube' | 'igual';
  etiqueta: string | null;
};

/** Evaluación del ritmo de peso contra la recta que va de la primera medición a la meta. */
export type RitmoPeso = {
  estado: 'sin-meta' | 'sin-mediciones' | 'en-camino' | 'a-revisar';
  detalle: string;
  etiqueta: string | null;
};

/** Antigüedad del socio y su nivel de constancia derivado. */
export type AntiguedadEntrenando = {
  meses: number;
  etiqueta: string;
  nivel: 'Pro' | 'Medio' | 'Inicial';
  nivelEtiqueta: string;
  tieneRegistro: boolean;
};

/** Avance del peso hacia la meta declarada. */
export type ObjetivoPeso = {
  estado: 'sin-meta' | 'sin-mediciones' | 'en-meta' | 'en-progreso';
  recorridoKg: number | null;
  objetivoKg: number | null;
  progreso: number;
  etiquetaRecorrido: string | null;
  etiquetaMeta: string | null;
};

/** Marcas del eje de peso para la gráfica. */
export type EscalaPeso = {
  minimo: number;
  maximo: number;
  ticks: number[];
};

/**
 * Primer día de la ventana semestral en America/Lima: seis meses contando el actual.
 * La ventana y las etiquetas del eje salen de la misma regla.
 */
export function inicioVentanaSemestral(ahora: Date = new Date()): string {
  const enLima = new Date(ahora.getTime() - DESFASE_LIMA_MS);

  return new Date(Date.UTC(enLima.getUTCFullYear(), enLima.getUTCMonth() - 5, 1, 5)).toISOString();
}

/** Etiquetas de mes de la ventana semestral, de la más antigua a la actual. */
export function mesesDeVentana(ahora: Date = new Date()): string[] {
  const enLima = new Date(ahora.getTime() - DESFASE_LIMA_MS);
  const meses: string[] = [];

  for (let retroceso = 5; retroceso >= 0; retroceso -= 1) {
    const fecha = new Date(Date.UTC(enLima.getUTCFullYear(), enLima.getUTCMonth() - retroceso, 1));
    meses.push(MESES_CORTOS[fecha.getUTCMonth()]);
  }

  return meses;
}

/**
 * Tendencia porcentual entre el extremo inicial y el final de la serie.
 * Con menos de dos mediciones no hay tendencia y se devuelve sin etiqueta.
 */
export function calcularTendencia(puntos: PuntoPeso[]): TendenciaPeso {
  if (puntos.length < 2) {
    return { porcentaje: null, direccion: 'igual', etiqueta: null };
  }

  const inicial = puntos[0].pesoKg;
  const final = puntos[puntos.length - 1].pesoKg;
  const porcentaje = redondearUnDecimal(((final - inicial) / inicial) * 100);
  const direccion = porcentaje < 0 ? 'baja' : porcentaje > 0 ? 'sube' : 'igual';
  const signo = porcentaje > 0 ? '+' : '';

  return {
    porcentaje,
    direccion,
    etiqueta: `${signo}${porcentaje.toFixed(1).replace('.', ',')} %`,
  };
}

/**
 * Combina la primera medición histórica con la ventana del gráfico.
 * El objetivo y el ritmo necesitan la referencia inicial aunque haya quedado
 * fuera de la ventana semestral; la medición repetida no se duplica.
 */
export function combinarPuntosHistoricos(
  primera: PuntoPeso | null,
  ventana: PuntoPeso[],
): PuntoPeso[] {
  if (primera === null) {
    return ventana;
  }

  if (ventana.some((punto) => punto.fecha === primera.fecha)) {
    return ventana;
  }

  return [primera, ...ventana];
}

/** Marcas del eje de peso: piso en la meta cuando existe y cuatro marcas parejas. */
export function calcularEscalaPeso(valores: number[], metaPesoKg: number | null): EscalaPeso {
  const referencias = metaPesoKg === null ? valores : [...valores, metaPesoKg];
  const minimo = Math.floor(Math.min(...referencias));
  const maximo = Math.ceil(Math.max(...referencias));

  if (maximo === minimo) {
    return { minimo, maximo, ticks: [minimo] };
  }

  const paso = (maximo - minimo) / (TICKS_EJE - 1);
  const ticks = Array.from({ length: TICKS_EJE }, (_, indice) =>
    Math.round(minimo + paso * indice),
  );

  return { minimo, maximo, ticks: [...new Set(ticks)] };
}

/**
 * Compara el peso actual con la recta que va de la primera medición a la meta
 * repartida en un semestre. Sin meta o sin mediciones no se afirma ritmo alguno.
 */
export function evaluarRitmo(params: {
  puntos: PuntoPeso[];
  metaPesoKg: number | null;
  ahora: Date;
}): RitmoPeso {
  const { puntos, metaPesoKg, ahora } = params;

  if (metaPesoKg === null) {
    return { estado: 'sin-meta', detalle: MENSAJE_RITMO_SIN_META, etiqueta: null };
  }

  const inicial = puntos[0];

  if (!inicial) {
    return {
      estado: 'sin-mediciones',
      detalle: 'Todavía no hay mediciones para comparar tu ritmo.',
      etiqueta: null,
    };
  }

  const actual = puntos[puntos.length - 1].pesoKg;
  const objetivo = metaPesoKg - inicial.pesoKg;

  if (objetivo === 0) {
    const enMeta = redondearUnDecimal(actual) === redondearUnDecimal(metaPesoKg);

    return enMeta
      ? { estado: 'en-camino', detalle: 'Ya estás en tu meta de peso.', etiqueta: 'EN CAMINO' }
      : { estado: 'a-revisar', detalle: 'Tu peso se alejó de la meta.', etiqueta: 'A REVISAR' };
  }

  const desdeMs = Date.parse(inicial.fecha);
  const fraccion = Math.min(Math.max((ahora.getTime() - desdeMs) / HORIZONTE_SEMESTRE_MS, 0), 1);
  const esperado = inicial.pesoKg + objetivo * fraccion;
  const alcanzado = objetivo < 0 ? actual <= esperado : actual >= esperado;

  if (alcanzado) {
    return { estado: 'en-camino', detalle: 'Ritmo recomendado alcanzado', etiqueta: 'EN CAMINO' };
  }

  return {
    estado: 'a-revisar',
    detalle: objetivo < 0 ? 'Por encima del ritmo recomendado' : 'Por debajo del ritmo recomendado',
    etiqueta: 'A REVISAR',
  };
}

/** Antigüedad desde el alta del socio, con el nivel de constancia asociado. */
export function calcularAntiguedad(
  creadoEn: string | null,
  ahora: Date = new Date(),
): AntiguedadEntrenando {
  if (creadoEn === null) {
    return {
      meses: 0,
      etiqueta: 'SIN REGISTRO',
      nivel: 'Inicial',
      nivelEtiqueta: 'Sin registro de alta',
      tieneRegistro: false,
    };
  }

  const dias = Math.max(
    Math.floor((ahora.getTime() - Date.parse(creadoEn)) / (24 * 60 * 60 * 1000)),
    0,
  );
  const meses = Math.floor(dias / DIAS_POR_MES);
  const etiqueta =
    meses >= 1
      ? `${meses} ${meses === 1 ? 'MES' : 'MESES'}`
      : `${dias} ${dias === 1 ? 'DÍA' : 'DÍAS'}`;
  const nivel = meses >= 6 ? 'Pro' : meses >= 3 ? 'Medio' : 'Inicial';

  return {
    meses,
    etiqueta,
    nivel,
    nivelEtiqueta: `Constancia nivel ${nivel}`,
    tieneRegistro: true,
  };
}

/** Kilos sin decimales cuando el valor es entero, para no mostrar "8,0". */
function formatearKilos(valor: number): string {
  return Math.abs(valor).toFixed(1).replace('.', ',').replace(',0', '');
}

/** Recorrido de peso y avance hacia la meta declarada. */
export function calcularObjetivoPeso(params: {
  puntos: PuntoPeso[];
  metaPesoKg: number | null;
}): ObjetivoPeso {
  const { puntos, metaPesoKg } = params;

  if (metaPesoKg === null) {
    return {
      estado: 'sin-meta',
      recorridoKg: null,
      objetivoKg: null,
      progreso: 0,
      etiquetaRecorrido: null,
      etiquetaMeta: null,
    };
  }

  const objetivoAbsoluto = `META ${formatearKilos(metaPesoKg)} KG`;
  const inicial = puntos[0];

  if (!inicial) {
    return {
      estado: 'sin-mediciones',
      recorridoKg: null,
      objetivoKg: null,
      progreso: 0,
      etiquetaRecorrido: null,
      etiquetaMeta: objetivoAbsoluto,
    };
  }

  const actual = puntos[puntos.length - 1].pesoKg;
  const recorridoKg = redondearUnDecimal(inicial.pesoKg - actual);
  const objetivoKg = redondearUnDecimal(inicial.pesoKg - metaPesoKg);
  const etiquetaMeta = `META ${objetivoKg > 0 ? '−' : objetivoKg < 0 ? '+' : '±'}${formatearKilos(objetivoKg)} KG`;

  if (objetivoKg === 0) {
    const sinMovimiento = redondearUnDecimal(recorridoKg) === 0;

    return {
      estado: sinMovimiento ? 'en-meta' : 'en-progreso',
      recorridoKg,
      objetivoKg,
      progreso: sinMovimiento ? 1 : 0,
      etiquetaRecorrido: '0',
      etiquetaMeta,
    };
  }

  const progreso = Math.min(Math.max(recorridoKg / objetivoKg, 0), 1);
  const etiquetaRecorrido =
    recorridoKg === 0 ? '0' : `${recorridoKg > 0 ? '−' : '+'}${formatearKilos(recorridoKg)}`;

  return {
    estado: progreso >= 1 ? 'en-meta' : 'en-progreso',
    recorridoKg,
    objetivoKg,
    progreso,
    etiquetaRecorrido,
    etiquetaMeta,
  };
}
