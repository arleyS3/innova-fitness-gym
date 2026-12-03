import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

import { normalizarBusqueda } from '../domain/equipo';

/** Alto táctil de una fila de opción: el mismo mínimo que exige el sistema de diseño. */
const ALTO_OPCION = 44;

/** Separación entre filas, la del sistema de diseño. */
const SEPARACION_OPCIONES = spacing.xs;

/** Filas completas que se ven antes de que la lista tome su propio scroll. */
const FILAS_VISIBLES = 4;

/**
 * Alto exacto de la ventana de opciones: filas completas y las separaciones entre ellas.
 *
 * Un tope suelto —208 px— dejaba asomar la fila siguiente a media altura y se leía como un recorte
 * de la tarjeta; con el alto de filas completas la lista termina donde termina una fila.
 */
const ALTO_LISTA = FILAS_VISIBLES * ALTO_OPCION + (FILAS_VISIBLES - 1) * SEPARACION_OPCIONES;

/** Una opción del selector: su identificador, lo que se lee y su dato de apoyo. */
export type OpcionSelector = {
  /** Identificador que se guarda al elegir la opción. */
  id: string;
  /** Texto visible y buscable de la opción. */
  nombre: string;
  /** Dato corto que acompaña al nombre, como el código de la clase. */
  meta?: string | null;
};

type SelectorBuscableProps = {
  /** Nombre visible del campo, que también abre el nombre accesible de cada opción. */
  etiqueta: string;
  /** Cómo se llama en plural lo que se elige, para el mensaje de «sin coincidencias». */
  sustantivoPlural: string;
  /** Mensaje cuando la fuente no tiene ninguna opción que ofrecer. */
  mensajeVacio: string;
  opciones: OpcionSelector[];
  /** Identificador de la opción elegida, o cadena vacía si todavía no hay ninguna. */
  seleccionada: string;
  alElegir: (id: string) => void;
  error?: string;
};

/**
 * Selector de una opción de una lista larga, con filtro propio y lista acotada.
 *
 * Lo usan el alta de sesiones para elegir clase e instructor: las dos listas crecen con el
 * catálogo y del equipo, así que una columna de botones empujaba el resto del formulario fuera de
 * la pantalla. La lista acotada se dibuja como una ventana con su marco: mide filas completas y el
 * borde redondeado avisa que hay más abajo, sin el corte a media fila que se leía como un error de
 * la tarjeta. El filtro compara como el resto del panel —`normalizarBusqueda`, sin acentos ni
 * mayúsculas— sobre el nombre y el dato de apoyo, y vaciarlo devuelve la lista completa. La opción
 * elegida se anuncia con `accessibilityState.selected`, y sin coincidencias se conserva la consulta
 * escrita para poder corregirla.
 *
 * @param props - Opciones del selector.
 * @param props.etiqueta - Nombre visible del campo y prefijo del nombre accesible de cada opción.
 * @param props.sustantivoPlural - Nombre plural de lo que se elige, para el mensaje sin resultados.
 * @param props.mensajeVacio - Mensaje cuando la fuente no tiene opciones que ofrecer.
 * @param props.opciones - Opciones disponibles, en el orden en que se muestran.
 * @param props.seleccionada - Identificador de la opción elegida.
 * @param props.alElegir - Recibe el identificador de la opción que se presiona.
 * @param props.error - Error visible del campo, si lo tiene.
 * @returns El campo con su filtro y su lista de opciones.
 */
export function SelectorBuscable({
  etiqueta,
  sustantivoPlural,
  mensajeVacio,
  opciones,
  seleccionada,
  alElegir,
  error,
}: SelectorBuscableProps) {
  const [filtro, setFiltro] = useState('');
  const consulta = normalizarBusqueda(filtro);
  const visibles =
    consulta.length === 0
      ? opciones
      : opciones.filter((opcion) =>
          normalizarBusqueda(`${opcion.nombre} ${opcion.meta ?? ''}`).includes(consulta),
        );

  return (
    <View style={estilos.grupo}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      {opciones.length === 0 ? (
        <Text style={estilos.vacio}>{mensajeVacio}</Text>
      ) : (
        <>
          <TextInput
            accessibilityLabel={`Filtrar ${etiqueta.toLowerCase()}`}
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={setFiltro}
            placeholder={`Buscar ${etiqueta.toLowerCase()}`}
            placeholderTextColor={colors.textMuted}
            style={estilos.filtro}
            value={filtro}
          />
          {visibles.length === 0 ? (
            <Text style={estilos.vacio}>
              No hay {sustantivoPlural} que coincidan con «{filtro.trim()}».
            </Text>
          ) : (
            <View style={estilos.ventana}>
              <ScrollView
                accessibilityLabel={`Opciones de ${etiqueta}`}
                contentContainerStyle={estilos.opcionesColumna}
                nestedScrollEnabled
                style={estilos.lista}
              >
                {visibles.map((opcion) => {
                  const activa = seleccionada === opcion.id;

                  return (
                    <Pressable
                      accessibilityLabel={`${etiqueta} ${opcion.nombre}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected: activa }}
                      key={opcion.id}
                      onPress={() => alElegir(opcion.id)}
                      style={[estilos.opcion, activa && estilos.opcionActiva]}
                    >
                      <Text style={[estilos.textoOpcion, activa && estilos.textoOpcionActiva]}>
                        {opcion.nombre}
                      </Text>
                      {opcion.meta ? <Text style={estilos.meta}>{opcion.meta}</Text> : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </>
      )}
      {error ? <Text style={estilos.error}>{error}</Text> : null}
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
  // Mismos tokens que el campo del sistema: superficie de control, divisor y alto táctil.
  filtro: {
    ...typography.body,
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    minHeight: 44,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: spacing.sm,
  },
  opcionesColumna: {
    gap: SEPARACION_OPCIONES,
  },
  // La ventana de la lista: el marco redondeado con su borde la separa de la tarjeta y la lee como
  // una superficie con scroll propio, sin el corte a media fila ni una veladura que la dé por
  // terminada. El scroll lo sigue teniendo la lista.
  ventana: {
    backgroundColor: colors.surface,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  // La lista se queda con su propio scroll: con muchas clases o coaches el formulario no crece
  // más allá de cuatro filas y el resto de los campos sigue a la vista. El alto es el de filas
  // completas, así que la última fila visible no queda partida por el borde.
  lista: {
    maxHeight: ALTO_LISTA,
  },
  opcion: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: ALTO_OPCION,
    paddingHorizontal: spacing.smPlus,
  },
  opcionActiva: {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.supportBlue,
  },
  textoOpcion: {
    ...typography.body,
    color: colors.textMuted,
  },
  textoOpcionActiva: {
    color: colors.text,
  },
  meta: {
    ...typography.label,
    color: colors.textMuted,
  },
  vacio: {
    ...typography.body,
    color: colors.textMuted,
  },
  error: {
    ...typography.label,
    color: colors.danger,
  },
});
