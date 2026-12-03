import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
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
 * campo edita; confirmar cierra el panel y limpiar deja el campo vacío.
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
  // Lo tecleado se guarda junto al valor que produjo: si el formulario cambia la hora por su
  // cuenta, los dos campos se vuelven a dibujar desde `valor` en vez de quedar viejos.
  const [borrador, setBorrador] = useState(() => ({ valor, ...partesDeHora(valor) }));
  const partes = borrador.valor === valor ? borrador : { valor, ...partesDeHora(valor) };

  const texto = aFormatoLocal(valor, tipo);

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

    alCambiar(aValorDelFormulario(comoFecha(date), tipo));
  };

  const limpiar = () => {
    setAbierto(false);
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
        que antes de que existiera el selector.
      */}
      <Pressable
        accessibilityHint={modelo.pista}
        accessibilityLabel={etiqueta}
        accessibilityRole="button"
        accessibilityState={{ disabled: deshabilitado, expanded: abierto }}
        disabled={deshabilitado}
        onPress={() => setAbierto((actual) => !actual)}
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
              alPresionar={() => setAbierto(false)}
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
  // El panel se abre debajo del campo, con la superficie del sistema: no es una capa modal, así
  // que el teclado sigue recorriendo el formulario y el calendario no atrapa el foco.
  panel: {
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.smPlus,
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
