import type { SesionClase } from '@/features/clases/domain/Clase';
import type { DetalleSesion } from '@/features/inicio/domain/DetalleSesion';
import type { Usuario } from '@/features/autenticacion/domain/Usuario';
import type { Reserva } from '@/features/reservas/domain/Reserva';

/**
 * Datos de referencia para la verificación visual del catálogo contra el frame
 * `28:843`, con el reloj fijado en `2026-11-04T15:36:00Z` (miércoles 10:36 en
 * America/Lima): las dos sesiones caen ese mismo día, así que el filtro `HOY`
 * muestra las dos tarjetas como en el frame.
 *
 * Desvíos conscientes respecto del frame:
 * - Los cupos son el máximo configurado, no plazas libres: la app no puede leer
 *   las reservas de otras personas.
 * - No hay foto de perfil en el encabezado.
 */
export const CLAVE_SESION_VISUAL_CROSS = 'sesion-visual-cross';
export const CLAVE_SESION_VISUAL_SPINNING = 'sesion-visual-spinning';

export const FIXTURE_CLASES = {
  usuario: {
    identificador: 'socio-visual',
    correoElectronico: 'socia@innova.local',
    nombreVisible: 'Ana Torres',
  } satisfies Usuario,
  avatar: null,
  sesiones: [
    {
      id: CLAVE_SESION_VISUAL_CROSS,
      claseId: 'clase-cross',
      inicio: '2026-11-04T23:30:00.000Z',
      fin: '2026-11-05T00:20:00.000Z',
      cupo: 12,
      clase: {
        id: 'clase-cross',
        codigo: 'CROSS',
        nombre: 'Cross Training',
        descripcion: 'Entrenamiento funcional de alta intensidad.',
        intensidad: 'alta',
        kcalEstimadas: 450,
      },
    },
    {
      id: CLAVE_SESION_VISUAL_SPINNING,
      claseId: 'clase-spinning',
      inicio: '2026-11-05T01:00:00.000Z',
      fin: '2026-11-05T01:45:00.000Z',
      cupo: 8,
      clase: {
        id: 'clase-spinning',
        codigo: 'SPINNING',
        nombre: 'Ciclismo de potencia',
        descripcion: 'Trabajo cardiovascular en bicicleta fija.',
        intensidad: 'alta',
        kcalEstimadas: 520,
      },
    },
  ] satisfies SesionClase[],
  detalles: new Map<string, DetalleSesion>([
    [CLAVE_SESION_VISUAL_CROSS, { instructor: 'Mateo', sala: 'Sala A' }],
    [CLAVE_SESION_VISUAL_SPINNING, { instructor: 'Camila', sala: 'Sala Ciclo' }],
  ]),
  reservas: [] satisfies Reserva[],
} as const;
