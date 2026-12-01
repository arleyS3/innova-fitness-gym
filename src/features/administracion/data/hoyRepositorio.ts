import type { SupabaseClient } from '@supabase/supabase-js';

import type { SocioMembresia } from '../domain/SocioMembresia';
import {
  cifrasDeHoy,
  clasesDeHoy,
  colaDeHoy,
  fechaDeHoy,
  inicioDelDiaLima,
  type CifrasDeHoy,
  type ClaseDeHoy,
  type FilaColaHoy,
} from '../domain/hoy.ts';
import { SupabaseAgendaRepository } from './SupabaseAgendaRepository.ts';
import { SupabaseSocioRepository } from './SupabaseSocioRepository.ts';

/** Lo que la mesa de trabajo muestra de un día. */
export type TableroHoy = {
  /** Fecha de la cabecera, por ejemplo «Miércoles 25 de noviembre». */
  fecha: string;
  /** Clases de hoy, de la más temprana a la más tarde. */
  clases: ClaseDeHoy[];
  /** Membresías que piden mostrador hoy. */
  cola: FilaColaHoy[];
  /** Cifras de la banda de estado. */
  cifras: CifrasDeHoy;
  /**
   * Motivo por el que la cola no se pudo leer, o `null`.
   *
   * La cola depende de la capacidad de cobrar membresías y las clases no: si esa lectura falla,
   * el día se sigue mostrando con la agenda y el bloque de la cola avisa por qué está vacío.
   */
  errorCola: string | null;
};

/** Lectura de socios resuelta a un resultado, para no perder las clases si falla. */
type LecturaSocios = {
  socios: SocioMembresia[];
  error: string | null;
};

/**
 * Arma la mesa de trabajo del día con las lecturas que ya tiene el panel.
 *
 * No agrega consultas nuevas: usa la agenda del panel desde el comienzo del día de Lima y la
 * lista de socios del mostrador, y el resto lo calcula el dominio. Por eso una cifra que no
 * tenga lectura —los inscritos por sesión, por ejemplo— no se inventa acá.
 *
 * @param cliente - Cliente de Supabase de la sesión.
 * @param ahora - Reloj de referencia del día que se quiere ver.
 * @returns Las clases, la cola y las cifras del día.
 */
export async function cargarTableroHoy(cliente: SupabaseClient, ahora: Date): Promise<TableroHoy> {
  const agenda = new SupabaseAgendaRepository(cliente).listarProximas(inicioDelDiaLima(ahora));
  const socios: Promise<LecturaSocios> = new SupabaseSocioRepository(cliente)
    .listar()
    .then((filas) => ({ socios: filas, error: null }))
    .catch((fallo: unknown) => ({
      socios: [],
      error: fallo instanceof Error ? fallo.message : 'No se pudo leer la cola de mostrador',
    }));

  const [sesiones, lecturaSocios] = await Promise.all([agenda, socios]);
  const clases = clasesDeHoy(sesiones, ahora);
  const cola = lecturaSocios.error ? [] : colaDeHoy(lecturaSocios.socios, ahora);

  return {
    fecha: fechaDeHoy(ahora),
    clases,
    cola,
    cifras: cifrasDeHoy(clases, cola, lecturaSocios.socios, ahora),
    errorCola: lecturaSocios.error,
  };
}
