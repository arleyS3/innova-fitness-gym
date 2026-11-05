import type { Usuario } from '@/features/autenticacion/domain/Usuario';
import type { SesionClase } from '@/features/clases/domain/Clase';
import type { DetalleSesion } from '@/features/inicio/domain/DetalleSesion';

import type { Reserva } from '../domain/Reserva';

export const SESION_VISUAL_MIS_CLASES = '3f1e1a10-0000-4000-8000-000000000004';
export const SESION_VISUAL_HISTORIAL = '3f1e1a10-0000-4000-8000-000000000005';

const CLASE_HIIT: SesionClase['clase'] = {
  id: 'clase-hiit',
  codigo: 'CROSS',
  nombre: 'HIIT y metabólico',
  descripcion: 'Circuitos guiados que alternan fuerza funcional y cardio.',
  intensidad: 'alta',
  kcalEstimadas: 450,
};

const CLASE_SPINNING: SesionClase['clase'] = {
  id: 'clase-spinning',
  codigo: 'SPINNING',
  nombre: 'Spinning',
  descripcion: 'Trabajo cardiovascular en bicicleta fija.',
  intensidad: 'media',
  kcalEstimadas: 380,
};

/**
 * Datos de referencia de Mis Clases contra el frame `108:93`.
 *
 * La reserva próxima reproduce el `JUE 08 OCT · 19:00 – 19:50` del frame con
 * Sala A y Coach Mateo. El 8 de octubre de 2026 ya es pasado respecto del reloj
 * fijado (`2026-11-04T15:36:00Z`), así que el fixture usa el siguiente 8 de
 * octubre que cae jueves, 2037: el año no se muestra en la tarjeta y la reserva
 * sigue siendo próxima para el reloj de la verificación.
 *
 * El historial conserva una reserva cancelada a tiempo para ejercitar la
 * variante compacta sin acciones. Las sesiones del catálogo permiten resolver
 * el código de la clase y, con él, la portada de la tarjeta.
 */
export const FIXTURE_MIS_CLASES = {
  usuario: {
    identificador: 'socio-visual',
    correoElectronico: 'valeria@innova.local',
    nombreVisible: 'Valeria Ramos',
  } satisfies Usuario,
  reservas: [
    {
      id: 'reserva-visual-proxima',
      sesionId: SESION_VISUAL_MIS_CLASES,
      estado: 'reservada',
      creadaEn: '2026-11-01T12:00:00.000Z',
      canceladaEn: null,
      inicio: '2037-10-09T00:00:00.000Z',
      fin: '2037-10-09T00:50:00.000Z',
      cupo: 12,
      nombreClase: 'HIIT y metabólico',
    },
    {
      id: 'reserva-visual-historial',
      sesionId: SESION_VISUAL_HISTORIAL,
      estado: 'cancelada_temprana',
      creadaEn: '2026-10-20T12:00:00.000Z',
      canceladaEn: '2026-10-27T18:00:00.000Z',
      inicio: '2026-10-28T23:00:00.000Z',
      fin: '2026-10-28T23:50:00.000Z',
      cupo: 12,
      nombreClase: 'Spinning',
    },
  ] satisfies Reserva[],
  sesiones: [
    {
      id: SESION_VISUAL_MIS_CLASES,
      claseId: CLASE_HIIT.id,
      inicio: '2037-10-09T00:00:00.000Z',
      fin: '2037-10-09T00:50:00.000Z',
      cupo: 12,
      clase: CLASE_HIIT,
    },
    {
      id: SESION_VISUAL_HISTORIAL,
      claseId: CLASE_SPINNING.id,
      inicio: '2026-10-28T23:00:00.000Z',
      fin: '2026-10-28T23:50:00.000Z',
      cupo: 12,
      clase: CLASE_SPINNING,
    },
  ] satisfies SesionClase[],
  detalles: new Map<string, DetalleSesion>([
    [SESION_VISUAL_MIS_CLASES, { instructor: 'Mateo', sala: 'Sala A' }],
    [SESION_VISUAL_HISTORIAL, { instructor: 'Diego', sala: 'Sala Funcional' }],
  ]),
  politicaCancelacion: 2,
};
