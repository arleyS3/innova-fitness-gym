import type { DetalleSesion } from '@/features/inicio/domain/DetalleSesion';

import type { IntensidadClase, SesionClase } from './Clase';
import { formatearSesionEnLima } from './filtrarSesionesPorFecha.ts';

const ETIQUETAS_INTENSIDAD: Record<IntensidadClase, string> = {
  alta: 'ALTA INTENSIDAD',
  baja: 'BAJA INTENSIDAD',
  media: 'MEDIA INTENSIDAD',
};

/** Datos listos para la tarjeta del catálogo de clases. */
export type PresentacionSesion = {
  nombre: string;
  sala: string | null;
  etiquetaIntensidad: string | null;
  kcal: string | null;
  horario: string;
  coach: string | null;
  cupos: string;
  reservada: boolean;
  puedeReservar: boolean;
};

/**
 * Traduce una sesión a lo que muestra la tarjeta del catálogo.
 *
 * Los cupos son el máximo configurado de la sesión: RLS no expone las reservas
 * de otras personas, así que la app no puede afirmar cuántas plazas quedan.
 */
export function presentarSesionCatalogo(params: {
  sesion: SesionClase;
  detalle: DetalleSesion | null;
  reservada: boolean;
}): PresentacionSesion {
  const { sesion, detalle, reservada } = params;
  const horario = formatearSesionEnLima(sesion.inicio, sesion.fin);
  const tramo = horario.horario.replace(/\s*–\s*/u, ' - ');

  return {
    nombre: sesion.clase.nombre.toLocaleUpperCase('es-PE'),
    sala: detalle?.sala ?? null,
    etiquetaIntensidad: sesion.clase.intensidad
      ? ETIQUETAS_INTENSIDAD[sesion.clase.intensidad]
      : null,
    kcal: sesion.clase.kcalEstimadas ? `${sesion.clase.kcalEstimadas} kcal` : null,
    horario: horario.duracionMinutos > 0 ? `${tramo} (${horario.duracionMinutos} min)` : tramo,
    coach: detalle?.instructor ? `Coach ${detalle.instructor}` : null,
    cupos: sesion.cupo === 1 ? '1 cupo' : `${sesion.cupo} cupos`,
    reservada,
    puedeReservar: !reservada,
  };
}
