import type { Asistencia } from '@/features/asistencia/domain/Asistencia';
import type { DetalleSesion } from '../domain/DetalleSesion';
import type { Reserva } from '@/features/reservas/domain/Reserva';
import type { Usuario } from '@/features/autenticacion/domain/Usuario';
import type { Membresia } from '@/features/membresia';
import type { Notificacion } from '@/features/notificaciones';

/**
 * Datos de referencia para la verificación visual del inicio contra el frame
 * `28:986`.
 *
 * No son datos de producto: reproducen las cifras del frame con el reloj fijado
 * en `2026-11-04T15:36:00Z` (miércoles 10:36 en America/Lima) para que la
 * captura sea determinista. Solo los consume el harness `visual/`.
 *
 * Desvíos conscientes respecto del frame:
 * - La membresía declara estado `activa` con vencimiento 30/10/2026, como el
 *   frame, aunque esa fecha ya pasó respecto del reloj fijado.
 * - Se siembran 12 asistencias dentro de noviembre para reproducir la cifra del
 *   frame; el mes recién empieza en el reloj fijado.
 * - No hay foto de perfil: el encabezado muestra las iniciales.
 */
export const FIXTURE_INICIO = {
  usuario: {
    identificador: 'socio-visual',
    correoElectronico: 'socia@innova.local',
    nombreVisible: 'Ana Torres',
  } satisfies Usuario,
  avatar: null,
  membresia: {
    id: 'membresia-visual',
    userId: 'socio-visual',
    planId: 'plan-visual',
    fechaInicio: '2026-09-30',
    fechaFin: '2026-10-30',
    precio: 149,
    moneda: 'PEN',
    condiciones: {
      nombre: 'PLAN MENSUAL',
      beneficios: ['Acceso libre al gimnasio'],
      periodoMeses: 1,
    },
    estado: 'activa',
    diasRestantes: 5,
  } satisfies Membresia,
  notificaciones: [
    {
      id: 'notificacion-visual',
      userId: 'socio-visual',
      titulo: 'Tu membresía está por vencer',
      mensaje: 'Renová tu plan para seguir entrenando.',
      tipo: 'membresia',
      leida: false,
      createdAt: '2026-11-03T23:00:00.000Z',
    },
  ] satisfies Notificacion[],
  asistencias: [
    ...crearAsistenciasDelMes(),
    crearAsistencia('asistencia-oct-20', '2026-10-20T23:00:00.000Z'),
    crearAsistencia('asistencia-oct-13', '2026-10-13T23:00:00.000Z'),
  ] satisfies Asistencia[],
  reservas: [
    crearReserva({
      id: 'reserva-visual-proxima',
      sesionId: 'sesion-visual-proxima',
      inicio: '2026-11-05T23:30:00.000Z',
      fin: '2026-11-06T00:30:00.000Z',
    }),
    crearReserva({
      id: 'reserva-visual-segunda',
      sesionId: 'sesion-visual-segunda',
      inicio: '2026-11-06T23:30:00.000Z',
      fin: '2026-11-07T00:30:00.000Z',
    }),
  ] satisfies Reserva[],
  detalle: { instructor: 'Diego', sala: 'Sala Funcional' } satisfies DetalleSesion,
} as const;

/** Doce asistencias repartidas en los primeros días de noviembre. */
function crearAsistenciasDelMes(): Asistencia[] {
  const dias = ['2026-11-01', '2026-11-02', '2026-11-03'];
  const horas = ['13:00:00', '15:00:00', '17:00:00', '23:00:00'];

  return dias.flatMap((dia, indiceDia) =>
    horas.map((hora, indiceHora) =>
      crearAsistencia(
        `asistencia-${indiceDia}-${indiceHora}`,
        new Date(`${dia}T${hora}.000Z`).toISOString(),
      ),
    ),
  );
}

function crearAsistencia(reservaId: string, inicio: string): Asistencia {
  return {
    reservaId,
    nombreClase: 'Cross Training',
    inicio,
    fin: new Date(Date.parse(inicio) + 60 * 60 * 1000).toISOString(),
    registradaEn: inicio,
  };
}

function crearReserva(params: {
  id: string;
  sesionId: string;
  inicio: string;
  fin: string;
}): Reserva {
  return {
    id: params.id,
    sesionId: params.sesionId,
    estado: 'reservada',
    creadaEn: '2026-11-01T12:00:00.000Z',
    canceladaEn: null,
    inicio: params.inicio,
    fin: params.fin,
    cupo: 12,
    nombreClase: 'Cross Training',
  };
}
