import type { SesionClase } from '@/features/clases/domain/Clase';
import type { DetalleSesion } from '@/features/inicio/domain/DetalleSesion';
import type { Usuario } from '@/features/autenticacion/domain/Usuario';

/**
 * Datos de referencia para la verificación visual de la confirmación contra el
 * frame `89:3313`.
 *
 * La sesión reproduce el `JUE 08 OCT · 19:00 – 19:50` del frame; la pantalla no
 * consulta Supabase en el harness, así que la fecha pasada no afecta la captura.
 * La política de cancelación es la que muestra el frame: 2 horas.
 */
export const SESION_VISUAL_CONFIRMADA = '3f1e1a10-0000-4000-8000-000000000002';

export const FIXTURE_RESERVA_CONFIRMADA = {
  usuario: {
    identificador: 'socio-visual',
    correoElectronico: 'valeria@innova.local',
    nombreVisible: 'Valeria Ramos',
  } satisfies Usuario,
  avatar: null,
  sesion: {
    id: SESION_VISUAL_CONFIRMADA,
    claseId: 'clase-hiit',
    inicio: '2026-10-09T00:00:00.000Z',
    fin: '2026-10-09T00:50:00.000Z',
    cupo: 12,
    clase: {
      id: 'clase-hiit',
      codigo: 'CROSS',
      nombre: 'HIIT y metabólico',
      descripcion: 'Circuitos guiados que alternan fuerza funcional y cardio.',
      intensidad: 'alta',
      kcalEstimadas: 450,
    },
  } satisfies SesionClase,
  detalle: { instructor: 'Mateo', sala: 'Sala A' } satisfies DetalleSesion,
  horasCancelacion: 2,
} as const;
