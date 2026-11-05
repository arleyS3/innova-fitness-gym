import type { Asistencia } from '@/features/asistencia/domain/Asistencia';
import type { Usuario } from '@/features/autenticacion/domain/Usuario';
import type { Membresia } from '@/features/membresia';
import type { Notificacion } from '@/features/notificaciones';
import type { Reserva } from '@/features/reservas/domain/Reserva';

const HORA_MS = 60 * 60 * 1000;
const DIA_MS = 24 * HORA_MS;

/** Inicios de las 24 asistencias: dos por semana en las primeras seis y una después. */
const INICIOS_ASISTENCIAS = [
  '2026-11-02T23:30:00.000Z',
  '2026-11-03T23:30:00.000Z',
  '2026-10-27T23:30:00.000Z',
  '2026-10-28T23:30:00.000Z',
  '2026-10-20T23:30:00.000Z',
  '2026-10-21T23:30:00.000Z',
  '2026-10-13T23:30:00.000Z',
  '2026-10-14T23:30:00.000Z',
  '2026-10-06T23:30:00.000Z',
  '2026-10-07T23:30:00.000Z',
  '2026-09-29T23:30:00.000Z',
  '2026-09-30T23:30:00.000Z',
  '2026-09-22T23:30:00.000Z',
  '2026-09-15T23:30:00.000Z',
  '2026-09-08T23:30:00.000Z',
  '2026-09-01T23:30:00.000Z',
  '2026-08-25T23:30:00.000Z',
  '2026-08-18T23:30:00.000Z',
  '2026-08-11T23:30:00.000Z',
  '2026-08-04T23:30:00.000Z',
  '2026-07-28T23:30:00.000Z',
  '2026-07-21T23:30:00.000Z',
  '2026-07-14T23:30:00.000Z',
  '2026-07-07T23:30:00.000Z',
] as const;

const ASISTENCIAS = crearAsistencias();
const RESERVAS = crearReservas(ASISTENCIAS);

/**
 * Datos de referencia para la verificación visual del perfil contra el frame
 * `28:1131`, con el reloj fijado en `2026-11-04T15:36:00Z` (miércoles 10:36 en
 * America/Lima).
 *
 * Correspondencia con el frame:
 * - `Valeria Morales` es el nombre visible y la membresía `Pro` alimenta tanto
 *   el subtítulo como el nivel tier (`Pro`).
 * - Las 24 asistencias se reparten en 18 semanas consecutivas, de modo que
 *   `useResumenInicio()` calcula una racha de 18.
 * - Hay 26 reservas pasadas y no canceladas (24 asistidas y 2 ausencias), así
 *   que la asistencia real redondea 92 %. Se agregan una reserva cancelada y
 *   una futura que no deben entrar en el cálculo.
 *
 * Desvíos conscientes respecto del frame:
 * - El plan se llama `Pro`, así que el subtítulo resuelve
 *   `Socio Pro • Sede Central`; el frame escribe `Socio Innova Pro • Sede Central`.
 * - No hay foto de perfil: el avatar y el encabezado muestran las iniciales,
 *   como el resto de los fixtures visuales. El frame muestra una foto.
 */
export const FIXTURE_PERFIL = {
  usuario: {
    identificador: 'socio-visual',
    correoElectronico: 'valeria@innova.local',
    nombreVisible: 'Valeria Morales',
  } satisfies Usuario,
  avatar: null,
  membresia: {
    id: 'membresia-visual',
    userId: 'socio-visual',
    planId: 'plan-pro',
    fechaInicio: '2026-10-06',
    fechaFin: '2026-11-05',
    precio: 149,
    moneda: 'PEN',
    condiciones: {
      nombre: 'Pro',
      beneficios: ['Acceso libre al gimnasio', 'Clases grupales incluidas'],
      periodoMeses: 1,
    },
    estado: 'activa',
    diasRestantes: 1,
  } satisfies Membresia,
  asistencias: ASISTENCIAS,
  reservas: RESERVAS,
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
} as const;

/** Construye las asistencias del fixture a partir de sus inicios. */
function crearAsistencias(): Asistencia[] {
  return INICIOS_ASISTENCIAS.map((inicio, indice) => ({
    reservaId: `reserva-asistida-${indice}`,
    nombreClase: 'Cross Training',
    inicio,
    fin: new Date(Date.parse(inicio) + HORA_MS).toISOString(),
    registradaEn: inicio,
  }));
}

/** Construye las reservas: las asistidas, dos ausencias, una cancelada y una futura. */
function crearReservas(asistencias: Asistencia[]): Reserva[] {
  return [
    ...asistencias.map(crearReservaDeAsistencia),
    crearReserva('reserva-sin-asistencia-oct', '2026-10-15T23:30:00.000Z'),
    crearReserva('reserva-sin-asistencia-sep', '2026-09-10T23:30:00.000Z'),
    {
      ...crearReserva('reserva-cancelada', '2026-10-22T23:30:00.000Z'),
      estado: 'cancelada_temprana',
      canceladaEn: '2026-10-20T12:00:00.000Z',
    },
    crearReserva('reserva-futura', '2026-11-05T23:30:00.000Z'),
  ];
}

/** Convierte una asistencia en la reserva que la originó. */
function crearReservaDeAsistencia(asistencia: Asistencia): Reserva {
  return {
    id: asistencia.reservaId,
    sesionId: `sesion-${asistencia.reservaId}`,
    estado: 'reservada',
    creadaEn: new Date(Date.parse(asistencia.registradaEn) - 2 * DIA_MS).toISOString(),
    canceladaEn: null,
    inicio: asistencia.inicio,
    fin: asistencia.fin,
    cupo: 12,
    nombreClase: asistencia.nombreClase,
  };
}

/** Crea una reserva vigente que empieza en `inicio`. */
function crearReserva(id: string, inicio: string): Reserva {
  return {
    id,
    sesionId: `sesion-${id}`,
    estado: 'reservada',
    creadaEn: new Date(Date.parse(inicio) - 2 * DIA_MS).toISOString(),
    canceladaEn: null,
    inicio,
    fin: new Date(Date.parse(inicio) + HORA_MS).toISOString(),
    cupo: 12,
    nombreClase: 'Cross Training',
  };
}
