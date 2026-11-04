import { useCallback, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';

import { Boton } from '../atoms/Boton';
import { colors, fontFamily, spacing } from '@/theme';

/** Tono del diálogo: cambia el halo del ícono y nada más. */
export type TonoDialogo = 'neutral' | 'exito' | 'error';

/** Acción del diálogo; el orden de la lista es el orden en pantalla. */
export type AccionDialogo = {
  titulo: string;
  alPresionar: () => void;
  variante?: 'primario' | 'secundario';
  cargando?: boolean;
};

/** Aviso breve que muestra `AvisoModal`. */
export type MensajeDialogo = {
  titulo: string;
  mensaje?: string;
  tono?: TonoDialogo;
  icono?: ImageSourcePropType;
};

type ModalDialogoProps = {
  visible: boolean;
  titulo: string;
  mensaje?: string | null;
  acciones: AccionDialogo[];
  tono?: TonoDialogo;
  icono?: ImageSourcePropType;
  /** Cerrar tocando el fondo o el botón físico de volver. */
  alCerrar?: () => void;
};

const FONDOS_TONO: Record<TonoDialogo, string> = {
  neutral: colors.surfaceOverlay,
  exito: 'rgba(77, 224, 130, 0.12)',
  error: 'rgba(255, 107, 107, 0.12)',
};

const BORDES_TONO: Record<TonoDialogo, string> = {
  neutral: colors.divider,
  exito: colors.successBright,
  error: colors.danger,
};

/**
 * Diálogo modal reutilizable del sistema visual.
 *
 * Reemplaza los `Alert` del sistema para avisos y confirmaciones: usa las
 * superficies, radios y tipografías del tema, el átomo `Boton` para las acciones
 * y un fondo que bloquea la pantalla de atrás.
 */
export function ModalDialogo({
  visible,
  titulo,
  mensaje,
  acciones,
  tono = 'neutral',
  icono,
  alCerrar,
}: ModalDialogoProps) {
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
          accessibilityLabel="Cerrar diálogo"
          accessibilityRole="button"
          disabled={!alCerrar}
          onPress={alCerrar}
          style={StyleSheet.absoluteFill}
        />
        <View accessibilityRole="alert" accessibilityViewIsModal style={estilos.tarjeta}>
          {icono ? (
            <View
              style={[
                estilos.halo,
                { backgroundColor: FONDOS_TONO[tono], borderColor: BORDES_TONO[tono] },
              ]}
            >
              <Image accessible={false} resizeMode="contain" source={icono} style={estilos.icono} />
            </View>
          ) : null}
          <Text style={estilos.titulo}>{titulo}</Text>
          {mensaje ? <Text style={estilos.mensaje}>{mensaje}</Text> : null}
          <View style={estilos.acciones}>
            {acciones.map((accion) => (
              <Boton
                key={accion.titulo}
                alPresionar={accion.alPresionar}
                cargando={accion.cargando}
                estilo={estilos.accion}
                titulo={accion.titulo}
                variante={accion.variante ?? 'primario'}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** Aviso de una sola acción: la forma más común de reemplazar un `Alert`. */
export function AvisoModal({
  mensaje,
  alCerrar,
}: {
  mensaje: MensajeDialogo | null;
  alCerrar: () => void;
}) {
  return (
    <ModalDialogo
      acciones={[{ alPresionar: alCerrar, titulo: 'Entendido' }]}
      alCerrar={alCerrar}
      icono={mensaje?.icono}
      mensaje={mensaje?.mensaje}
      titulo={mensaje?.titulo ?? ''}
      tono={mensaje?.tono}
      visible={mensaje !== null}
    />
  );
}

/** Estado del aviso: `mostrar` lo abre y `cerrar` lo descarta. */
export function useMensajeModal() {
  const [mensaje, setMensaje] = useState<MensajeDialogo | null>(null);

  const mostrar = useCallback((nuevo: MensajeDialogo) => {
    setMensaje(nuevo);
  }, []);

  const cerrar = useCallback(() => {
    setMensaje(null);
  }, []);

  return { cerrar, mensaje, mostrar };
}

const estilos = StyleSheet.create({
  capa: {
    alignItems: 'center',
    backgroundColor: 'rgba(8, 10, 26, 0.72)',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  tarjeta: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: 20,
    borderWidth: 1,
    gap: spacing.md,
    maxWidth: 342,
    padding: spacing.lg,
    shadowColor: '#000000',
    shadowOffset: { height: 16, width: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 32,
    width: '100%',
  },
  halo: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    height: 64,
    justifyContent: 'center',
    width: 64,
  },
  icono: {
    height: 30,
    tintColor: colors.text,
    width: 30,
  },
  titulo: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 20,
    lineHeight: 26,
    textAlign: 'center',
  },
  mensaje: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  acciones: {
    alignSelf: 'stretch',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  accion: {
    alignSelf: 'stretch',
  },
});
