import * as Calendar from 'expo-calendar';

/** Datos mínimos de una sesión reservada para crear su evento de calendario. */
export type SesionCalendario = {
  /** Inicio de la sesión en ISO 8601, o `null` si no está disponible. */
  inicio: string | null;
  /** Fin de la sesión en ISO 8601, o `null` si no está disponible. */
  fin: string | null;
  /** Clase reservada; se usa su nombre como título del evento. */
  clase: { nombre: string };
  /** Sala donde se dicta la clase, si se conoce. */
  sala?: string | null;
  /** Nombre visible de la persona instructora, si se conoce. */
  instructor?: string | null;
};

/** Resultado esperado de intentar agregar una sesión al calendario del dispositivo. */
export type ResultadoAgregarCalendario =
  'agregado' | 'sin-permiso' | 'sin-calendario' | 'no-disponible';

/** Error tipado para los fallos inesperados de la API de calendario. */
export class ErrorCalendario extends Error {
  readonly codigo: ResultadoAgregarCalendario;

  constructor(codigo: ResultadoAgregarCalendario, mensaje: string) {
    super(mensaje);
    this.name = 'ErrorCalendario';
    this.codigo = codigo;
  }
}

/**
 * Agrega una sesión reservada al calendario del dispositivo.
 *
 * Pide permiso, elige un calendario editable y crea el evento con el nombre de
 * la clase, la sala y la persona instructora. Los casos esperados se devuelven
 * como resultado; los fallos inesperados se informan con `ErrorCalendario`.
 *
 * @param sesion - Sesión reservada que se quiere agendar.
 * @returns Resultado de la operación.
 */
export async function agregarClaseAlCalendario(
  sesion: SesionCalendario,
): Promise<ResultadoAgregarCalendario> {
  if (!sesion.inicio || !sesion.fin) {
    return 'no-disponible';
  }

  const inicio = new Date(sesion.inicio);
  const fin = new Date(sesion.fin);

  if (Number.isNaN(inicio.getTime()) || Number.isNaN(fin.getTime())) {
    return 'no-disponible';
  }

  try {
    const permiso = await Calendar.requestCalendarPermissions();

    if (!permiso.granted) {
      return 'sin-permiso';
    }

    const calendarios = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);
    const esEditable = (calendario: Calendar.ExpoCalendar) => calendario.allowsModifications;
    const destino =
      calendarios.find((calendario) => esEditable(calendario) && calendario.isPrimary === true) ??
      calendarios.find(esEditable);

    if (!destino) {
      return 'sin-calendario';
    }

    await destino.createEvent({
      endDate: fin,
      location: sesion.sala ?? undefined,
      notes: sesion.instructor ? `Coach ${sesion.instructor} · Innova Fitness` : 'Innova Fitness',
      startDate: inicio,
      title: `Innova Fitness · ${sesion.clase.nombre}`,
    });

    return 'agregado';
  } catch {
    throw new ErrorCalendario('no-disponible', 'No se pudo agregar la clase al calendario.');
  }
}
