import { useRef } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { colors, fontFamily } from '@/theme';

import { useDetalleSesionInstructor } from '../../clases/hooks/useDetalleSesionInstructor';
import { mensajeErrorReserva } from '../domain/mensajeErrorReserva';
import { useCancelarReserva } from '../hooks/useCancelarReserva';
import { useMisReservas } from '../hooks/useMisReservas';

const ZONA_HORARIA = 'America/Lima';

const FORMATO_FECHA = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  month: 'long',
  timeZone: ZONA_HORARIA,
  weekday: 'long',
  year: 'numeric',
});

const FORMATO_HORA = new Intl.DateTimeFormat('es-PE', {
  hour: '2-digit',
  hourCycle: 'h23',
  minute: '2-digit',
  timeZone: ZONA_HORARIA,
});

const ICONO_RESERVA = require('../../../../assets/icons/clase-detalle/reservar-cupo.png');

/** Confirmación de cancelación según el frame `189:913`. */
export function PantallaCancelarReserva() {
  const { reservaId: parametroReserva } = useLocalSearchParams<{ reservaId?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { reservasQuery } = useMisReservas();
  const cancelarMutation = useCancelarReserva();
  const reservaEnCurso = useRef(false);

  const reserva =
    (reservasQuery.data ?? []).find((candidata) => candidata.id === parametroReserva) ?? null;
  const instructorQuery = useDetalleSesionInstructor(reserva?.sesionId);
  const sala = instructorQuery.data?.sala ?? null;
  const instructor = instructorQuery.data?.instructor ?? null;

  const nombre = reserva?.nombreClase?.toLocaleUpperCase('es-PE') ?? 'Clase no disponible';
  const fecha = reserva?.inicio
    ? capitalizar(FORMATO_FECHA.format(new Date(reserva.inicio)))
    : 'Fecha no disponible';
  const tramo =
    reserva?.inicio && reserva.fin
      ? `${FORMATO_HORA.format(new Date(reserva.inicio))}–${FORMATO_HORA.format(
          new Date(reserva.fin),
        )}`
      : null;
  const detalleLinea = [tramo, sala, instructor ? `Coach ${instructor}` : null]
    .filter((parte): parte is string => Boolean(parte))
    .join(' · ');

  function conservarReserva() {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/reservas');
  }

  function cancelarReserva() {
    if (!reserva || reservaEnCurso.current || cancelarMutation.isPending) {
      return;
    }

    reservaEnCurso.current = true;
    void cancelarMutation
      .mutateAsync(reserva.id)
      .then(() => {
        router.replace('/reservas');
        Alert.alert('Reserva cancelada', 'Tu cupo quedó liberado.');
      })
      .catch((error: unknown) => {
        const detalle = error instanceof Error ? error.message : '';
        Alert.alert('No se pudo cancelar', mensajeErrorReserva(detalle));
      })
      .finally(() => {
        reservaEnCurso.current = false;
      });
  }

  const cargandoReserva = reservasQuery.isPending;

  return (
    <View style={[estilos.pantalla, { paddingTop: 96 + insets.top }]}>
      <Text style={estilos.marca}>INNOVA FITNESS</Text>
      <Text accessibilityRole="header" style={estilos.titulo}>
        ¿CANCELAR TU RESERVA?
      </Text>

      {cargandoReserva ? (
        <View style={estilos.tarjeta}>
          <ActivityIndicator color={colors.supportBlue} />
          <Text style={estilos.parrafo}>Buscando tu reserva…</Text>
        </View>
      ) : reserva ? (
        <View style={estilos.tarjeta}>
          <Text style={estilos.parrafo}>
            {nombre}
            {'\n'}
            {fecha}
            {detalleLinea ? `\n${detalleLinea}` : ''}
            {'\n\n'}
            Al confirmar, liberarás tu cupo.
          </Text>
        </View>
      ) : (
        <View style={estilos.tarjeta}>
          <Text style={estilos.parrafo}>
            No encontramos esa reserva. Puede haber cambiado de estado mientras la mirabas.
          </Text>
        </View>
      )}

      {reserva ? (
        <>
          <Pressable
            accessibilityRole="button"
            disabled={cancelarMutation.isPending}
            onPress={cancelarReserva}
            style={({ pressed }) => [estilos.botonPrimario, pressed && estilos.presionado]}
          >
            {cancelarMutation.isPending ? (
              <ActivityIndicator color={colors.surfaceLight} size="small" />
            ) : (
              <Image
                accessible={false}
                resizeMode="contain"
                source={ICONO_RESERVA}
                style={estilos.icono}
              />
            )}
            <Text style={estilos.textoBoton}>SÍ, CANCELAR RESERVA</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={conservarReserva}
            style={({ pressed }) => [estilos.botonSecundario, pressed && estilos.presionado]}
          >
            <Image
              accessible={false}
              resizeMode="contain"
              source={ICONO_RESERVA}
              style={estilos.icono}
            />
            <Text style={estilos.textoBoton}>CONSERVAR RESERVA</Text>
          </Pressable>
        </>
      ) : (
        <Boton
          alPresionar={conservarReserva}
          estilo={estilos.volver}
          titulo="Volver a Mis clases"
        />
      )}
    </View>
  );
}

/** Pone en mayúscula la primera letra de la fecha larga de Lima. */
function capitalizar(texto: string): string {
  return texto.charAt(0).toLocaleUpperCase('es-PE') + texto.slice(1);
}

const estilos = StyleSheet.create({
  pantalla: {
    backgroundColor: colors.surface,
    flex: 1,
    gap: 24,
    paddingBottom: 34,
    paddingHorizontal: 24,
  },
  marca: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 16,
  },
  titulo: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 28,
    lineHeight: 36,
  },
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: 16,
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 20,
    width: '100%',
  },
  parrafo: {
    color: colors.text,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  botonPrimario: {
    alignItems: 'center',
    backgroundColor: colors.action,
    borderRadius: 12,
    flexDirection: 'row',
    gap: 8,
    height: 48,
    justifyContent: 'center',
    shadowColor: '#9D4EDD',
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
  },
  botonSecundario: {
    alignItems: 'center',
    backgroundColor: colors.surfaceOverlay,
    borderRadius: 12,
    flexDirection: 'row',
    gap: 8,
    height: 48,
    justifyContent: 'center',
    shadowColor: '#9D4EDD',
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
  },
  icono: {
    height: 15,
    tintColor: colors.surfaceLight,
    width: 13.33,
  },
  textoBoton: {
    color: colors.surfaceLight,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 14,
    lineHeight: 18,
  },
  presionado: {
    opacity: 0.72,
  },
  volver: {
    marginTop: 8,
  },
});
