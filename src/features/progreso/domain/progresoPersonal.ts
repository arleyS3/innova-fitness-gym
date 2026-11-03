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
  estado: 'sin-meta' | 'sin-registros' | 'con-avance' | 'cumplida';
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
const MENSAJE_SIN_REGISTROS_SEMANA = 'No tenés sesiones registradas esta semana.';
const MENSAJE_SIN_TIEMPO = 'Todavía no hay sesiones completadas para calcular tu tiempo.';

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

  if (objetivo === null || objetivo <= 0) {
    return {
      estado: 'sin-meta',
      objetivo: null,
      cumplidas: asistidas,
      detalle: MENSAJE_SIN_META_SEMANAL,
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
 * Resume las reservas de la semana en curso para el cumplimiento de la meta.
 * No filtra por fecha: el repositorio ya entrega la semana del gimnasio.
 */
export function resumirSemana(objetivo: number | null, sesiones: SesionSemana[]): ResumenSemanal {
  const asistidas = sesiones.filter((sesion) => sesion.asistio).length;

  return { objetivo, asistidas, registradas: sesiones.length };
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
