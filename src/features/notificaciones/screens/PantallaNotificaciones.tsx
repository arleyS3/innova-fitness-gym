import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { FiltroTemporal } from '@/components/atoms/FiltroTemporal';
import { BarraSuperiorSocio } from '@/components/organisms/BarraSuperiorSocio';
import {
  colors,
  fontFamily,
  radii,
  spacing,
  useDispositivoSocio,
  useEstiloContenidoSocio,
} from '@/theme';

import { TarjetaNotificacion } from '../components/TarjetaNotificacion';
import type { Notificacion, TipoNotificacion } from '../domain/Notificacion';
import { useMarcarNotificaciones } from '../hooks/useMarcarNotificaciones';
import { useNotificaciones } from '../hooks/useNotificaciones';

type FiltroCategoria = 'todas' | TipoNotificacion;

/** Pantalla de notificaciones del socio con filtros por categoría y marcado de lectura. */
export function PantallaNotificaciones() {
  const insets = useSafeAreaInsets();
  const { esEscritorio, esMovil } = useDispositivoSocio();
  const contenedor = useEstiloContenidoSocio();
  const [filtroActivo, setFiltroActivo] = useState<FiltroCategoria>('todas');

  const notificacionesQuery = useNotificaciones();
  const {
    marcarComoLeida,
    marcarTodasComoLeidas,
    estaMarcando,
    errorMarcado,
    limpiarErrorMarcado,
  } = useMarcarNotificaciones();

  const notificaciones = notificacionesQuery.data ?? [];
  const noLeidas = notificaciones.filter((n) => !n.leida).length;

  const notificacionesFiltradas = notificaciones.filter((n) => {
    if (filtroActivo === 'todas') return true;
    return n.tipo === filtroActivo;
  });

  // Tarjeta con el marcado de lectura ya conectado: la usan la lista móvil y la rejilla.
  const tarjetaDeAviso = (notif: Notificacion) => (
    <TarjetaNotificacion
      key={notif.id}
      notificacion={notif}
      alPresionar={(item: Notificacion) => {
        if (!item.leida) {
          limpiarErrorMarcado();
          marcarComoLeida(item.id);
        }
      }}
    />
  );

  const resumenAvisos = notificacionesQuery.isError
    ? 'No se pudieron sincronizar tus avisos'
    : noLeidas > 0
      ? `${noLeidas} aviso${noLeidas > 1 ? 's' : ''} sin leer`
      : 'Al día, sin avisos pendientes';

  return (
    <View style={estilos.pantalla}>
      <Stack.Screen options={{ headerShown: !esEscritorio, title: 'Notificaciones' }} />
      {esEscritorio ? (
        <BarraSuperiorSocio
          acciones={
            !notificacionesQuery.isError && noLeidas > 0 ? (
              <Boton
                alPresionar={() => {
                  limpiarErrorMarcado();
                  marcarTodasComoLeidas();
                }}
                cargando={estaMarcando}
                estilo={estilos.botonMarcar}
                titulo="Marcar leídas"
                variante="secundario"
              />
            ) : null
          }
          subtitulo={resumenAvisos}
          titulo="Centro de avisos"
        />
      ) : null}

      {/* Barra de acción rápida y contador */}
      <View style={[estilos.cabeceraResumen, contenedor, esEscritorio && estilos.cabeceraOculta]}>
        <View style={estilos.infoNoLeidas}>
          <Text style={estilos.tituloSeccion}>Centro de Avisos</Text>
          <Text style={estilos.subtituloNoLeidas}>
            {notificacionesQuery.isError
              ? 'No se pudieron sincronizar tus avisos'
              : noLeidas > 0
                ? `${noLeidas} aviso${noLeidas > 1 ? 's' : ''} sin leer`
                : 'Al día, sin avisos pendientes'}
          </Text>
        </View>

        {!notificacionesQuery.isError && noLeidas > 0 ? (
          <View style={estilos.accionMarcar}>
            <Boton
              titulo="Marcar leídas"
              alPresionar={() => {
                limpiarErrorMarcado();
                marcarTodasComoLeidas();
              }}
              cargando={estaMarcando}
              variante="secundario"
              estilo={estilos.botonMarcar}
            />
          </View>
        ) : null}
      </View>

      {/* Aviso si falla la persistencia de lectura */}
      {errorMarcado ? (
        <View style={estilos.bannerError}>
          <Text style={estilos.textoBannerError}>
            No se pudo guardar el estado de lectura en el servidor. Inténtalo de nuevo.
          </Text>
        </View>
      ) : null}

      {/* Barra de filtros reutilizando FiltroTemporal */}
      <View style={[estilos.contenedorFiltros, contenedor]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[estilos.filaFiltros, !esMovil && estilos.filaFiltrosWeb]}
        >
          <FiltroTemporal
            etiqueta="Todas"
            seleccionado={filtroActivo === 'todas'}
            alPresionar={() => setFiltroActivo('todas')}
          />
          <FiltroTemporal
            etiqueta="Membresía"
            seleccionado={filtroActivo === 'membresia'}
            alPresionar={() => setFiltroActivo('membresia')}
          />
          <FiltroTemporal
            etiqueta="Clases"
            seleccionado={filtroActivo === 'clase'}
            alPresionar={() => setFiltroActivo('clase')}
          />
          <FiltroTemporal
            etiqueta="Pagos"
            seleccionado={filtroActivo === 'pago'}
            alPresionar={() => setFiltroActivo('pago')}
          />
        </ScrollView>
      </View>

      {/* Lista de notificaciones */}
      <ScrollView
        contentContainerStyle={[
          estilos.contenido,
          esMovil && estilos.contenidoMovil,
          { paddingBottom: insets.bottom + spacing.xl },
          contenedor,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {notificacionesQuery.isPending ? (
          <View
            accessibilityLiveRegion="polite"
            accessibilityState={{ busy: true }}
            style={estilos.cargando}
          >
            <ActivityIndicator color={colors.action} size="large" />
            <Text style={estilos.textoCargando}>Cargando avisos…</Text>
          </View>
        ) : notificacionesQuery.isError ? (
          <View style={estilos.tarjetaError}>
            <Text style={estilos.iconoVacio}>⚠️</Text>
            <Text style={estilos.tituloError}>No se pudieron cargar tus notificaciones</Text>
            <Text style={estilos.descripcionVacia}>
              Ocurrió un problema al consultar tus avisos. Verifica tu conexión e inténtalo de
              nuevo.
            </Text>
            <View style={estilos.accionReintentar}>
              <Boton
                titulo="Reintentar"
                alPresionar={() => {
                  void notificacionesQuery.refetch();
                }}
                variante="primario"
              />
            </View>
          </View>
        ) : notificacionesFiltradas.length > 0 ? (
          // Desde 1200 px los avisos se reparten en dos columnas; en tableta y móvil la lista
          // mantiene una sola columna con las mismas tarjetas.
          esEscritorio ? (
            <View style={estilos.rejilla}>
              {notificacionesFiltradas.map((notif) => (
                <View key={notif.id} style={estilos.columnaRejilla}>
                  {tarjetaDeAviso(notif)}
                </View>
              ))}
            </View>
          ) : (
            notificacionesFiltradas.map(tarjetaDeAviso)
          )
        ) : (
          <View style={estilos.tarjetaVacia}>
            <Text style={estilos.iconoVacio}>🔔</Text>
            <Text style={estilos.tituloVacio}>No tienes avisos en esta categoría</Text>
            <Text style={estilos.descripcionVacia}>
              Te notificaremos aquí cuando haya novedades sobre tu membresía, clases o pagos.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  accionMarcar: {
    minWidth: 120,
  },
  accionReintentar: {
    marginTop: spacing.md,
    width: '100%',
  },
  bannerError: {
    backgroundColor: 'rgba(255, 107, 107, 0.14)',
    borderBottomColor: colors.dangerLine,
    borderBottomWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  botonMarcar: {
    height: 38,
    paddingHorizontal: spacing.sm,
  },
  cabeceraOculta: {
    display: 'none',
  },
  cabeceraResumen: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  cargando: {
    alignItems: 'center',
    gap: spacing.sm,
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  columnaRejilla: {
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.sm,
    width: '50%',
  },
  contenido: {
    paddingTop: spacing.md,
  },
  // En móvil la lista conserva su relleno; en web lo aporta la caja centrada.
  contenidoMovil: {
    paddingHorizontal: spacing.md,
  },
  contenedorFiltros: {
    backgroundColor: colors.background,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    paddingVertical: spacing.sm,
  },
  descripcionVacia: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  filaFiltros: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  // En web el relleno horizontal lo aporta la caja centrada del selector.
  filaFiltrosWeb: {
    paddingHorizontal: 0,
  },
  iconoVacio: {
    fontSize: 40,
    marginBottom: spacing.xs,
  },
  infoNoLeidas: {
    flex: 1,
  },
  pantalla: {
    backgroundColor: colors.background,
    flex: 1,
  },
  rejilla: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -spacing.sm,
  },
  subtituloNoLeidas: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12,
    marginTop: 2,
  },
  tarjetaError: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.dangerLine,
    borderRadius: radii.xl,
    borderWidth: 1,
    gap: spacing.sm,
    justifyContent: 'center',
    marginTop: spacing.sm,
    padding: spacing.xl,
  },
  tarjetaVacia: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    gap: spacing.sm,
    justifyContent: 'center',
    marginTop: spacing.sm,
    padding: spacing.xl,
  },
  textoBannerError: {
    color: colors.danger,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 12,
    lineHeight: 16,
  },
  textoCargando: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 13,
  },
  tituloError: {
    color: colors.danger,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 16,
    textAlign: 'center',
  },
  tituloSeccion: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 17,
  },
  tituloVacio: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 16,
    textAlign: 'center',
  },
});
