import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { FiltroTemporal } from '@/components/atoms/FiltroTemporal';
import { useUsuarioActual } from '@/features/autenticacion';
import { colors, fontFamily, spacing, typography } from '@/theme';

import { TarjetaMembresiaDigital } from '../components/TarjetaMembresiaDigital';
import { TarjetaPago } from '../components/TarjetaPago';
import { TarjetaPlan } from '../components/TarjetaPlan';
import type { PlanMembresia } from '../domain/PlanMembresia';
import { useHistorialPagos } from '../hooks/useHistorialPagos';
import { useMembresiaActual } from '../hooks/useMembresiaActual';
import { usePlanesMembresia } from '../hooks/usePlanesMembresia';

type PestanaMembresia = 'mi-plan' | 'planes' | 'pagos';

/** Pantalla de membresía, catálogo de planes e historial de pagos de Innova Fitness. */
export function PantallaMembresia() {
  const insets = useSafeAreaInsets();
  const [pestanaActiva, setPestanaActiva] = useState<PestanaMembresia>('mi-plan');

  const usuarioQuery = useUsuarioActual();
  const membresiaQuery = useMembresiaActual();
  const planesQuery = usePlanesMembresia();
  const pagosQuery = useHistorialPagos();

  const nombreUsuario = usuarioQuery.data?.nombreVisible ?? 'Socio Innova';
  const membresia = membresiaQuery.data;
  const planes = planesQuery.data ?? [];
  const pagos = pagosQuery.data ?? [];

  function manejarSeleccionPlan(plan: PlanMembresia) {
    Alert.alert(
      'Solicitud de Membresía',
      `Has seleccionado el ${plan.nombre} por S/ ${plan.precio.toFixed(2)}. Acércate a recepción o contacta con el staff para registrar tu pago confirmado.`,
      [{ text: 'Entendido', style: 'default' }],
    );
  }

  return (
    <View style={estilos.pantalla}>
      {/* Selector de pestañas reutilizando el átomo FiltroTemporal */}
      <View style={estilos.contenedorFiltros}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={estilos.filaFiltros}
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
        contentContainerStyle={[estilos.contenido, { paddingBottom: insets.bottom + spacing.xl }]}
        showsVerticalScrollIndicator={false}
      >
        {/* PESTAÑA: MI PLAN */}
        {pestanaActiva === 'mi-plan' ? (
          <View style={estilos.seccion}>
            {membresiaQuery.isPending ? (
              <View style={estilos.cargando}>
                <ActivityIndicator color={colors.action} size="large" />
                <Text style={estilos.textoCargando}>Cargando tu membresía…</Text>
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
                <Text style={estilos.tituloVacio}>Sin membresía activa</Text>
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
                Planes mensuales con acceso total a equipamiento de última generación y clases
                grupales guiadas.
              </Text>
            </View>

            {planesQuery.isPending ? (
              <View style={estilos.cargando}>
                <ActivityIndicator color={colors.action} size="large" />
                <Text style={estilos.textoCargando}>Cargando planes…</Text>
              </View>
            ) : (
              planes.map((p) => (
                <TarjetaPlan
                  key={p.id}
                  plan={p}
                  esPlanActual={membresia?.planId === p.id && membresia?.estado === 'activa'}
                  alSeleccionar={manejarSeleccionPlan}
                />
              ))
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
                Comprobantes de tus pagos confirmados por el personal autorizado de Innova Fitness.
              </Text>
            </View>

            {pagosQuery.isPending ? (
              <View style={estilos.cargando}>
                <ActivityIndicator color={colors.action} size="large" />
                <Text style={estilos.textoCargando}>Cargando historial…</Text>
              </View>
            ) : pagos.length > 0 ? (
              pagos.map((pago) => <TarjetaPago key={pago.id} pago={pago} />)
            ) : (
              <View style={estilos.tarjetaVacia}>
                <Text style={estilos.iconoVacio}>🧾</Text>
                <Text style={estilos.tituloVacio}>No hay pagos registrados</Text>
                <Text style={estilos.descripcionVacia}>
                  Cuando el personal confirme el pago de tu membresía, aparecerá en esta lista tu
                  comprobante.
                </Text>
              </View>
            )}
          </View>
        ) : null}
      </ScrollView>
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
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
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
    marginTop: 4,
  },
  descripcionVacio: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  descripcionVacia: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  filaFiltros: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  iconoVacio: {
    fontSize: 40,
    marginBottom: spacing.xs,
  },
  pantalla: {
    backgroundColor: colors.background,
    flex: 1,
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
  tarjetaVacia: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: 20,
    borderWidth: 1,
    gap: spacing.sm,
    justifyContent: 'center',
    marginTop: spacing.sm,
    padding: spacing.xl,
  },
  textoCargando: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 13,
  },
  tituloCatalogo: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 22,
    marginTop: 2,
  },
  tituloVacio: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 18,
  },
});
