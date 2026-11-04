import type { DetalleSesion } from '@/features/inicio/domain/DetalleSesion';
import type { Reserva } from '@/features/reservas/domain/Reserva';
import type { Usuario } from '@/features/autenticacion/domain/Usuario';

/**
 * Datos de referencia para la verificación visual de la cancelación contra el
 * frame `189:913`.
 *
 * La reserva reproduce el `Jueves, 8 de octubre de 2026 · 19:00–19:50 · Sala A ·
 * Coach Mateo` del frame. La pantalla no consulta Supabase en el harness.
 */
export const RESERVA_VISUAL_CANCELAR = '2b7c8d90-0000-4000-8000-000000000003';
export const SESION_VISUAL_CANCELAR = '2b7c8d90-0000-4000-8000-000000000004';

export const FIXTURE_CANCELAR_RESERVA = {
  usuario: {
    identificador: 'socio-visual',
    correoElectronico: 'valeria@innova.local',
    nombreVisible: 'Valeria Ramos',
  } satisfies Usuario,
  avatar: null,
  reservas: [
    {
      id: RESERVA_VISUAL_CANCELAR,
      sesionId: SESION_VISUAL_CANCELAR,
      estado: 'reservada',
      creadaEn: '2026-10-01T12:00:00.000Z',
      canceladaEn: null,
      inicio: '2026-10-09T00:00:00.000Z',
      fin: '2026-10-09T00:50:00.000Z',
      cupo: 12,
      nombreClase: 'HIIT y metabólico',
    },
  ] satisfies Reserva[],
  detalle: { instructor: 'Mateo', sala: 'Sala A' } satisfies DetalleSesion,
} as const;
