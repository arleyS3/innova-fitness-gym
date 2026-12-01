import type { TipoNotificacion } from '../../notificaciones/domain/Notificacion.ts';

/**
 * Tipos de aviso que la cuenta puede encender o apagar.
 *
 * Es la misma lista que restringe `public.notificaciones.tipo` y
 * `public.preferencia_aviso.tipo`: si la base suma un tipo, esta lista se actualiza con ella.
 */
export const TIPOS_AVISO = [
  'membresia',
  'pago',
  'clase',
  'general',
  'promocion',
] as const satisfies readonly TipoNotificacion[];

/** Nombre legible de cada tipo de aviso, para las filas de interruptores. */
export const ETIQUETAS_AVISO: Record<TipoNotificacion, string> = {
  membresia: 'Membresía',
  pago: 'Pagos',
  clase: 'Clases',
  general: 'Avisos generales',
  promocion: 'Promociones',
};

/** Decisión de la cuenta sobre un tipo de aviso. */
export type PreferenciaAviso = {
  /** Tipo de aviso al que aplica la decisión. */
  tipo: TipoNotificacion;
  /** Indica si la cuenta quiere seguir recibiendo ese tipo. */
  activo: boolean;
};

/**
 * Preferencias de una cuenta que nunca abrió Configuración de cuenta.
 *
 * La ausencia de fila en `public.preferencia_aviso` significa «activo», así que sin filas todos
 * los avisos llegan.
 */
export const PREFERENCIAS_AVISO_POR_DEFECTO: readonly PreferenciaAviso[] = TIPOS_AVISO.map(
  (tipo) => ({ tipo, activo: true }),
);

/**
 * Une las filas guardadas con los avisos que vienen encendidos por defecto.
 *
 * @param filas - Filas de `public.preferencia_aviso` de la cuenta; puede estar vacía.
 * @returns Una preferencia por tipo conocido, en el orden de `TIPOS_AVISO`.
 */
export function preferenciasDesdeFilas(
  filas: readonly { tipo: string; activo: boolean }[],
): PreferenciaAviso[] {
  return PREFERENCIAS_AVISO_POR_DEFECTO.map((preferencia) => {
    const fila = filas.find(
      (candidata) => candidata.tipo === preferencia.tipo && typeof candidata.activo === 'boolean',
    );

    return { tipo: preferencia.tipo, activo: fila ? fila.activo : preferencia.activo };
  });
}

/**
 * Invierte un aviso sin mutar la lista recibida.
 *
 * @param preferencias - Preferencias actuales.
 * @param tipo - Tipo que la persona acaba de tocar.
 * @returns Las preferencias con ese tipo invertido.
 */
export function alternarPreferencia(
  preferencias: readonly PreferenciaAviso[],
  tipo: TipoNotificacion,
): PreferenciaAviso[] {
  return preferencias.map((preferencia) =>
    preferencia.tipo === tipo ? { tipo, activo: !preferencia.activo } : preferencia,
  );
}

/**
 * Lista los tipos que la cuenta apagó.
 *
 * @param preferencias - Preferencias actuales.
 * @returns Los tipos con `activo` en `false`, en el orden recibido.
 */
export function tiposSilenciados(preferencias: readonly PreferenciaAviso[]): TipoNotificacion[] {
  return preferencias
    .filter((preferencia) => !preferencia.activo)
    .map((preferencia) => preferencia.tipo);
}

/**
 * Quita de la lista los avisos de los tipos que la cuenta apagó.
 *
 * Límite conocido del MVP: la base sigue generando la fila del aviso; lo que cambia es que la
 * cuenta deja de verla en la app. Push, SMS y correo quedan fuera de alcance.
 *
 * @param avisos - Avisos recibidos, en el orden en que se quieren mostrar.
 * @param preferencias - Preferencias de la cuenta.
 * @returns Los avisos cuyo tipo sigue activo, en el mismo orden.
 */
export function filtrarAvisosSilenciados<T extends { tipo: string }>(
  avisos: readonly T[],
  preferencias: readonly PreferenciaAviso[],
): T[] {
  const silenciados = new Set<string>(tiposSilenciados(preferencias));

  return avisos.filter((aviso) => !silenciados.has(aviso.tipo));
}
