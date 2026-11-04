import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';

import { Boton } from '@/components/atoms/Boton';
import { AvisoModal, ModalDialogo, useMensajeModal } from '@/components/organisms/ModalDialogo';
import { colors, spacing, typography } from '@/theme';

import { useDetalleSesionInstructor } from '../../clases/hooks/useDetalleSesionInstructor';
import type { DetalleSesion } from '@/features/inicio/domain/DetalleSesion';

import type { Reserva } from '../domain/Reserva';
import { mensajeErrorReserva } from '../domain/mensajeErrorReserva';
import { useCancelarReserva } from '../hooks/useCancelarReserva';
import { useMisReservas } from '../hooks/useMisReservas';
import { TarjetaReserva } from '../components/TarjetaReserva';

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

/** Presenta las próximas reservas propias y el historial conservado por Supabase. */
export function PantallaReservas() {
  const { reservasQuery, usuarioQuery } = useMisReservas();
  const cancelarMutation = useCancelarReserva();
  const aviso = useMensajeModal();
  const [reservaACancelar, setReservaACancelar] = useState<Reserva | null>(null);
  const detalleQuery = useDetalleSesionInstructor(reservaACancelar?.sesionId);
  const { proximas, historial } = separarReservas(reservasQuery.data ?? []);
  const usuarioAutenticado =
    !!usuarioQuery.data && !usuarioQuery.isError && !usuarioQuery.isFetching;
  const cargando =
    usuarioQuery.isPending ||
    usuarioQuery.isFetching ||
    (usuarioAutenticado && reservasQuery.isPending);

  function abrirCancelacion(reserva: Reserva) {
    setReservaACancelar(reserva);
  }

  function conservarReserva() {
    if (cancelarMutation.isPending) {
      return;
    }

    setReservaACancelar(null);
  }

  function confirmarCancelacion() {
    if (!reservaACancelar || cancelarMutation.isPending) {
      return;
    }

    void cancelarMutation
      .mutateAsync(reservaACancelar.id)
      .then(() => {
        setReservaACancelar(null);
        aviso.mostrar({
          titulo: 'Reserva cancelada',
          mensaje: 'Tu cupo quedó liberado.',
          tono: 'exito',
        });
      })
      .catch((error: unknown) => {
        const detalle = error instanceof Error ? error.message : '';
        setReservaACancelar(null);
        aviso.mostrar({
          titulo: 'No se pudo cancelar',
          mensaje: mensajeErrorReserva(detalle),
          tono: 'error',
        });
      });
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
                  alCancelar={() => abrirCancelacion(reserva)}
                  cancelando={false}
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

      <ModalDialogo
        acciones={[
          {
            alPresionar: confirmarCancelacion,
            cargando: cancelarMutation.isPending,
            titulo: 'SÍ, CANCELAR RESERVA',
          },
          { alPresionar: conservarReserva, titulo: 'CONSERVAR RESERVA', variante: 'secundario' },
        ]}
        alCerrar={conservarReserva}
        mensaje={
          reservaACancelar ? describirReserva(reservaACancelar, detalleQuery.data ?? null) : null
        }
        titulo="¿Cancelar tu reserva?"
        visible={reservaACancelar !== null}
      />
      <AvisoModal alCerrar={aviso.cerrar} mensaje={aviso.mensaje} />
    </>
  );
}

/** Resumen de la reserva para el diálogo de cancelación. */
function describirReserva(reserva: Reserva, detalle: DetalleSesion | null): string {
  const nombre = reserva.nombreClase ?? 'Clase no disponible';
  const fecha = reserva.inicio
    ? capitalizar(FORMATO_FECHA.format(new Date(reserva.inicio)))
    : 'Fecha no disponible';
  const tramo =
    reserva.inicio && reserva.fin
      ? `${FORMATO_HORA.format(new Date(reserva.inicio))}–${FORMATO_HORA.format(
          new Date(reserva.fin),
        )}`
      : null;
  const linea = [tramo, detalle?.sala, detalle?.instructor ? `Coach ${detalle.instructor}` : null]
    .filter((parte): parte is string => Boolean(parte))
    .join(' · ');

  return [nombre, fecha, linea].filter(Boolean).join('\n') + '\n\nAl confirmar, liberarás tu cupo.';
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toLocaleUpperCase('es-PE') + texto.slice(1);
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
