import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Boton } from '@/components/atoms/Boton';
import { FiltroTemporal } from '@/components/atoms/FiltroTemporal';
import { EncabezadoPrincipal } from '@/components/organisms/EncabezadoPrincipal';
import { colors, spacing, typography } from '@/theme';

import { TarjetaSesionClase } from '../components/TarjetaSesionClase';
import type { FiltroFechaClases } from '../domain/Clase';
import { filtrarSesionesPorFecha } from '../domain/filtrarSesionesPorFecha';
import { useSesionesClases } from '../hooks/useSesionesClases';

const FILTROS: { etiqueta: string; valor: FiltroFechaClases }[] = [
  { etiqueta: 'Hoy', valor: 'hoy' },
  { etiqueta: 'Mañana', valor: 'manana' },
  { etiqueta: 'Semana', valor: 'semana' },
];

/** Muestra las próximas sesiones y permite filtrarlas por fecha local del gimnasio. */
export function PantallaClases() {
  const router = useRouter();
  const [filtro, setFiltro] = useState<FiltroFechaClases>('hoy');
  const sesionesQuery = useSesionesClases();
  const sesiones = sesionesQuery.data ?? [];
  const sesionesFiltradas = filtrarSesionesPorFecha(sesiones, filtro);

  return (
    <View style={estilos.pantalla}>
      <EncabezadoPrincipal />
      <ScrollView contentContainerStyle={estilos.contenido} showsVerticalScrollIndicator={false}>
        <View style={estilos.introduccion}>
          <Text accessibilityRole="header" style={estilos.titulo}>
            CLASES GRUPALES
          </Text>
          <Text style={estilos.descripcion}>
            Encuentra una sesión para tu próximo entrenamiento.
          </Text>
        </View>

        <View accessibilityLabel="Filtrar clases por fecha" style={estilos.filtros}>
          {FILTROS.map((opcion) => (
            <FiltroTemporal
              key={opcion.valor}
              alPresionar={() => setFiltro(opcion.valor)}
              etiqueta={opcion.etiqueta}
              seleccionado={filtro === opcion.valor}
            />
          ))}
        </View>

        {sesionesQuery.isPending ? (
          <View
            accessibilityLabel="Cargando sesiones"
            accessibilityLiveRegion="polite"
            accessibilityRole="progressbar"
            style={estilos.estado}
          >
            <ActivityIndicator color={colors.action} size="large" />
            <Text style={estilos.textoEstado}>Cargando clases…</Text>
          </View>
        ) : sesionesQuery.isError ? (
          <View accessibilityRole="alert" style={estilos.estado}>
            <Text style={estilos.tituloEstado}>No pudimos cargar las clases</Text>
            <Text style={estilos.textoEstado}>Revisa tu conexión e inténtalo nuevamente.</Text>
            <Boton
              alPresionar={() => void sesionesQuery.refetch()}
              estilo={estilos.reintentar}
              titulo="Reintentar"
              variante="secundario"
            />
          </View>
        ) : sesiones.length === 0 ? (
          <View style={estilos.estado}>
            <Text style={estilos.tituloEstado}>No hay clases programadas</Text>
            <Text style={estilos.textoEstado}>
              Cuando haya nuevas sesiones disponibles, aparecerán aquí.
            </Text>
          </View>
        ) : sesionesFiltradas.length === 0 ? (
          <View style={estilos.estado}>
            <Text style={estilos.tituloEstado}>No hay clases para este periodo</Text>
            <Text style={estilos.textoEstado}>
              Prueba con otro filtro para ver las próximas sesiones.
            </Text>
          </View>
        ) : (
          <View style={estilos.lista}>
            {sesionesFiltradas.map((sesion) => (
              <TarjetaSesionClase
                key={sesion.id}
                alAbrir={() =>
                  router.push({
                    pathname: '/clase/[sesionId]',
                    params: { sesionId: sesion.id },
                  })
                }
                sesion={sesion}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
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
  filtros: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  lista: {
    gap: spacing.md,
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
