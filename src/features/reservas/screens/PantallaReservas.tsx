import { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Esqueleto } from '@/components/atoms/Esqueleto';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';

import { Boton } from '@/components/atoms/Boton';
import { BarraSuperiorSocio } from '@/components/organisms/BarraSuperiorSocio';
import {
  AvisoModal,
  ModalDialogo,
  useMensajeModal,
  type MensajeDialogo,
} from '@/components/organisms/ModalDialogo';
import { useSesionesClases } from '@/features/clases/hooks/useSesionesClases';
import { SupabaseDetallesSesionesRepository } from '@/features/clases/data/SupabaseDetallesSesionesRepository';
import { claveConsultaDetallesSesiones } from '@/features/clases/hooks/useCatalogoClases';
import type { DetalleSesion } from '@/features/inicio/domain/DetalleSesion';
import { obtenerClienteSupabase } from '@/services/supabaseClient';
import {
  colors,
  fontFamily,
  radii,
  spacing,
  typography,
  useDispositivoSocio,
  useEstiloContenidoSocio,
} from '@/theme';

import {
  agregarClaseAlCalendario,
  type ResultadoAgregarCalendario,
} from '../calendar/agregarClaseAlCalendario';
import { TarjetaReserva } from '../components/TarjetaReserva';
import { construirClasesPorSesion } from '../domain/clasesPorSesion';
import type { Reserva } from '../domain/Reserva';
import { mensajeErrorReserva } from '../domain/mensajeErrorReserva';
import { useCancelarReserva } from '../hooks/useCancelarReserva';
import { useMisReservas } from '../hooks/useMisReservas';
import { usePoliticaCancelacion } from '../hooks/usePoliticaCancelacion';

type VistaReservas = 'proximas' | 'historial';

const ICONOS = {
  info: require('../../../../assets/icons/reserva-confirmada/info.png'),
  reloj: require('../../../../assets/icons/clases/reloj.png'),
  volver: require('../../../../assets/icons/clase-detalle/volver.png'),
};

const ZONA_HORARIA = 'America/Lima';

const FORMATO_FECHA_MODAL = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  month: 'long',
  timeZone: ZONA_HORARIA,
  weekday: 'long',
  year: 'numeric',
});

const FORMATO_FECHA_LIMITE = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  month: 'long',
  timeZone: ZONA_HORARIA,
});

const FORMATO_HORA = new Intl.DateTimeFormat('es-PE', {
  hour: '2-digit',
  hourCycle: 'h23',
  minute: '2-digit',
  timeZone: ZONA_HORARIA,
});

const FORMATO_HORA_LIMITE = new Intl.DateTimeFormat('es-PE', {
  hour: 'numeric',
  hour12: true,
  minute: '2-digit',
  timeZone: ZONA_HORARIA,
});

const MENSAJES_CALENDARIO = {
  agregado: {
    mensaje: 'La clase quedó agendada en tu calendario.',
    titulo: 'Agregado',
    tono: 'exito',
  },
  'sin-permiso': {
    mensaje: 'Habilita el acceso al calendario para agregar tus clases reservadas.',
    titulo: 'Permiso necesario',
    tono: 'error',
  },
  'sin-calendario': {
    mensaje: 'No encontramos un calendario editable en este dispositivo.',
    titulo: 'Sin calendario',
    tono: 'error',
  },
  'no-disponible': {
    mensaje: 'Tu calendario no está disponible en este dispositivo.',
    titulo: 'No se pudo agregar',
    tono: 'error',
  },
} satisfies Record<ResultadoAgregarCalendario, MensajeDialogo>;

/** Presenta las próximas reservas propias y el historial conservado por Supabase. */
export function PantallaReservas() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const anchoContenido = useEstiloContenidoSocio();
  const { esEscritorio } = useDispositivoSocio();
  const { reservasQuery, usuarioQuery } = useMisReservas();
  const cancelarMutation = useCancelarReserva();
  const politicaQuery = usePoliticaCancelacion();
  const sesionesQuery = useSesionesClases();
  const aviso = useMensajeModal();
  const [vista, setVista] = useState<VistaReservas>('proximas');
  const [reservaACancelar, setReservaACancelar] = useState<Reserva | null>(null);
  const [agregandoCalendarioId, setAgregandoCalendarioId] = useState<string | null>(null);

  const { proximas, historial } = separarReservas(reservasQuery.data ?? []);
  const sesionIds = useMemo(
    () => Array.from(new Set((reservasQuery.data ?? []).map((reserva) => reserva.sesionId))).sort(),
    [reservasQuery.data],
  );
  const detallesQuery = useDetallesReservas(sesionIds);
  // Reutiliza las portadas del catálogo cacheado, sin una consulta por tarjeta.
  const clasesPorSesion = useMemo(
    () => construirClasesPorSesion(sesionesQuery.data ?? []),
    [sesionesQuery.data],
  );

  const usuarioAutenticado =
    !!usuarioQuery.data && !usuarioQuery.isError && !usuarioQuery.isFetching;
  const cargando =
    usuarioQuery.isPending ||
    usuarioQuery.isFetching ||
    (usuarioAutenticado && reservasQuery.isPending);
  const hayDatos = usuarioAutenticado && reservasQuery.data !== undefined;

  function volver() {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/');
  }

  function mostrarAyuda() {
    aviso.mostrar({
      mensaje:
        'Desde aquí puedes revisar tus próximas clases, agregarlas a tu calendario y cancelarlas según la política del gimnasio.',
      titulo: 'Ayuda',
      tono: 'neutral',
    });
  }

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

  async function agregarCalendario(reserva: Reserva) {
    if (agregandoCalendarioId !== null) {
      return;
    }

    setAgregandoCalendarioId(reserva.id);

    try {
      const detalle = detallesQuery.data?.get(reserva.sesionId) ?? null;
      const resultado = await agregarClaseAlCalendario({
        clase: { nombre: reserva.nombreClase ?? 'Clase reservada' },
        fin: reserva.fin,
        inicio: reserva.inicio,
        instructor: detalle?.instructor ?? null,
        sala: detalle?.sala ?? null,
      });

      aviso.mostrar(MENSAJES_CALENDARIO[resultado]);
    } catch {
      aviso.mostrar(MENSAJES_CALENDARIO['no-disponible']);
    } finally {
      setAgregandoCalendarioId(null);
    }
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={estilos.pantalla}>
        {esEscritorio ? (
          <BarraSuperiorSocio
            acciones={
              <Pressable
                accessibilityLabel="Ayuda sobre mis clases"
                accessibilityRole="button"
                onPress={mostrarAyuda}
                style={({ pressed }) => [estilos.botonEncabezado, pressed && estilos.presionado]}
              >
                <View accessible={false} style={estilos.circuloAyuda}>
                  <Text style={estilos.textoAyuda}>?</Text>
                </View>
              </Pressable>
            }
            subtitulo="Revisá tus próximas clases y gestioná tu agenda"
            titulo="Reservas"
          />
        ) : (
          <View style={[estilos.encabezado, { paddingTop: insets.top }]}>
            <Pressable
              accessibilityLabel="Volver"
              accessibilityRole="button"
              onPress={volver}
              style={({ pressed }) => [estilos.botonEncabezado, pressed && estilos.presionado]}
            >
              <Image
                accessible={false}
                resizeMode="contain"
                source={ICONOS.volver}
                style={estilos.iconoVolver}
              />
            </Pressable>
            <Text accessibilityRole="header" style={estilos.tituloEncabezado}>
              MIS CLASES
            </Text>
            <Pressable
              accessibilityLabel="Ayuda sobre mis clases"
              accessibilityRole="button"
              onPress={mostrarAyuda}
              style={({ pressed }) => [estilos.botonEncabezado, pressed && estilos.presionado]}
            >
              <View accessible={false} style={estilos.circuloAyuda}>
                <Text style={estilos.textoAyuda}>?</Text>
              </View>
            </Pressable>
          </View>
        )}

        <ScrollView
          contentContainerStyle={[
            estilos.contenido,
            esEscritorio && estilos.contenidoEscritorio,
            anchoContenido,
            { paddingBottom: insets.bottom + spacing.xxl },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {esEscritorio ? null : (
            <View style={estilos.introduccion}>
              <Text accessibilityRole="header" style={estilos.titulo}>
                TUS RESERVAS
              </Text>
              <Text style={estilos.descripcion}>
                Revisa tus próximas clases y gestiona tu agenda.
              </Text>
            </View>
          )}

          <View
            accessibilityLabel="Filtrar reservas"
            accessibilityRole="tablist"
            style={[estilos.segmentado, esEscritorio && estilos.segmentadoEscritorio]}
          >
            <Pressable
              accessibilityLabel={`Próximas, ${textoReservasConfirmadas(proximas.length)}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: vista === 'proximas' }}
              onPress={() => setVista('proximas')}
              style={({ pressed }) => [
                estilos.segmento,
                vista === 'proximas' && estilos.segmentoActivo,
                pressed && estilos.presionado,
              ]}
            >
              <Text
                style={[estilos.textoSegmento, vista === 'proximas' && estilos.textoSegmentoActivo]}
              >
                PRÓXIMAS
              </Text>
              <View
                accessible={false}
                style={[estilos.contador, vista === 'proximas' && estilos.contadorActivo]}
              >
                <Text
                  style={[
                    estilos.textoContador,
                    vista === 'proximas' && estilos.textoContadorActivo,
                  ]}
                >
                  {proximas.length}
                </Text>
              </View>
            </Pressable>

            <Pressable
              accessibilityLabel={`Historial, ${textoReservas(historial.length)}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: vista === 'historial' }}
              onPress={() => setVista('historial')}
              style={({ pressed }) => [
                estilos.segmento,
                vista === 'historial' && estilos.segmentoActivo,
                pressed && estilos.presionado,
              ]}
            >
              <Image
                accessible={false}
                resizeMode="contain"
                source={ICONOS.reloj}
                style={[
                  estilos.iconoSegmento,
                  vista === 'historial' && estilos.iconoSegmentoActivo,
                ]}
              />
              <Text
                style={[
                  estilos.textoSegmento,
                  vista === 'historial' && estilos.textoSegmentoActivo,
                ]}
              >
                HISTORIAL
              </Text>
            </Pressable>
          </View>

          {cargando ? (
            <View
              accessibilityLabel="Cargando tus reservas"
              accessibilityLiveRegion="polite"
              accessibilityRole="progressbar"
              style={estilos.estado}
            >
              <Esqueleto altoFila={96} etiqueta="Cargando tus reservas" filas={3} />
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

          {hayDatos && vista === 'proximas' ? (
            <View style={estilos.seccion}>
              <View style={estilos.cabeceraSeccion}>
                <Text style={estilos.tituloSeccion}>PRÓXIMA CLASE</Text>
                <Text style={estilos.contadorSeccion}>
                  {textoReservasConfirmadas(proximas.length)}
                </Text>
              </View>

              {proximas.length > 0 ? (
                <View style={esEscritorio ? estilos.rejillaReservas : estilos.listaReservas}>
                  {proximas.map((reserva) => (
                    <View
                      key={reserva.id}
                      style={[
                        estilos.bloqueReserva,
                        esEscritorio && estilos.columnaReservaEscritorio,
                      ]}
                    >
                      <TarjetaReserva
                        agregandoCalendario={agregandoCalendarioId === reserva.id}
                        alAgregarCalendario={() => void agregarCalendario(reserva)}
                        alCancelar={() => abrirCancelacion(reserva)}
                        cancelando={
                          cancelarMutation.isPending && reservaACancelar?.id === reserva.id
                        }
                        codigoClase={clasesPorSesion.get(reserva.sesionId)?.codigo ?? null}
                        detalle={detallesQuery.data?.get(reserva.sesionId) ?? null}
                        imagenUrl={clasesPorSesion.get(reserva.sesionId)?.imagenUrl ?? null}
                        proxima
                        reserva={reserva}
                      >
                        <AvisoCancelacion horas={politicaQuery.data} reserva={reserva} />
                      </TarjetaReserva>
                    </View>
                  ))}
                </View>
              ) : (
                <EstadoVacio
                  mensaje="Cuando reserves una clase, aparecerá aquí."
                  titulo="No tienes próximas reservas"
                />
              )}
            </View>
          ) : null}

          {hayDatos && vista === 'historial' ? (
            <View style={estilos.seccion}>
              <View style={estilos.cabeceraSeccion}>
                <Text style={estilos.tituloSeccion}>HISTORIAL</Text>
                <Text style={estilos.contadorSeccion}>{textoReservas(historial.length)}</Text>
              </View>

              {historial.length > 0 ? (
                <View style={esEscritorio ? estilos.rejillaReservas : estilos.listaReservas}>
                  {historial.map((reserva) => (
                    <View
                      key={reserva.id}
                      style={esEscritorio ? estilos.columnaReservaEscritorio : undefined}
                    >
                      <TarjetaReserva
                        codigoClase={clasesPorSesion.get(reserva.sesionId)?.codigo ?? null}
                        detalle={detallesQuery.data?.get(reserva.sesionId) ?? null}
                        imagenUrl={clasesPorSesion.get(reserva.sesionId)?.imagenUrl ?? null}
                        proxima={false}
                        reserva={reserva}
                      />
                    </View>
                  ))}
                </View>
              ) : (
                <EstadoVacio
                  mensaje="Aquí verás tus reservas pasadas o canceladas."
                  titulo="Todavía no tienes historial"
                />
              )}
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
          reservaACancelar
            ? describirReserva(
                reservaACancelar,
                detallesQuery.data?.get(reservaACancelar.sesionId) ?? null,
              )
            : null
        }
        titulo="¿Cancelar tu reserva?"
        visible={reservaACancelar !== null}
      />
      <AvisoModal alCerrar={aviso.cerrar} mensaje={aviso.mensaje} />
    </>
  );
}

/** Consulta en un solo lote la sala y el entrenador de las reservas visibles. */
function useDetallesReservas(sesionIds: string[]) {
  return useQuery<Map<string, DetalleSesion>>({
    queryKey: [...claveConsultaDetallesSesiones, sesionIds],
    queryFn: () =>
      new SupabaseDetallesSesionesRepository(obtenerClienteSupabase()).obtenerDetalles(sesionIds),
    enabled: sesionIds.length > 0,
    staleTime: 1000 * 60,
  });
}

function AvisoCancelacion({
  reserva,
  horas,
}: {
  reserva: Reserva;
  horas: number | null | undefined;
}) {
  return (
    <View style={estilos.avisoCancelacion}>
      <Image
        accessible={false}
        resizeMode="contain"
        source={ICONOS.info}
        style={estilos.iconoAviso}
      />
      <Text style={estilos.textoAviso}>{describirPlazoCancelacion(reserva, horas)}</Text>
    </View>
  );
}

function EstadoVacio({ titulo, mensaje }: { titulo: string; mensaje: string }) {
  return (
    <View style={estilos.estado}>
      <Text style={estilos.tituloEstado}>{titulo}</Text>
      <Text style={estilos.textoEstado}>{mensaje}</Text>
    </View>
  );
}

function describirPlazoCancelacion(reserva: Reserva, horas: number | null | undefined): string {
  if (typeof horas !== 'number' || !Number.isFinite(horas) || !reserva.inicio) {
    return 'Consulta la política de cancelación en el gimnasio.';
  }

  const limite = new Date(Date.parse(reserva.inicio) - horas * 60 * 60 * 1000);

  if (Number.isNaN(limite.getTime())) {
    return 'Consulta la política de cancelación en el gimnasio.';
  }

  return `Puedes cancelar sin cargo hasta las ${FORMATO_HORA_LIMITE.format(
    limite,
  )} del ${FORMATO_FECHA_LIMITE.format(limite)}.`;
}

/** Resumen de la reserva para el diálogo de cancelación. */
function describirReserva(reserva: Reserva, detalle: DetalleSesion | null): string {
  const nombre = reserva.nombreClase ?? 'Clase no disponible';
  const fecha = reserva.inicio
    ? capitalizar(FORMATO_FECHA_MODAL.format(new Date(reserva.inicio)))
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

function textoReservasConfirmadas(cantidad: number): string {
  return `${cantidad} ${cantidad === 1 ? 'reserva confirmada' : 'reservas confirmadas'}`;
}

function textoReservas(cantidad: number): string {
  return `${cantidad} ${cantidad === 1 ? 'reserva' : 'reservas'}`;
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
  encabezado: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBarStrong,
    borderBottomColor: colors.selectionSoft,
    borderBottomWidth: 1,
    flexDirection: 'row',
    height: 64,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    shadowColor: colors.shadow,
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    zIndex: 2,
  },
  botonEncabezado: {
    alignItems: 'center',
    borderRadius: radii.md,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  iconoVolver: {
    height: 22,
    tintColor: colors.textSecondary,
    width: 22,
  },
  tituloEncabezado: {
    color: colors.surfaceLight,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 18,
    letterSpacing: -0.3,
    lineHeight: 26,
  },
  circuloAyuda: {
    alignItems: 'center',
    borderColor: colors.textSecondary,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    height: 24,
    justifyContent: 'center',
    width: 24,
  },
  textoAyuda: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 14,
    lineHeight: 18,
  },
  contenido: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    // El frame deja 64 px entre el encabezado y el título.
    paddingTop: 64,
  },
  contenidoEscritorio: {
    paddingTop: spacing.lg,
  },
  introduccion: {
    gap: spacing.xs,
  },
  titulo: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 28,
    lineHeight: 34,
  },
  descripcion: {
    ...typography.body,
    color: colors.textMuted,
  },
  segmentado: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: 'row',
    height: 46,
    padding: spacing.xs,
  },
  segmentadoEscritorio: {
    maxWidth: 440,
    width: '100%',
  },
  listaReservas: {
    gap: spacing.md,
  },
  rejillaReservas: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  columnaReservaEscritorio: {
    flexBasis: '48%',
    flexGrow: 1,
    minWidth: 320,
  },
  segmento: {
    alignItems: 'center',
    borderRadius: radii.pill,
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    height: 36,
    justifyContent: 'center',
  },
  segmentoActivo: {
    backgroundColor: colors.selection,
    shadowColor: colors.selection,
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
  },
  textoSegmento: {
    color: colors.textMuted,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 14,
    letterSpacing: 0.4,
    lineHeight: 18,
  },
  textoSegmentoActivo: {
    color: colors.surfaceLight,
  },
  contador: {
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.pill,
    height: 22,
    justifyContent: 'center',
    width: 22,
  },
  contadorActivo: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  textoContador: {
    color: colors.textMuted,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 11,
    lineHeight: 14,
  },
  textoContadorActivo: {
    color: colors.surfaceLight,
  },
  iconoSegmento: {
    height: 16,
    tintColor: colors.textMuted,
    width: 16,
  },
  iconoSegmentoActivo: {
    tintColor: colors.surfaceLight,
  },
  seccion: {
    gap: spacing.md,
  },
  cabeceraSeccion: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  tituloSeccion: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 16,
    letterSpacing: 0.4,
    lineHeight: 22,
  },
  contadorSeccion: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  bloqueReserva: {
    gap: spacing.smPlus,
  },
  avisoCancelacion: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: 'rgba(26, 59, 255, 0.25)',
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    padding: spacing.smPlus,
  },
  iconoAviso: {
    height: 18,
    tintColor: colors.supportBlue,
    width: 18,
  },
  textoAviso: {
    color: colors.textMuted,
    flex: 1,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  estado: {
    alignItems: 'center',
    backgroundColor: colors.surfaceGlass,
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
  presionado: {
    opacity: 0.72,
  },
});
