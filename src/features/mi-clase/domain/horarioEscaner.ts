import type { SesionDelCoach } from './MiClase';

/** Estado del escáner del coach para la sesión elegida, según el reloj del dispositivo. */
export type EstadoEscaner =
  { tipo: 'sin_sesion' } | { tipo: 'por_comenzar'; esperaMs: number } | { tipo: 'abierto' };

/** Máximo que acepta `setTimeout`, en milisegundos (unas 24,8 jornadas). */
export const ESPERA_MAXIMA_MS = 2_147_483_647;

/**
 * Decide si el escáner puede marcar asistencia en la sesión elegida.
 *
 * La asistencia se habilita a la hora de inicio y no se cierra cuando la clase termina: el coach
 * puede seguir escaneando mientras la pantalla esté abierta. Es una decisión pura, sin cámara ni
 * reloj real, para poder probarla; el servidor vuelve a decidir lo mismo con su propio reloj, así
 * que un dispositivo adelantado solo logra un rechazo del servidor.
 *
 * @param sesion - Sesión elegida, o `null` cuando todavía no hay ninguna.
 * @param ahora - Instante actual del dispositivo.
 * @returns Si el escáner está abierto o cuánto falta para que se abra.
 */
export function resolverEscaner(
  sesion: Pick<SesionDelCoach, 'inicio'> | null,
  ahora: Date,
): EstadoEscaner {
  if (sesion === null) {
    return { tipo: 'sin_sesion' };
  }

  const esperaMs = Date.parse(sesion.inicio) - ahora.getTime();

  if (esperaMs > 0) {
    return { tipo: 'por_comenzar', esperaMs };
  }

  return { tipo: 'abierto' };
}

/**
 * Calcula el retardo con el que la pantalla reevalúa el escáner.
 *
 * El temporizador cae justo pasado el inicio y se corta en el máximo que admite `setTimeout`,
 * que es menor que la espera de una clase con muchos días de anticipación.
 *
 * @param esperaMs - Tiempo restante hasta el inicio de la clase.
 * @returns El retardo en milisegundos, dentro de los límites de `setTimeout`.
 */
export function demoraReevaluacion(esperaMs: number): number {
  return Math.min(Math.max(esperaMs, 0) + 1, ESPERA_MAXIMA_MS);
}
