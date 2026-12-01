import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { FiltroTemporal } from '@/components/atoms/FiltroTemporal';
import { AvisoModal, useMensajeModal } from '@/components/organisms/ModalDialogo';
import { BarraSuperiorSocio } from '@/components/organisms/BarraSuperiorSocio';
import { Esqueleto } from '@/components/atoms/Esqueleto';
import { useUsuarioActual } from '@/features/autenticacion';
import {
  colors,
  fontFamily,
  radii,
  spacing,
  typography,
  useDispositivoSocio,
  useEstiloContenidoSocio,
} from '@/theme';

import { TarjetaMembresiaDigital } from '../components/TarjetaMembresiaDigital';
import { TarjetaPago } from '../components/TarjetaPago';
import { TarjetaPlan } from '../components/TarjetaPlan';
import type { PlanMembresia } from '../domain/PlanMembresia';
import { useHistorialPagos } from '../hooks/useHistorialPagos';
import { useMembresiaActual } from '../hooks/useMembresiaActual';
import { usePlanesMembresia } from '../hooks/usePlanesMembresia';

type PestanaMembresia = 'mi-plan' | 'planes' | 'pagos';

/**
 * Altos de los esqueletos, en píxeles, tomados de las tarjetas que los reemplazan.
 *
 * `TarjetaPlan` con cuatro beneficios mide 16 + 24 + 46 + 4 + 33 + 125 + 16 + 4 + 52 + 16;
 * `TarjetaPago` mide su relleno de 16 arriba y abajo más la cabecera de 42.
 */
const ALTO_TARJETA_PLAN = 336;
const ALTO_TARJETA_PAGO = 74;

/** Pantalla de membresía, catálogo de planes e historial de pagos de Innova Fitness. */
export function PantallaMembresia() {
  const insets = useSafeAreaInsets();
  const { esEscritorio, esMovil } = useDispositivoSocio();
  const [pestanaActiva, setPestanaActiva] = useState<PestanaMembresia>('mi-plan');
  const aviso = useMensajeModal();
  const anchoContenido = useEstiloContenidoSocio();

  const usuarioQuery = useUsuarioActual();
  const membresiaQuery = useMembresiaActual();
  const planesQuery = usePlanesMembresia();
  const pagosQuery = useHistorialPagos();

  const nombreUsuario = usuarioQuery.data?.nombreVisible ?? 'Socio Innova';
  const membresia = membresiaQuery.data;
  const planes = planesQuery.data ?? [];
  const pagos = pagosQuery.data ?? [];

  function manejarSeleccionPlan(plan: PlanMembresia) {
    aviso.mostrar({
      mensaje: `Has seleccionado el ${plan.nombre} por S/ ${plan.precio.toFixed(2)}. Acércate a recepción o contacta con el staff para registrar tu pago confirmado.`,
      titulo: 'Solicitud de Membresía',
    });
  }

  // Tarjeta de plan con su estado ya resuelto: la usan la lista móvil y la grilla web.
  const tarjetaDePlan = (plan: PlanMembresia) => (
    <TarjetaPlan
      key={plan.id}
      plan={plan}
      esPlanActual={
        membresia?.planId === plan.id &&
        (membresia?.estado === 'activa' || membresia?.estado === 'proxima')
      }
      alSeleccionar={manejarSeleccionPlan}
    />
  );

  return (
    <View style={estilos.pantalla}>
      <Stack.Screen options={{ headerShown: !esEscritorio, title: 'Membresía' }} />
      {esEscritorio ? (
        <BarraSuperiorSocio
          subtitulo="Tu plan, los pagos y las opciones disponibles"
          titulo="Membresía"
        />
      ) : null}
      {/* Selector de pestañas reutilizando el átomo FiltroTemporal */}
      <View style={[estilos.contenedorFiltros, anchoContenido]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[estilos.filaFiltros, !esMovil && estilos.filaFiltrosWeb]}
        >
          <FiltroTemporal
            etiqueta="Mi Plan"
            seleccionado={pestanaActiva === 'mi-plan'}
            alPresionar={() => setPestanaActiva('mi-plan')}
          />
          <FiltroTemporal
            etiqueta="Planes Disponibles"
            seleccionado={pestanaActiva === 'planes'}
            alPresionar={() => setPestanaActiva('planes')}
          />
          <FiltroTemporal
            etiqueta="Historial de Pagos"
            seleccionado={pestanaActiva === 'pagos'}
            alPresionar={() => setPestanaActiva('pagos')}
          />
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={[
          estilos.contenido,
          esMovil && estilos.contenidoMovil,
          anchoContenido,
          { paddingBottom: insets.bottom + spacing.xl },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* PESTAÑA: MI PLAN */}
        {pestanaActiva === 'mi-plan' ? (
          <View style={[estilos.seccion, esEscritorio && estilos.seccionEscritorio]}>
            {membresiaQuery.isPending ? (
              <View
                accessibilityLiveRegion="polite"
                accessibilityState={{ busy: true }}
                style={estilos.cargando}
              >
                <Esqueleto altoFila={72} etiqueta="Cargando tu membresía" filas={2} />
              </View>
            ) : membresiaQuery.isError ? (
              <View style={estilos.tarjetaError}>
                <Text style={estilos.iconoVacio}>⚠️</Text>
                <Text style={estilos.tituloError}>No se pudo consultar tu membresía</Text>
                <Text style={estilos.descripcionVacia}>
                  Ocurrió un problema al conectar con el servidor. Verifica tu conexión e inténtalo
                  nuevamente.
                </Text>
                <View style={estilos.accionVacia}>
                  <Boton
                    titulo="Reintentar"
                    alPresionar={() => {
                      void membresiaQuery.refetch();
                    }}
                    variante="primario"
                  />
                </View>
              </View>
            ) : membresia ? (
              <TarjetaMembresiaDigital
                membresia={membresia}
                nombreTitular={nombreUsuario}
                alRenovar={() => setPestanaActiva('planes')}
              />
            ) : (
              <View style={estilos.tarjetaVacia}>
                <Text style={estilos.iconoVacio}>🎫</Text>
                <Text style={estilos.tituloVacio}>Sin membresía registrada</Text>
                <Text style={estilos.descripcionVacia}>
                  Actualmente no tienes un período activo en Innova Fitness Gym. Elige uno de
                  nuestros planes para empezar a entrenar.
                </Text>
                <View style={estilos.accionVacia}>
                  <Boton
                    titulo="Ver Planes Disponibles"
                    alPresionar={() => setPestanaActiva('planes')}
                    variante="primario"
                  />
                </View>
              </View>
            )}
          </View>
        ) : null}

        {/* PESTAÑA: PLANES DISPONIBLES */}
        {pestanaActiva === 'planes' ? (
          <View style={estilos.seccion}>
            <View style={estilos.cabeceraCatalogo}>
              <Text style={estilos.subtituloCatalogo}>CATÁLOGO OFICIAL</Text>
              <Text style={estilos.tituloCatalogo}>Elige tu membresía</Text>
              <Text style={estilos.descripcionCatalogo}>
                Planes con acceso a equipamiento de última generación y clases grupales guiadas.
              </Text>
            </View>

            {planesQuery.isPending ? (
              // Las tarjetas del catálogo se apilan con la separación de `TarjetaPlan`.
              <Esqueleto
                altoFila={ALTO_TARJETA_PLAN}
                etiqueta="Cargando planes"
                estilo={estilos.esqueletoTarjetas}
                filas={3}
              />
            ) : planesQuery.isError ? (
              <View style={estilos.tarjetaError}>
                <Text style={estilos.iconoVacio}>⚠️</Text>
                <Text style={estilos.tituloError}>No se pudo cargar el catálogo de planes</Text>
                <Text style={estilos.descripcionVacia}>
                  No pudimos obtener los planes disponibles desde el servidor. Inténtalo de nuevo en
                  unos momentos.
                </Text>
                <View style={estilos.accionVacia}>
                  <Boton
                    titulo="Reintentar"
                    alPresionar={() => {
                      void planesQuery.refetch();
                    }}
                    variante="primario"
                  />
                </View>
              </View>
            ) : planes.length > 0 ? (
              // En móvil las tarjetas se apilan sin envoltorio; en web forman la grilla.
              esMovil ? (
                planes.map(tarjetaDePlan)
              ) : (
                <View style={estilos.grillaPlanes}>{planes.map(tarjetaDePlan)}</View>
              )
            ) : (
              <View style={estilos.tarjetaVacia}>
                <Text style={estilos.iconoVacio}>📋</Text>
                <Text style={estilos.tituloVacio}>No hay planes publicados</Text>
                <Text style={estilos.descripcionVacia}>
                  En este momento no hay planes activos disponibles en el catálogo. Consulta en
                  recepción para más información.
                </Text>
              </View>
            )}
          </View>
        ) : null}

        {/* PESTAÑA: HISTORIAL DE PAGOS */}
        {pestanaActiva === 'pagos' ? (
          <View style={estilos.seccion}>
            <View style={estilos.cabeceraCatalogo}>
              <Text style={estilos.subtituloCatalogo}>REGISTROS</Text>
              <Text style={estilos.tituloCatalogo}>Historial de Pagos</Text>
              <Text style={estilos.descripcionCatalogo}>
                Comprobantes de los pagos vinculados a tus períodos de membresía en Innova Fitness.
              </Text>
            </View>

            {pagosQuery.isPending ? (
              <Esqueleto altoFila={ALTO_TARJETA_PAGO} etiqueta="Cargando historial" filas={3} />
            ) : pagosQuery.isError ? (
              <View style={estilos.tarjetaError}>
                <Text style={estilos.iconoVacio}>⚠️</Text>
                <Text style={estilos.tituloError}>No se pudo consultar el historial de pagos</Text>
                <Text style={estilos.descripcionVacia}>
                  Ocurrió un error al recuperar tus comprobantes. Revisa tu conexión y vuelve a
                  intentarlo.
                </Text>
                <View style={estilos.accionVacia}>
                  <Boton
                    titulo="Reintentar"
                    alPresionar={() => {
                      void pagosQuery.refetch();
                    }}
                    variante="primario"
                  />
                </View>
              </View>
            ) : pagos.length > 0 ? (
              esEscritorio ? (
                <View style={estilos.rejillaPagos}>
                  {pagos.map((pago) => (
                    <View key={pago.id} style={estilos.columnaPago}>
                      <TarjetaPago pago={pago} />
                    </View>
                  ))}
                </View>
              ) : (
                pagos.map((pago) => <TarjetaPago key={pago.id} pago={pago} />)
              )
            ) : (
              <View style={estilos.tarjetaVacia}>
                <Text style={estilos.iconoVacio}>🧾</Text>
                <Text style={estilos.tituloVacio}>No hay pagos registrados</Text>
                <Text style={estilos.descripcionVacia}>
                  Cuando el personal registre el pago de tu membresía, aparecerá en esta lista tu
                  comprobante.
                </Text>
              </View>
            )}
          </View>
        ) : null}
      </ScrollView>
      <AvisoModal alCerrar={aviso.cerrar} mensaje={aviso.mensaje} />
    </View>
  );
}

const estilos = StyleSheet.create({
  accionVacia: {
    marginTop: spacing.md,
    width: '100%',
  },
  cabeceraCatalogo: {
    marginBottom: spacing.md,
  },
  cargando: {
    alignItems: 'center',
    gap: spacing.sm,
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  contenido: {
    paddingTop: spacing.sm,
  },
  // En móvil la lista conserva su relleno; en web lo aporta la caja centrada.
  contenidoMovil: {
    paddingHorizontal: spacing.md,
  },
  grillaPlanes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  rejillaPagos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -spacing.sm,
  },
  columnaPago: {
    paddingHorizontal: spacing.sm,
    width: '50%',
  },
  contenedorFiltros: {
    backgroundColor: colors.background,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    paddingVertical: spacing.sm,
  },
  descripcionCatalogo: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: spacing.xs,
  },
  descripcionVacia: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  descripcionVacio: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  // `TarjetaPlan` separa sus tarjetas con `marginBottom`, no con el gap del esqueleto.
  esqueletoTarjetas: {
    gap: spacing.md,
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
  pantalla: {
    backgroundColor: colors.background,
    flex: 1,
  },
  seccionEscritorio: {
    maxWidth: 760,
  },
  seccion: {
    paddingTop: spacing.xs,
  },
  subtituloCatalogo: {
    color: colors.supportViolet,
    fontFamily: fontFamily.plusJakartaSans.bold,
    fontSize: 10,
    letterSpacing: 1.5,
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
  tituloCatalogo: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 22,
    marginTop: 2,
  },
  tituloError: {
    color: colors.danger,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 18,
    textAlign: 'center',
  },
  tituloVacio: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 18,
    textAlign: 'center',
  },
});
