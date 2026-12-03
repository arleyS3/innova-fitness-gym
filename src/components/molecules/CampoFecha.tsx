import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
} from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import DateTimePicker, { type DateType } from 'react-native-ui-datepicker';

import { Boton } from '@/components/atoms/Boton';
import { colors, radii, spacing, typography } from '@/theme';

import { aFormatoLocal, desdeFormatoLocal, type TipoCampo } from './campoFecha';

type CampoFechaProps = {
  etiqueta: string;
  valor: string;
  alCambiar: (valor: string) => void;
  error?: string;
  tipo?: TipoCampo;
  min?: string;
  max?: string;
  deshabilitado?: boolean;
};

/** Los estilos que el selector de la librería acepta, sin depender de su tipo interno. */
type EstilosCalendario = NonNullable<ComponentProps<typeof DateTimePicker>['styles']>;

/**
 * Nodo de web que la prueba de tipos no conoce, pero el navegador sí dibuja.
 *
 * `contains` dice si el toque cayó dentro del ancla y `focus` devuelve el foco al disparador; los
 * dos existen en el nodo real y ninguno en los tipos de React Native.
 */
type NodoWeb = {
  contains?: (nodo: Node) => boolean;
  focus?: () => void;
};

/**
 * Lo que cambia entre una fecha y una hora.
 *
 * `ejemplo` es lo que se ve mientras el campo está vacío, `pista` lo que anuncia el lector al
 * llegar al disparador, y `panel`, `confirmar` y `limpiar` nombran lo que se abre y los dos
 * caminos de salida del panel. El nombre accesible del panel suma la etiqueta del campo —«Calendario
 * de Fecha»— porque el alta puede tener tres controles iguales en la misma pantalla.
 */
const MODELOS: Record<
  TipoCampo,
  { confirmar: string; ejemplo: string; limpiar: string; panel: string; pista: string }
> = {
  fecha: {
    confirmar: 'Confirmar la fecha',
    ejemplo: 'DD/MM/AAAA',
    limpiar: 'Limpiar la fecha',
    panel: 'Calendario',
    pista: 'Abre el calendario para elegir el día',
  },
  hora: {
    confirmar: 'Confirmar la hora',
    ejemplo: 'HH:MM',
    limpiar: 'Limpiar la hora',
    panel: 'Selector de hora',
    pista: 'Abre el selector de hora',
  },
};

/** Aviso de una hora que no existe: el dominio de la agenda valida el mismo rango. */
const HORA_IMPOSIBLE = 'Esa hora no existe';

/**
 * Nombres accesibles de los dos campos de teclado de la hora.
 *
 * El carrusel del selector se opera arrastrando, así que estos dos campos son el camino sin
 * puntero: se alcanzan con Tab, se anuncian con su nombre y escriben el mismo `HH:MM` que valida
 * el dominio.
 */
const CAMPO_HORA = 'Hora de la sesión';
const CAMPO_MINUTOS = 'Minutos de la sesión';

/** Completa una parte de la hora con el cero que el formato `HH:MM` pide. */
const dosDigitos = (valor: string) => valor.padStart(2, '0');

/** Capa del campo mientras su panel está abierto: por encima de los campos de al lado. */
const CAPA_CAMPO = 20;

/** Capa del panel: encima de la caja de su campo y de lo que sigue en la pantalla. */
const CAPA_PANEL = 30;

/**
 * Los estilos calculados de un ancestro que deciden si atrapa al panel.
 *
 * `position` dice si el ancestro crea un contexto de apilado, `zIndex` si ya está por encima de sus
 * vecinos y `overflowY` si es el contenedor con scroll, donde la cadena termina.
 */
type EstilosDeAncestro = {
  overflowY: string;
  position: string;
  zIndex: string;
};

/**
 * Decide qué ancestros del panel hay que subir de capa mientras está abierto.
 *
 * react-native-web dibuja cada `View` como `position: relative; z-index: 0`, y eso la vuelve su
 * propio contexto de apilado: el `z-index` del panel sólo compite dentro de su campo, y los campos
 * que vienen después —también en 0 y después en el DOM— lo tapan. Para que se vea hay que subir la
 * cadena hasta el contenedor con scroll: ahí la cadena se detiene, porque recorta igual y sus
 * vecinos (la barra del armazón) no se cruzan con el panel. Un ancestro sin posición no atrapa
 * nada, y uno que ya está en capa alta deja ganando a todo lo suyo, así que tampoco se toca.
 *
 * @param cadena - Estilos calculados de los ancestros, del más cercano al más lejano.
 * @returns Los índices de la cadena que hay que subir de capa.
 */
export function ancestrosALevantar(cadena: readonly EstilosDeAncestro[]): number[] {
  const indices: number[] = [];

  for (const [indice, ancestro] of cadena.entries()) {
    if (ancestro.overflowY !== 'visible' || Number(ancestro.zIndex) > 0) {
      break;
    }

    if (ancestro.position === 'static') {
      continue;
    }

    indices.push(indice);
  }

  return indices;
}

/**
 * Los paneles que están abiertos, con el cierre de cada campo.
 *
 * El alta dibuja tres campos con selector —dos fechas y una hora— y sólo uno puede estar abierto:
 * dos paneles abiertos a la vez se tapan entre sí y dejan al usuario sin saber cuál responde. El
 * registro vive en el módulo porque la pantalla no tiene que pasar nada por props para que dos
 * campos se coordinen. Cada campo deja acá su propio cierre mientras su panel está abierto, así el
 * que se abre cierra los otros sin conocerlos: no se guarda la instancia de nadie.
 */
const panelesAbiertos = new Map<symbol, () => void>();

/**
 * Cierra los paneles de los otros campos.
 *
 * @param propio - Marca del campo que se abre; el suyo se conserva.
 */
function cerrarOtrosPaneles(propio: symbol): void {
  for (const [marca, cerrar] of [...panelesAbiertos]) {
    if (marca === propio) {
      continue;
    }

    panelesAbiertos.delete(marca);
    cerrar();
  }
}

/**
 * Olvida los paneles abiertos.
 *
 * El registro vive en el módulo, así que las pruebas lo vacían entre casos: sin esto, el campo de
 * un caso anterior seguiría contando como abierto en el siguiente.
 */
export function reiniciarPaneles(): void {
  panelesAbiertos.clear();
}

/**
 * Separa una hora `HH:MM` en las dos partes que editan los campos de teclado.
 *
 * @param valor - Hora del formulario, o vacío.
 * @returns Las dos partes; vacías si el valor no es una hora completa.
 */
function partesDeHora(valor: string): { hora: string; minuto: string } {
  const partes = /^(\d{2}):(\d{2})$/.exec(valor.trim());

  return partes === null ? { hora: '', minuto: '' } : { hora: partes[1], minuto: partes[2] };
}

/**
 * Convierte lo que entrega el selector en una fecha local.
 *
 * @param valor - Día que emite el selector: fecha, texto, número o el objeto de `dayjs`.
 * @returns La fecha equivalente en la zona del dispositivo.
 */
function comoFecha(valor: DateType): Date {
  if (valor instanceof Date) {
    return valor;
  }

  if (typeof valor === 'object' && valor !== null && 'toDate' in valor) {
    return valor.toDate();
  }

  return new Date(String(valor));
}

/**
 * Arma el día que el selector muestra como elegido.
 *
 * Una fecha ISO se toma a mediodía local —el calendario sólo mira el día, y el mediodía no cruza de
 * día por horario de verano—; una hora se toma sobre hoy, que es el día que el carrusel necesita
 * para ubicar la hora. Sin valor, el calendario arranca en hoy y la hora en `00:00`.
 *
 * @param valor - Fecha `AAAA-MM-DD` u hora `HH:MM` del formulario.
 * @param tipo - Si el valor es una fecha o una hora.
 * @returns La fecha con la que el selector abre.
 */
function aFechaDelSelector(valor: string, tipo: TipoCampo): Date {
  if (tipo === 'hora') {
    const { hora, minuto } = partesDeHora(valor);
    const fecha = new Date();

    fecha.setHours(hora === '' ? 0 : Number(hora), minuto === '' ? 0 : Number(minuto), 0, 0);

    return fecha;
  }

  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor.trim());

  if (partes === null) {
    const hoy = new Date();

    return new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 12, 0, 0);
  }

  return new Date(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]), 12, 0, 0);
}

/**
 * Escribe la fecha elegida en el formato que guarda el formulario.
 *
 * @param fecha - Fecha local que entrega el selector.
 * @param tipo - Si el campo pide una fecha o una hora.
 * @returns La fecha en `AAAA-MM-DD`, o la hora en `HH:MM`.
 */
function aValorDelFormulario(fecha: Date, tipo: TipoCampo): string {
  if (tipo === 'hora') {
    return `${dosDigitos(String(fecha.getHours()))}:${dosDigitos(String(fecha.getMinutes()))}`;
  }

  const mes = dosDigitos(String(fecha.getMonth() + 1));
  const dia = dosDigitos(String(fecha.getDate()));

  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

/**
 * El aspecto del selector, armado sólo con los tokens del sistema.
 *
 * La librería no dibuja colores propios: lo que no se le pasa queda sin pintar, así que cada
 * superficie, borde, radio, fuente y color sale de `src/theme`. No hay una paleta nueva ni un valor
 * suelto: el día elegido usa la selección, el de hoy se atenúa con su veladura y el carrusel de la
 * hora se apoya en las superficies del panel.
 */
const ESTILOS_CALENDARIO: EstilosCalendario = {
  active_year: { backgroundColor: colors.selectionVeil, borderColor: colors.divider },
  active_year_label: { color: colors.supportBlue },
  button_next: { padding: spacing.xs },
  button_next_image: { tintColor: colors.textMuted },
  button_prev: { padding: spacing.xs },
  button_prev_image: { tintColor: colors.textMuted },
  day: { alignItems: 'center', borderRadius: radii.sm, justifyContent: 'center' },
  day_cell: { padding: spacing.xs },
  day_label: { ...typography.body, color: colors.text },
  days: { paddingTop: spacing.xs },
  disabled_label: { color: colors.textMuted, opacity: 0.5 },
  header: { gap: spacing.sm, paddingBottom: spacing.xs },
  month: { borderRadius: radii.sm, paddingVertical: spacing.xs },
  month_label: { ...typography.body, color: colors.text },
  month_selector_label: { ...typography.subtitle, color: colors.text },
  outside_label: { color: colors.textMuted },
  selected: { backgroundColor: colors.selection, borderRadius: radii.sm },
  selected_label: { ...typography.label, color: colors.onPrimary },
  selected_month: { backgroundColor: colors.selection, borderColor: colors.selection },
  selected_month_label: { ...typography.label, color: colors.onPrimary },
  selected_year: { backgroundColor: colors.selection, borderColor: colors.selection },
  selected_year_label: { ...typography.label, color: colors.onPrimary },
  time_label: { ...typography.subtitle, color: colors.text },
  time_selected_indicator: { backgroundColor: colors.surfaceElevated, borderRadius: radii.sm },
  time_selector_label: { ...typography.subtitle, color: colors.text },
  today: { backgroundColor: colors.selectionVeil, borderRadius: radii.sm },
  today_label: { color: colors.supportBlue },
  weekday_label: { ...typography.label, color: colors.textMuted },
  weekdays: { paddingBottom: spacing.xxs },
  year: { borderRadius: radii.sm, paddingVertical: spacing.xs },
  year_label: { ...typography.body, color: colors.text },
  year_selector_label: { ...typography.subtitle, color: colors.text },
};

/**
 * Indica si la hora que emitió el carrusel completa la elección del usuario.
 *
 * Los minutos son la última parte de `HH:MM`: cuando cambian, el usuario ya eligió la hora entera y
 * el panel se cierra. Mover sólo la hora no cierra nada, porque los minutos siguen por elegir. Sin
 * valor previo la referencia es la hora con la que abre el carrusel —`00:00`—, así que elegir la
 * hora de un campo vacío tampoco cierra el panel.
 *
 * @param elegida - Hora `HH:MM` que emitió el carrusel.
 * @param anterior - Hora `HH:MM` que el formulario tenía, o vacío.
 * @returns `true` si lo que cambió son los minutos.
 */
function completanLaHora(elegida: string, anterior: string): boolean {
  const referencia = partesDeHora(anterior).minuto === '' ? '00' : partesDeHora(anterior).minuto;

  return partesDeHora(elegida).minuto !== referencia;
}

/**
 * Pide una fecha o una hora con el selector del sistema.
 *
 * El campo muestra el valor del formulario en el formato que se lee —`DD/MM/AAAA` o `HH:MM`— y al
 * presionarlo abre un panel con el selector `react-native-ui-datepicker`: un calendario real para
 * la fecha y el carrusel de la hora para la hora, iguales en la web y en el móvil. El panel trabaja
 * sobre el valor del formulario y lo escribe en cuanto se elige: `AAAA-MM-DD` para una fecha,
 * `HH:MM` para una hora, que es lo que valida el dominio de la agenda. `min` y `max` acotan lo que
 * el calendario deja elegir, y cerrar el panel no cambia nada.
 *
 * El carrusel de la hora sólo se opera arrastrando, así que el panel de la hora agrega dos campos
 * numéricos —hora y minutos— para cargarla con el teclado; sus valores salen del mismo `HH:MM` y
 * escriben el mismo valor, y una hora imposible (24:59) no llega al formulario: se avisa junto al
 * campo. El disparador se anuncia como botón, dice si el panel está abierto y el panel dice qué
 * campo edita; el día elegido cierra el calendario y los minutos elegidos cierran el de la hora.
 *
 * El panel flota debajo de su campo, sobre el contenido que sigue, y se cierra al elegir un valor
 * completo, con «Listo», al tocar fuera de él o con Escape —que devuelve el foco al disparador—.
 * Abrir uno cierra el panel de cualquier otro campo: en el alta nunca hay dos abiertos.
 */
export function CampoFecha({
  etiqueta,
  valor,
  alCambiar,
  error,
  tipo = 'fecha',
  min,
  max,
  deshabilitado = false,
}: CampoFechaProps) {
  const modelo = MODELOS[tipo];
  const [abierto, setAbierto] = useState(false);
  // La marca identifica a este campo en el registro de paneles abiertos, sin salir del módulo.
  const [marca] = useState(() => Symbol('campo-fecha'));
  // Lo tecleado se guarda junto al valor que produjo: si el formulario cambia la hora por su
  // cuenta, los dos campos se vuelven a dibujar desde `valor` en vez de quedar viejos.
  const [borrador, setBorrador] = useState(() => ({ valor, ...partesDeHora(valor) }));
  const partes = borrador.valor === valor ? borrador : { valor, ...partesDeHora(valor) };

  const texto = aFormatoLocal(valor, tipo);
  const refAncla = useRef<ComponentRef<typeof View> | null>(null);
  const refDisparador = useRef<ComponentRef<typeof Pressable> | null>(null);

  /** Abre el panel y cierra el de cualquier otro campo: sólo uno queda abierto. */
  const abrirPanel = () => {
    cerrarOtrosPaneles(marca);
    panelesAbiertos.set(marca, () => setAbierto(false));
    setAbierto(true);
  };

  /** Cierra el panel propio y lo saca del registro. */
  const cerrarPanel = useCallback(() => {
    panelesAbiertos.delete(marca);
    setAbierto(false);
  }, [marca]);

  // En web el panel se cierra con un toque fuera de él o con Escape; en el móvil las salidas son el
  // disparador y «Listo». El toque dentro del panel o del disparador no cuenta como «fuera», y
  // Escape devuelve el foco al disparador, que es de donde salió el panel.
  useEffect(() => {
    if (!abierto || Platform.OS !== 'web' || typeof document === 'undefined') {
      return;
    }

    const alSeñalar = (evento: Event) => {
      const objetivo = evento.target as Node | null;
      const ancla = refAncla.current as unknown as NodoWeb | null;

      if (objetivo === null || ancla?.contains?.(objetivo)) {
        return;
      }

      cerrarPanel();
    };

    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') {
        return;
      }

      (refDisparador.current as unknown as NodoWeb | null)?.focus?.();
      cerrarPanel();
    };

    document.addEventListener('pointerdown', alSeñalar);
    document.addEventListener('keydown', alTeclear);

    return () => {
      document.removeEventListener('pointerdown', alSeñalar);
      document.removeEventListener('keydown', alTeclear);
    };
  }, [abierto, cerrarPanel]);

  // Un campo desmontado con su panel abierto deja de contar en el registro: nadie cierra el panel
  // de una pantalla que ya no está.
  useEffect(
    () => () => {
      panelesAbiertos.delete(marca);
    },
    [marca],
  );

  // El `z-index` del ancla sólo vale dentro de su campo: los ancestros que react-native-web dibuja
  // como `relative` con `z-index: 0` lo atrapan y los campos de al lado tapan el panel. Mientras el
  // panel está abierto se suben esos ancestros, y al cerrarlo vuelven a su capa.
  useEffect(() => {
    if (!abierto || Platform.OS !== 'web' || typeof window === 'undefined') {
      return;
    }

    const ancla = refAncla.current as unknown as HTMLElement | null;
    const cadena: EstilosDeAncestro[] = [];
    const elementos: HTMLElement[] = [];

    for (let nodo = ancla?.parentElement ?? null; nodo !== null; nodo = nodo.parentElement) {
      const estilos = window.getComputedStyle(nodo);

      cadena.push({
        overflowY: estilos.overflowY,
        position: estilos.position,
        zIndex: estilos.zIndex,
      });
      elementos.push(nodo);
    }

    const subidos = ancestrosALevantar(cadena).map((indice) => {
      const elemento = elementos[indice];
      const anterior = elemento.style.zIndex;

      elemento.style.zIndex = String(CAPA_CAMPO);

      return { anterior, elemento };
    });

    return () => {
      for (const { anterior, elemento } of subidos) {
        elemento.style.zIndex = anterior;
      }
    };
  }, [abierto]);

  const escribirParte = (parte: 'hora' | 'minuto', entrada: string) => {
    const digitos = entrada.replace(/\D/g, '').slice(0, 2);
    const siguientes = {
      hora: parte === 'hora' ? digitos : partes.hora,
      minuto: parte === 'minuto' ? digitos : partes.minuto,
    };
    // La hora se valida con el mismo rango que el dominio: el valor que viaja siempre es real.
    const combinada = desdeFormatoLocal(
      `${dosDigitos(siguientes.hora)}:${dosDigitos(siguientes.minuto)}`,
      'hora',
    );

    setBorrador({ ...siguientes, valor: combinada === '' ? valor : combinada });

    if (combinada !== '') {
      alCambiar(combinada);
    }
  };

  const elegirEnSelector = ({ date }: { date?: DateType }) => {
    if (date === undefined || date === null) {
      return;
    }

    const elegida = aValorDelFormulario(comoFecha(date), tipo);

    alCambiar(elegida);

    // El día es la respuesta completa del calendario, y en la hora lo son los minutos.
    if (tipo === 'fecha' || completanLaHora(elegida, valor)) {
      cerrarPanel();
    }
  };

  const limpiar = () => {
    cerrarPanel();
    setBorrador({ hora: '', minuto: '', valor: '' });
    alCambiar('');
  };

  const tecleoImposible =
    tipo === 'hora' &&
    (partes.hora.length === 2 || partes.minuto.length === 2) &&
    desdeFormatoLocal(`${dosDigitos(partes.hora)}:${dosDigitos(partes.minuto)}`, 'hora') === '';
  const mensajeError = error ?? (tecleoImposible ? HORA_IMPOSIBLE : undefined);

  return (
    <View style={estilos.grupo}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      {/*
        El disparador es la caja del campo: se anuncia como botón, dice si el panel está abierto y
        muestra el valor elegido —o el ejemplo mientras no hay ninguno—, así el campo se lee igual
        que antes de que existiera el selector. La caja es el ancla del panel: el panel flota sobre
        lo que sigue en vez de empujarlo.
      */}
      <View ref={refAncla} style={[estilos.ancla, abierto ? estilos.anclaAbierta : null]}>
        <Pressable
          accessibilityHint={modelo.pista}
          accessibilityLabel={etiqueta}
          accessibilityRole="button"
          accessibilityState={{ disabled: deshabilitado, expanded: abierto }}
          disabled={deshabilitado}
          onPress={() => (abierto ? cerrarPanel() : abrirPanel())}
          ref={refDisparador}
          style={[
            estilos.caja,
            error ? estilos.conError : null,
            deshabilitado ? estilos.deshabilitado : null,
          ]}
        >
          <Text style={[estilos.valor, texto === '' ? estilos.ejemplo : null]}>
            {texto === '' ? modelo.ejemplo : texto}
          </Text>
        </Pressable>

        {abierto ? (
          <View accessibilityLabel={`${modelo.panel} de ${etiqueta}`} style={estilos.panel}>
            <DateTimePicker
              date={aFechaDelSelector(valor, tipo)}
              firstDayOfWeek={1}
              hideHeader={tipo === 'hora'}
              initialView={tipo === 'hora' ? 'time' : 'day'}
              locale="es"
              maxDate={max}
              minDate={min}
              mode="single"
              onChange={elegirEnSelector}
              styles={ESTILOS_CALENDARIO}
              timePicker={tipo === 'hora'}
            />

            {tipo === 'hora' ? (
              <View style={estilos.teclado}>
                <View style={estilos.parte}>
                  <Text style={estilos.etiquetaParte}>Hora</Text>
                  <TextInput
                    accessibilityHint="Escribí la hora de 00 a 23"
                    accessibilityLabel={CAMPO_HORA}
                    keyboardType="number-pad"
                    maxLength={2}
                    onChangeText={(entrada) => escribirParte('hora', entrada)}
                    style={[estilos.entrada, error ? estilos.conError : null]}
                    value={partes.hora}
                  />
                </View>
                <View style={estilos.parte}>
                  <Text style={estilos.etiquetaParte}>Minutos</Text>
                  <TextInput
                    accessibilityHint="Escribí los minutos de 00 a 59"
                    accessibilityLabel={CAMPO_MINUTOS}
                    keyboardType="number-pad"
                    maxLength={2}
                    onChangeText={(entrada) => escribirParte('minuto', entrada)}
                    style={[estilos.entrada, error ? estilos.conError : null]}
                    value={partes.minuto}
                  />
                </View>
              </View>
            ) : null}

            <View style={estilos.acciones}>
              <Boton
                alPresionar={cerrarPanel}
                estilo={estilos.accion}
                etiquetaAccesible={modelo.confirmar}
                titulo="Listo"
                variante="secundario"
              />
              <Boton
                alPresionar={limpiar}
                estilo={estilos.accion}
                etiquetaAccesible={modelo.limpiar}
                titulo="Limpiar"
                variante="secundario"
              />
            </View>
          </View>
        ) : null}
      </View>

      {mensajeError ? <Text style={estilos.error}>{mensajeError}</Text> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: {
    gap: spacing.xs,
  },
  etiqueta: {
    ...typography.label,
    color: colors.textSecondary,
  },
  // La caja es la de `Campo`: superficie de controles y divisor del sistema sobre la tarjeta.
  caja: {
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: spacing.sm,
  },
  valor: {
    ...typography.body,
    color: colors.text,
  },
  ejemplo: {
    color: colors.textMuted,
  },
  // El ancla del panel: la caja del campo es el punto de referencia del panel flotante. Mientras
  // el panel está abierto sube de capa, así se dibuja sobre los campos que quedan debajo.
  ancla: {
    position: 'relative',
  },
  anclaAbierta: { zIndex: CAPA_CAMPO },
  // El panel flota debajo del campo, sobre su misma superficie y con la sombra del sistema: no es
  // una capa modal, así que el teclado sigue recorriendo el formulario y el calendario no atrapa
  // el foco, pero tampoco empuja lo que sigue ni se recorta contra la tarjeta del alta.
  panel: {
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    elevation: 8,
    gap: spacing.sm,
    left: 0,
    marginTop: spacing.xs,
    padding: spacing.smPlus,
    position: 'absolute',
    right: 0,
    shadowColor: colors.shadow,
    shadowOffset: { height: 12, width: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    top: '100%',
    zIndex: CAPA_PANEL,
  },
  teclado: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  parte: {
    flex: 1,
    gap: spacing.xxs,
    minWidth: 0,
  },
  etiquetaParte: {
    ...typography.label,
    color: colors.textSecondary,
  },
  entrada: {
    ...typography.body,
    backgroundColor: colors.surface,
    borderColor: colors.divider,
    borderRadius: radii.sm,
    borderWidth: 1,
    color: colors.text,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    textAlign: 'center',
  },
  acciones: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  accion: {
    flex: 1,
  },
  conError: {
    borderColor: colors.danger,
  },
  deshabilitado: { opacity: 0.55 },
  error: {
    ...typography.label,
    color: colors.danger,
  },
});
