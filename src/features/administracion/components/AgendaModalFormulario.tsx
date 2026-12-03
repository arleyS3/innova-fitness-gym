import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

type Props = {
  /** Indica si el formulario está abierto. */
  visible: boolean;
  /** Título del formulario, por ejemplo «Editar sesión». */
  titulo: string;
  /** Detalle de la sesión sobre la que se trabaja. */
  detalle?: string | null;
  /** Qué hace al cerrar tocando el fondo o el botón físico de volver. */
  alCerrar: () => void;
  /** Campos y acciones del formulario. */
  children: ReactNode;
};

/**
 * Capa modal de los formularios de una fila de la agenda.
 *
 * Reusa la geometría de `ModalDialogo` —fondo `backdrop`, tarjeta `surfaceRaised` de radio 20 y
 * borde del tema— pero deja el cuerpo a cargo del formulario, que puede ser más alto que un
 * aviso. El cuerpo hace scroll dentro de la tarjeta para que un teclado o una lista larga de
 * instructores no empuje las acciones fuera de la pantalla.
 *
 * Es una extensión local de la agenda y no un organismo compartido: todavía es el único módulo que
 * edita una fila en una capa modal. Si otra característica repite la estructura, se promueve a
 * `src/components/organisms/`.
 *
 * @param props - Opciones de la capa.
 * @param props.visible - Indica si el formulario está abierto.
 * @param props.titulo - Título del formulario.
 * @param props.detalle - Detalle de la sesión.
 * @param props.alCerrar - Qué hace al cerrar.
 * @param props.children - Cuerpo del formulario.
 * @returns La capa modal con el formulario adentro.
 */
export function AgendaModalFormulario({ visible, titulo, detalle, alCerrar, children }: Props) {
  return (
    <Modal
      animationType="fade"
      onRequestClose={alCerrar}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View style={estilos.capa}>
        <Pressable
          accessibilityLabel="Cerrar el formulario de la sesión"
          accessibilityRole="button"
          onPress={alCerrar}
          style={StyleSheet.absoluteFill}
        />
        <View accessibilityViewIsModal style={estilos.tarjeta}>
          <Text accessibilityRole="header" style={estilos.titulo}>
            {titulo}
          </Text>
          {detalle ? <Text style={estilos.detalle}>{detalle}</Text> : null}
          <ScrollView
            contentContainerStyle={estilos.cuerpo}
            keyboardShouldPersistTaps="handled"
            style={estilos.desplazable}
          >
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  capa: {
    alignItems: 'center',
    backgroundColor: colors.backdrop,
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    gap: spacing.sm,
    maxHeight: '92%',
    maxWidth: 460,
    padding: spacing.lg,
    shadowColor: colors.shadow,
    shadowOffset: { height: 16, width: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 32,
    width: '100%',
  },
  titulo: {
    ...typography.subtitle,
    color: colors.text,
  },
  detalle: {
    ...typography.label,
    color: colors.textMuted,
  },
  desplazable: {
    flexGrow: 0,
  },
  cuerpo: {
    gap: spacing.md,
    paddingTop: spacing.xs,
  },
});
