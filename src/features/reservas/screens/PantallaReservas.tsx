import { useRef } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';

import { Boton } from '@/components/atoms/Boton';
import { colors, spacing, typography } from '@/theme';

import { useCancelarReserva } from '../hooks/useCancelarReserva';
import { useMisReservas } from '../hooks/useMisReservas';
import { mensajeErrorReserva } from '../domain/mensajeErrorReserva';
import type { Reserva } from '../domain/Reserva';
import { TarjetaReserva } from '../components/TarjetaReserva';

/** Presenta las próximas reservas propias y el historial conservado por Supabase. */
export function PantallaReservas() {
  const { reservasQuery, usuarioQuery } = useMisReservas();
  const cancelarMutation = useCancelarReserva();
  const confirmacionAbierta = useRef(false);
  const cancelacionEnCurso = useRef(false);
  const { proximas, historial } = separarReservas(reservasQuery.data ?? []);
  const usuarioAutenticado =
    !!usuarioQuery.data && !usuarioQuery.isError && !usuarioQuery.isFetching;
  const cargando =
    usuarioQuery.isPending ||
    usuarioQuery.isFetching ||
    (usuarioAutenticado && reservasQuery.isPending);

  function confirmarCancelacion(reserva: Reserva) {
    if (confirmacionAbierta.current || cancelacionEnCurso.current || cancelarMutation.isPending) {
      return;
    }

    confirmacionAbierta.current = true;
    const nombre = reserva.nombreClase ?? 'Clase no disponible';
    const fecha = reserva.inicio
      ? new Intl.DateTimeFormat('es-PE', {
          dateStyle: 'full',
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'America/Lima',
        }).format(new Date(reserva.inicio))
      : 'Horario no disponible';

    Alert.alert(
      '¿Cancelar esta reserva?',
      `${nombre}\n${fecha}\n\nLa cancelación se procesará según las reglas vigentes de la reserva.`,
      [
        {
          text: 'Mantener reserva',
          style: 'cancel',
          onPress: () => {
            confirmacionAbierta.current = false;
          },
        },
        {
          text: 'Cancelar reserva',
          style: 'destructive',
          onPress: () => {
            cancelacionEnCurso.current = true;
            void cancelarMutation
              .mutateAsync(reserva.id)
              .then(() => {
                Alert.alert('Reserva cancelada', 'Tu reserva se actualizó correctamente.');
              })
              .catch((error: unknown) => {
                const detalle = error instanceof Error ? error.message : '';
                Alert.alert('No se pudo cancelar', mensajeErrorReserva(detalle));
              })
              .finally(() => {
                cancelacionEnCurso.current = false;
                confirmacionAbierta.current = false;
              });
          },
        },
      ],
      {
        cancelable: true,
        onDismiss: () => {
          confirmacionAbierta.current = false;
        },
      },
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Mis clases' }} />
      <View style={estilos.pantalla}>
        <ScrollView contentContainerStyle={estilos.contenido} showsVerticalScrollIndicator={false}>
          <View style={estilos.introduccion}>
            <Text accessibilityRole="header" style={estilos.titulo}>
              MIS CLASES
            </Text>
            <Text style={estilos.descripcion}>
              Consulta tus próximas reservas y el historial de tus sesiones.
            </Text>
          </View>

          {cargando ? (
            <View
              accessibilityLabel="Cargando tus reservas"
              accessibilityLiveRegion="polite"
              accessibilityRole="progressbar"
              style={estilos.estado}
            >
              <ActivityIndicator color={colors.action} size="large" />
              <Text style={estilos.textoEstado}>Cargando tus clases…</Text>
            </View>
          ) : null}

          {usuarioQuery.isError || reservasQuery.isError ? (
            <View accessibilityRole="alert" style={estilos.estado}>
              <Text style={estilos.tituloEstado}>
                {usuarioQuery.isError
                  ? 'No pudimos validar tu sesión'
                  : 'No pudimos cargar tus reservas'}
              </Text>
              <Text style={estilos.textoEstado}>Revisa tu conexión e inténtalo nuevamente.</Text>
              <Boton
                alPresionar={() =>
                  void (usuarioQuery.isError ? usuarioQuery.refetch() : reservasQuery.refetch())
                }
                estilo={estilos.reintentar}
                titulo="Reintentar"
                variante="secundario"
              />
            </View>
          ) : null}

          {usuarioQuery.data === null ? (
            <View style={estilos.estado}>
              <Text style={estilos.tituloEstado}>Inicia sesión para ver tus clases</Text>
              <Text style={estilos.textoEstado}>
                Tus reservas están disponibles al iniciar sesión con tu cuenta.
              </Text>
            </View>
          ) : null}

          {usuarioAutenticado && reservasQuery.data && proximas.length === 0 ? (
            <View style={estilos.estado}>
              <Text style={estilos.tituloEstado}>No tienes próximas reservas</Text>
              <Text style={estilos.textoEstado}>Cuando reserves una clase, aparecerá aquí.</Text>
            </View>
          ) : null}

          {usuarioAutenticado && proximas.length > 0 ? (
            <View style={estilos.seccion}>
              <Text style={estilos.tituloSeccion}>PRÓXIMAS</Text>
              {proximas.map((reserva) => (
                <TarjetaReserva
                  key={reserva.id}
                  alCancelar={() => confirmarCancelacion(reserva)}
                  cancelando={cancelarMutation.isPending}
                  proxima
                  reserva={reserva}
                />
              ))}
            </View>
          ) : null}

          {usuarioAutenticado && historial.length > 0 ? (
            <View style={estilos.seccion}>
              <Text style={estilos.tituloSeccion}>HISTORIAL</Text>
              {historial.map((reserva) => (
                <TarjetaReserva
                  key={reserva.id}
                  cancelando={false}
                  proxima={false}
                  reserva={reserva}
                />
              ))}
            </View>
          ) : null}
        </ScrollView>
      </View>
    </>
  );
}

function separarReservas(reservas: Reserva[]): { proximas: Reserva[]; historial: Reserva[] } {
  const ahora = Date.now();
  const proximas = reservas
    .filter(
      (reserva) =>
        reserva.estado === 'reservada' &&
        (reserva.inicio === null || Date.parse(reserva.inicio) > ahora),
    )
    .sort((a, b) => fechaNumerica(a.inicio) - fechaNumerica(b.inicio));
  const idsProximas = new Set(proximas.map((reserva) => reserva.id));
  const historial = reservas
    .filter((reserva) => !idsProximas.has(reserva.id))
    .sort((a, b) => fechaNumerica(b.inicio) - fechaNumerica(a.inicio));

  return { proximas, historial };
}

function fechaNumerica(fecha: string | null): number {
  return fecha === null ? Number.MAX_SAFE_INTEGER : Date.parse(fecha);
}

const estilos = StyleSheet.create({
  pantalla: {
    backgroundColor: colors.background,
    flex: 1,
  },
  contenido: {
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  introduccion: {
    gap: spacing.xs,
  },
  titulo: {
    ...typography.title,
    color: colors.text,
  },
  descripcion: {
    ...typography.body,
    color: colors.textMuted,
  },
  seccion: {
    gap: spacing.md,
  },
  tituloSeccion: {
    ...typography.label,
    color: colors.supportBlue,
    letterSpacing: 0.8,
  },
  estado: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.lg,
  },
  tituloEstado: {
    ...typography.subtitle,
    color: colors.text,
    textAlign: 'center',
  },
  textoEstado: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  reintentar: {
    marginTop: spacing.xs,
    minWidth: 160,
  },
});
