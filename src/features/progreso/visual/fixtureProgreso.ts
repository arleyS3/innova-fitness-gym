import type { ProgresoPersonal } from '../domain/ProgresoRepository';

/**
 * Datos de referencia para la verificación visual contra Figma.
 *
 * No son datos de ejemplo de producto: reproducen el frame `236:380` para que
 * la comparación sea determinista. Solo los consume la ruta de desarrollo
 * `src/app/visual/...`, nunca el repositorio que usa la app en producción.
 *
 * Correspondencia con el frame, y sus dos desvíos conscientes:
 * - Peso inicial 76,9 y actual 72,4 reproducen el globo `72.4 KG` y el pill `-5.8%`.
 * - La meta es 68 para que el gráfico rotule `META 68 KG`, como el frame.
 * - El frame no reconcilia 68 con su anillo `META −8 KG`; el anillo calcula
 *   `−8,9 KG` a partir de esos mismos valores.
 * - Las sesiones cierran antes de la hora fijada en la captura (2026-06-15).
 */
export const FIXTURE_PROGRESO: ProgresoPersonal = {
  medicionesPeso: [
    { id: 'medicion-2026-01', pesoKg: 76.9, medidoEn: '2026-01-08T13:00:00Z' },
    { id: 'medicion-2026-02', pesoKg: 76.2, medidoEn: '2026-02-08T13:00:00Z' },
    { id: 'medicion-2026-03', pesoKg: 75.4, medidoEn: '2026-03-08T13:00:00Z' },
    { id: 'medicion-2026-04', pesoKg: 74.6, medidoEn: '2026-04-08T13:00:00Z' },
    { id: 'medicion-2026-05', pesoKg: 73.4, medidoEn: '2026-05-08T13:00:00Z' },
    { id: 'medicion-2026-06', pesoKg: 72.4, medidoEn: '2026-06-08T13:00:00Z' },
  ],
  primeraMedicionPeso: { id: 'medicion-2026-01', pesoKg: 76.9, medidoEn: '2026-01-08T13:00:00Z' },
  metaPesoKg: 68,
  objetivoPeso: 'bajar',
  tallaCm: 172,
  perfilCreadoEn: '2025-10-15T12:00:00Z',
  objetivoSemanal: 4,
  metaSemanalDesde: '2026-06-15',
  sesionesSemana: [
    { inicio: '2026-06-15T08:00:00Z', fin: '2026-06-15T08:45:00Z', asistio: true },
    { inicio: '2026-06-15T09:00:00Z', fin: '2026-06-15T09:50:00Z', asistio: true },
    { inicio: '2026-06-15T10:00:00Z', fin: '2026-06-15T10:40:00Z', asistio: true },
    { inicio: '2026-06-15T11:00:00Z', fin: '2026-06-15T11:30:00Z', asistio: false },
  ],
};
