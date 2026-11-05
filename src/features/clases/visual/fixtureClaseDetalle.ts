import type { SesionClase } from '@/features/clases/domain/Clase';
import type { DetalleSesion } from '@/features/inicio/domain/DetalleSesion';
import type { Usuario } from '@/features/autenticacion/domain/Usuario';
import type { Reserva } from '@/features/reservas/domain/Reserva';

/**
 * Datos de referencia para la verificación visual del detalle contra el frame
 * `89:3233`, con el reloj fijado en `2026-11-04T15:36:00Z`.
 *
 * La sesión cae el mismo día del reloj (18:30 a 19:20 en America/Lima) para que
 * el detalle de una sesión futura siga siendo visible.
 */
export const SESION_VISUAL_DETALLE = '3f1e1a10-0000-4000-8000-000000000001';

export const FIXTURE_CLASE_DETALLE = {
  usuario: {
    identificador: 'socio-visual',
    correoElectronico: 'socia@innova.local',
    nombreVisible: 'Ana Torres',
  } satisfies Usuario,
  avatar: null,
  sesion: {
    id: SESION_VISUAL_DETALLE,
    claseId: 'clase-cross',
    inicio: '2026-11-04T23:30:00.000Z',
    fin: '2026-11-05T00:20:00.000Z',
    cupo: 4,
    clase: {
      id: 'clase-cross',
      codigo: 'CROSS',
      nombre: 'HIIT y metabólico',
      descripcion:
        'Circuitos guiados que alternan fuerza funcional y cardio. Ideal para mejorar resistencia, acelerar el metabolismo y superar tu marca personal.',
      intensidad: 'alta',
      kcalEstimadas: 450,
    },
  } satisfies SesionClase,
  detalle: { instructor: 'Mateo', sala: 'Sala A' } satisfies DetalleSesion,
  reservas: [] satisfies Reserva[],
} as const;
