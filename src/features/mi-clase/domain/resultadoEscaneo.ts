import type { AsistenciaRegistrada } from './MiClase';

/** Mensaje exacto con el que la base avisa que la asistencia ya existía. */
export const MENSAJE_ASISTENCIA_DUPLICADA = 'La asistencia ya estaba registrada';

/** Mensaje del error genérico: el motivo concreto del servidor va en el detalle. */
const MENSAJE_RECHAZO = 'No se registró la asistencia';

/** Pedido que la pantalla entrega al aviso flotante compartido. */
export type AvisoEscaneo = {
  /** Tono del aviso: el éxito dibuja el check, el duplicado informa y el error alerta. */
  tono: 'exito' | 'info' | 'error';
  /** Resultado en lenguaje directo. */
  mensaje: string;
  /** Contexto del resultado, sin reemplazar al mensaje. */
  detalle: string;
};

/** Resultado del escaneo, ya clasificado para la pantalla. */
export type ResultadoEscaneo =
  | { tipo: 'registrado'; aviso: AvisoEscaneo }
  | { tipo: 'duplicado'; aviso: AvisoEscaneo }
  | { tipo: 'rechazado'; aviso: AvisoEscaneo };

/**
 * Traduce una asistencia registrada al aviso de éxito de la pantalla.
 *
 * El detalle conserva el socio y la procedencia que ya mostraba la tarjeta anterior, así el coach
 * puede confirmar a quién acaba de registrar sin abrir otra vista.
 *
 * @param asistencia - Socio y estado que devolvió el servidor.
 * @returns El resultado registrado con su aviso de éxito.
 */
export function resultadoDeAsistencia(asistencia: AsistenciaRegistrada): ResultadoEscaneo {
  const procedencia =
    asistencia.estado === 'con_reserva'
      ? 'El socio llegó con reserva.'
      : 'El socio entró por cupo disponible.';

  return {
    tipo: 'registrado',
    aviso: {
      detalle: `Socio ${asistencia.socioId.slice(0, 8)} · ${procedencia}`,
      mensaje: 'Asistencia registrada',
      tono: 'exito',
    },
  };
}

/**
 * Clasifica el rechazo del servidor sin adivinar por parecido.
 *
 * Sólo el mensaje exacto que emite `registrar_asistencia_por_pase` cuando la asistencia ya existe
 * se trata como duplicado neutral. Un pase consumido, vencido o desconocido sigue siendo un error
 * con su propio motivo, que es lo que el coach necesita corregir.
 *
 * @param mensaje - Mensaje de error que devolvió el servidor.
 * @returns El resultado duplicado o el rechazo con su aviso de error.
 */
export function resultadoDeRechazo(mensaje: string): ResultadoEscaneo {
  const motivo = mensaje.trim();

  if (motivo === MENSAJE_ASISTENCIA_DUPLICADA) {
    return {
      tipo: 'duplicado',
      aviso: {
        detalle: 'Ese pase ya se había usado en esta clase; no se registró una asistencia nueva.',
        mensaje: MENSAJE_ASISTENCIA_DUPLICADA,
        tono: 'info',
      },
    };
  }

  return {
    tipo: 'rechazado',
    aviso: {
      detalle: motivo || 'El servidor rechazó el pase sin dar un motivo.',
      mensaje: MENSAJE_RECHAZO,
      tono: 'error',
    },
  };
}
