import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';

import { Boton } from '@/components/atoms/Boton';
import {
  ANCHO_CONTENIDO_ESCRITORIO,
  ANCHO_CONTENIDO_TABLETA,
  colors,
  spacing,
  typography,
  useDispositivoSocio,
} from '@/theme';

import { TarjetaAsistencia } from '../components/TarjetaAsistencia';
import { useHistorialAsistencias } from '../hooks/useHistorialAsistencias';

/**
 * Estilo del contenedor centrado del contenido según el ancho del armazón.
 *
 * En móvil devuelve `undefined`: la pantalla conserva exactamente los estilos de siempre y el
 * ancho completo de la tab bar.
 */
function estiloDeContenedor(esTableta: boolean, esEscritorio: boolean) {
  if (esTableta) {
    return estilos.contenidoTableta;
  }

  if (esEscritorio) {
    return estilos.contenidoEscritorio;
  }

  return undefined;
}

/** Presenta exclusivamente las sesiones con asistencia registrada para el socio. */
export function PantallaAsistencias() {
  const historialQuery = useHistorialAsistencias();
  const usuarioQuery = historialQuery.usuarioQuery;
  const usuarioAutenticado =
    !!usuarioQuery.data && !usuarioQuery.isError && !usuarioQuery.isFetching;
  const cargando =
    usuarioQuery.isPending ||
    usuarioQuery.isFetching ||
    (usuarioAutenticado && historialQuery.isPending);
  const { esTableta, esEscritorio } = useDispositivoSocio();
  const contenedor = estiloDeContenedor(esTableta, esEscritorio);

  return (
    <>
      <Stack.Screen options={{ title: 'Asistencias' }} />
      <View style={estilos.pantalla}>
        <ScrollView
          contentContainerStyle={[estilos.contenido, contenedor]}
          showsVerticalScrollIndicator={false}
        >
          <View style={estilos.introduccion}>
            <Text accessibilityRole="header" style={estilos.titulo}>
              HISTORIAL DE ASISTENCIAS
            </Text>
            <Text style={estilos.descripcion}>
              Clases con asistencia registrada por el personal del gimnasio.
            </Text>
          </View>

          {cargando ? (
            <View
              accessibilityLabel="Cargando historial de asistencias"
              accessibilityLiveRegion="polite"
              accessibilityRole="progressbar"
              style={estilos.estado}
            >
              <ActivityIndicator color={colors.action} size="large" />
              <Text style={estilos.textoEstado}>Cargando asistencias…</Text>
            </View>
          ) : null}

          {usuarioQuery.isError || historialQuery.isError ? (
            <View accessibilityRole="alert" style={estilos.estado}>
              <Text style={estilos.tituloEstado}>
                {usuarioQuery.isError
                  ? 'No pudimos validar tu sesión'
                  : 'No pudimos cargar tus asistencias'}
              </Text>
              <Text style={estilos.textoEstado}>Revisá tu conexión e inténtalo nuevamente.</Text>
              <Boton
                alPresionar={() =>
                  void (usuarioQuery.isError ? usuarioQuery.refetch() : historialQuery.refetch())
                }
                estilo={estilos.reintentar}
                titulo="Reintentar"
                variante="secundario"
              />
            </View>
          ) : null}

          {usuarioQuery.data === null ? (
            <View style={estilos.estado}>
              <Text style={estilos.tituloEstado}>Iniciá sesión para ver tus asistencias</Text>
              <Text style={estilos.textoEstado}>
                Tu sesión no está iniciada o venció. Volvé a entrar para consultar tu historial.
              </Text>
            </View>
          ) : null}

          {usuarioAutenticado && historialQuery.data?.length === 0 ? (
            <View style={estilos.estado}>
              <Text style={estilos.tituloEstado}>Todavía no tienes asistencias registradas</Text>
              <Text style={estilos.textoEstado}>
                Aquí aparecerán las clases cuando el personal registre tu asistencia.
              </Text>
            </View>
          ) : null}

          {usuarioAutenticado && historialQuery.data && historialQuery.data.length > 0 ? (
            <View style={estilos.lista}>
              {historialQuery.data.map((asistencia) => (
                <TarjetaAsistencia key={asistencia.reservaId} asistencia={asistencia} />
              ))}
            </View>
          ) : null}
        </ScrollView>
      </View>
    </>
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
  // Desde tableta el listado se centra en el ancho del contrato y conserva una sola
  // columna: no se agregan columnas ni tabla, sólo el ancho máximo del armazón.
  contenidoEscritorio: {
    alignSelf: 'center',
    maxWidth: ANCHO_CONTENIDO_ESCRITORIO,
    width: '100%',
  },
  contenidoTableta: {
    alignSelf: 'center',
    maxWidth: ANCHO_CONTENIDO_TABLETA,
    width: '100%',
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
