import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Boton } from '@/components/atoms/Boton';
import { colors, fontFamily, radii, spacing } from '@/theme';

import { interpretarMetaPeso, metaPesoATexto } from '../domain/medicionPeso';
import { useGuardarMetaPeso } from '../hooks/useGuardarMetaPeso';

type FormularioMetaPesoProps = {
  /** Meta vigente del titular, para precargar el campo al editarla. */
  metaActualKg: number | null;
  /** Se llama al guardar con éxito o al cancelar, para cerrar el formulario. */
  alCerrar: () => void;
};

/**
 * Formulario breve para definir o cambiar el peso objetivo.
 *
 * Sólo pide el peso: la fecha la pone la base. Valida el mismo rango que el pesaje (30-400 kg)
 * y acepta coma decimal, así escribir la meta se siente igual que registrar el peso del día.
 *
 * @param props - Meta vigente y cierre del formulario.
 * @param props.metaActualKg - Meta actual, `null` si todavía no hay.
 * @param props.alCerrar - Cierra el formulario tras guardar o cancelar.
 * @returns La tarjeta con el campo de peso objetivo.
 */
export function FormularioMetaPeso({ alCerrar, metaActualKg }: FormularioMetaPesoProps) {
  const [peso, setPeso] = useState(() => metaPesoATexto(metaActualKg));
  const [error, setError] = useState('');
  const guardarMeta = useGuardarMetaPeso();

  function guardar() {
    const resultado = interpretarMetaPeso(peso);

    if ('error' in resultado) {
      setError(resultado.error);
      return;
    }

    setError('');
    guardarMeta.mutate(resultado.pesoKg, {
      onError: (fallo) => setError(fallo.message),
      onSuccess: alCerrar,
    });
  }

  return (
    <View style={estilos.tarjeta}>
      <Text accessibilityRole="header" style={estilos.titulo}>
        Meta de peso
      </Text>
      <Text style={estilos.ayuda}>
        Tu objetivo en kilogramos: la gráfica marca cuánto falta para llegar.
      </Text>

      <View dataSet={{ campoFoco: 'true' }} style={estilos.control}>
        <TextInput
          accessibilityLabel="Meta de peso en kilogramos"
          autoFocus
          editable={!guardarMeta.isPending}
          inputMode="decimal"
          keyboardType="decimal-pad"
          onChangeText={(valor) => {
            setPeso(valor);
            setError('');
          }}
          onSubmitEditing={guardar}
          placeholder="Ej. 72,5"
          placeholderTextColor={colors.textMuted}
          style={estilos.entrada}
          value={peso}
        />
        <Text style={estilos.sufijo}>kg</Text>
      </View>

      {error ? (
        <Text accessibilityLiveRegion="polite" style={estilos.error}>
          {error}
        </Text>
      ) : null}

      <View style={estilos.acciones}>
        <Pressable
          accessibilityRole="button"
          disabled={guardarMeta.isPending}
          onPress={alCerrar}
          style={({ pressed }) => [estilos.cancelar, pressed && estilos.presionado]}
        >
          <Text style={estilos.textoCancelar}>Cancelar</Text>
        </Pressable>
        <Boton
          alPresionar={guardar}
          cargando={guardarMeta.isPending}
          estilo={estilos.guardar}
          titulo="Guardar meta"
        />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.md,
  },
  titulo: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 16,
  },
  ayuda: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12,
  },
  control: {
    alignItems: 'center',
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    marginTop: spacing.xs,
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
  error: {
    color: colors.danger,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 12,
  },
  acciones: {
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'flex-end',
    marginTop: spacing.xs,
  },
  cancelar: {
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  presionado: {
    opacity: 0.7,
  },
  textoCancelar: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 13,
  },
  guardar: {
    minWidth: 160,
  },
});
