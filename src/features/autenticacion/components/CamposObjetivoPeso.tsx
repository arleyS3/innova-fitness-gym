import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, fontFamily, radii, spacing } from '@/theme';

import { OBJETIVOS_PESO, type ObjetivoPeso } from '../domain/credencialesRegistro';

/** Texto de cada objetivo, en el idioma del alta. */
const ETIQUETAS: Record<ObjetivoPeso, string> = {
  bajar: 'Bajar de peso',
  subir: 'Ganar masa',
  mantener: 'Mantener',
};

type CamposObjetivoPesoProps = {
  /** Objetivo elegido; `null` mientras nadie eligió uno. */
  objetivo: ObjetivoPeso | null;
  alCambiarObjetivo: (objetivo: ObjetivoPeso) => void;
  /** Peso tal como se escribe, sin interpretar. */
  peso: string;
  alCambiarPeso: (peso: string) => void;
  /** Talla en centímetros tal como se escribe, sin interpretar. */
  talla: string;
  alCambiarTalla: (talla: string) => void;
  deshabilitado?: boolean;
};

/**
 * Campos de objetivo, peso inicial y talla del alta.
 *
 * Se comparte entre móvil y web para que las etiquetas, el estado accesible y la regla de
 * obligatoriedad sean idénticas. Los tres datos son opcionales: el móvil arranca con un objetivo
 * elegido y la web sin ninguno, y el peso y la talla se pueden dejar en blanco.
 *
 * @param props - Valores controlados y su manejador de cambio.
 * @param props.objetivo - Objetivo elegido, o `null` si todavía no eligió uno.
 * @param props.alCambiarObjetivo - Cambia el objetivo elegido.
 * @param props.peso - Peso tal como se escribe.
 * @param props.alCambiarPeso - Cambia el texto del peso.
 * @param props.talla - Talla tal como se escribe.
 * @param props.alCambiarTalla - Cambia el texto de la talla.
 * @param props.deshabilitado - Bloquea los controles mientras se envía el alta.
 * @returns El bloque de objetivo, peso y talla.
 */
export function CamposObjetivoPeso({
  objetivo,
  alCambiarObjetivo,
  peso,
  alCambiarPeso,
  talla,
  alCambiarTalla,
  deshabilitado = false,
}: CamposObjetivoPesoProps) {
  return (
    <View style={estilos.bloque}>
      <Text style={estilos.etiqueta}>TU OBJETIVO</Text>
      <View
        accessibilityLabel="Tu objetivo"
        accessibilityRole="radiogroup"
        style={estilos.opciones}
      >
        {OBJETIVOS_PESO.map((valor) => {
          const activo = valor === objetivo;

          return (
            <Pressable
              accessibilityLabel={ETIQUETAS[valor]}
              accessibilityRole="radio"
              accessibilityState={{ checked: activo, disabled: deshabilitado }}
              disabled={deshabilitado}
              key={valor}
              onPress={() => alCambiarObjetivo(valor)}
              style={({ pressed }) => [
                estilos.opcion,
                activo && estilos.opcionActiva,
                pressed && estilos.presionado,
              ]}
            >
              <Text style={[estilos.textoOpcion, activo && estilos.textoOpcionActiva]}>
                {ETIQUETAS[valor]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[estilos.etiqueta, estilos.etiquetaSeparada]}>PESO ACTUAL (OPCIONAL)</Text>
      <View dataSet={{ campoFoco: 'true' }} style={estilos.control}>
        <TextInput
          accessibilityLabel="Peso actual en kilogramos"
          editable={!deshabilitado}
          inputMode="decimal"
          keyboardType="decimal-pad"
          onChangeText={alCambiarPeso}
          placeholder="Ej. 72,5"
          placeholderTextColor={colors.textMuted}
          style={estilos.entrada}
          value={peso}
        />
        <Text style={estilos.sufijo}>kg</Text>
      </View>
      <Text style={estilos.ayuda}>
        Es tu primera medición: con ella arranca tu gráfica de progreso.
      </Text>

      <Text style={[estilos.etiqueta, estilos.etiquetaSeparada]}>TALLA (CM)</Text>
      <View dataSet={{ campoFoco: 'true' }} style={estilos.control}>
        <TextInput
          accessibilityLabel="Talla en centímetros"
          editable={!deshabilitado}
          inputMode="numeric"
          keyboardType="number-pad"
          onChangeText={alCambiarTalla}
          placeholder="Ej. 168"
          placeholderTextColor={colors.textMuted}
          style={estilos.entrada}
          value={talla}
        />
        <Text style={estilos.sufijo}>cm</Text>
      </View>
      <Text style={estilos.ayuda}>Opcional, en centímetros. Con ella calculamos tu IMC.</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  bloque: {
    gap: spacing.sm,
  },
  etiqueta: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  etiquetaSeparada: {
    marginTop: spacing.sm,
  },
  opciones: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  opcion: {
    alignItems: 'center',
    borderColor: colors.divider,
    borderRadius: radii.pill,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.sm,
  },
  opcionActiva: {
    backgroundColor: colors.selectionVeil,
    borderColor: colors.selection,
  },
  presionado: {
    opacity: 0.8,
  },
  textoOpcion: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 13,
  },
  textoOpcionActiva: {
    color: colors.text,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
  },
  control: {
    alignItems: 'center',
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    minHeight: 52,
    paddingHorizontal: spacing.md,
  },
  entrada: {
    color: colors.text,
    flex: 1,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 15,
    minHeight: 44,
    padding: 0,
  },
  sufijo: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 13,
  },
  ayuda: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 11,
  },
});
