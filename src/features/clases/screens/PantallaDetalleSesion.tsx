import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRef } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { useUsuarioActual } from '@/features/autenticacion/hooks/useUsuarioActual';
import { colors, spacing, typography } from '@/theme';

import { mensajeErrorReserva } from '@/features/reservas/domain/mensajeErrorReserva';
import { useReservarSesion } from '@/features/reservas/hooks/useReservarSesion';

import { formatearSesionEnLima } from '../domain/filtrarSesionesPorFecha';
import { esSesionIdValido, useDetalleSesion } from '../hooks/useDetalleSesion';

/** Presenta el detalle de una sesión futura y permite reservarla. */
export function PantallaDetalleSesion() {
  const { sesionId: parametroSesion } = useLocalSearchParams<{
    sesionId?: string | string[];
  }>();
  const estadoParametro = resolverParametroSesion(parametroSesion);
  const sesionId = estadoParametro.tipo === 'valido' ? estadoParametro.sesionId : undefined;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const detalleQuery = useDetalleSesion(sesionId);
  const usuarioQuery = useUsuarioActual();
  const reservarMutation = useReservarSesion();
  const reservaEnCurso = useRef(false);
  const sesion = detalleQuery.data;
  const horario = sesion ? formatearSesionEnLima(sesion.inicio, sesion.fin) : null;

  function reservar() {
    if (!sesion || reservaEnCurso.current || reservarMutation.isPending) {
      return;
    }

    if (!usuarioQuery.data) {
      Alert.alert('Inicia sesión', 'Inicia sesión para reservar esta clase.');
      return;
    }

    if (usuarioQuery.isError || usuarioQuery.isFetching) {
      return;
    }

    reservaEnCurso.current = true;
    void reservarMutation
      .mutateAsync(sesion.id)
      .then(() => {
        Alert.alert('Reserva confirmada', 'Tu lugar quedó reservado. Puedes verla en Mis clases.', [
          { text: 'Seguir viendo clases', style: 'cancel' },
          { text: 'Ver Mis clases', onPress: () => router.push('/reservas') },
        ]);
      })
      .catch((error: unknown) => {
        const detalle = error instanceof Error ? error.message : '';
        Alert.alert('No se pudo reservar', mensajeErrorReserva(detalle));
      })
      .finally(() => {
        reservaEnCurso.current = false;
      });
  }

  function volver() {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/(tabs)/clases');
  }

  return (
    <View style={estilos.pantalla}>
      <View style={[estilos.encabezado, { paddingTop: insets.top }]}>
        <Pressable
          accessibilityLabel="Volver a clases"
          accessibilityRole="button"
          onPress={volver}
          style={({ pressed }) => [estilos.botonVolver, pressed && estilos.presionado]}
        >
          <Text accessible={false} style={estilos.flecha}>
            ‹
          </Text>
        </Pressable>
        <Text accessibilityRole="header" style={estilos.tituloEncabezado}>
          DETALLE DE CLASE
        </Text>
        <View style={estilos.espaciador} />
      </View>

      <ScrollView
        contentContainerStyle={[
          estilos.contenido,
          { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.lg },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {estadoParametro.tipo !== 'valido' ? (
          <View accessibilityRole="alert" style={estilos.estado}>
            <Text style={estilos.tituloEstado}>
              {estadoParametro.tipo === 'ausente'
                ? 'Falta el identificador de sesión'
                : 'Ruta inválida'}
            </Text>
            <Text style={estilos.textoEstado}>
              {estadoParametro.tipo === 'ausente'
                ? 'Abre el detalle desde el catálogo de clases.'
                : 'El identificador de sesión no tiene un formato válido.'}
            </Text>
            <Boton
              alPresionar={volver}
              estilo={estilos.reintentar}
              titulo="Volver a clases"
              variante="secundario"
            />
          </View>
        ) : detalleQuery.isPending ? (
          <View
            accessibilityLabel="Cargando detalle de la sesión"
            accessibilityLiveRegion="polite"
            accessibilityRole="progressbar"
            style={estilos.estado}
          >
            <ActivityIndicator color={colors.action} size="large" />
            <Text style={estilos.textoEstado}>Cargando detalle…</Text>
          </View>
        ) : detalleQuery.isError ? (
          <View accessibilityRole="alert" style={estilos.estado}>
            <Text style={estilos.tituloEstado}>No pudimos cargar esta sesión</Text>
            <Text style={estilos.textoEstado}>Revisa tu conexión e inténtalo nuevamente.</Text>
            <Boton
              alPresionar={() => void detalleQuery.refetch()}
              estilo={estilos.reintentar}
              titulo="Reintentar"
              variante="secundario"
            />
          </View>
        ) : sesion && horario ? (
          <ContenidoSesion
            descripcion={sesion.clase.descripcion}
            fecha={horario.fecha}
            horario={horario.horario}
            nombre={sesion.clase.nombre}
            cupo={sesion.cupo}
            duracionMinutos={horario.duracionMinutos}
            alReservar={reservar}
            reservando={reservarMutation.isPending}
            validarUsuario={usuarioQuery.isPending || usuarioQuery.isFetching}
            usuarioAutenticado={
              !!usuarioQuery.data && !usuarioQuery.isError && !usuarioQuery.isFetching
            }
            errorValidarUsuario={usuarioQuery.isError}
            alReintentarUsuario={() => void usuarioQuery.refetch()}
          />
        ) : (
          <View style={estilos.estado}>
            <Text style={estilos.tituloEstado}>Esta sesión ya no está disponible</Text>
            <Text style={estilos.textoEstado}>
              Puede haber comenzado o la clase ya no estar activa.
            </Text>
            <Boton
              alPresionar={volver}
              estilo={estilos.reintentar}
              titulo="Volver a clases"
              variante="secundario"
            />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

type EstadoParametroSesion =
  { tipo: 'ausente' } | { tipo: 'invalido' } | { tipo: 'valido'; sesionId: string };

function resolverParametroSesion(parametro: string | string[] | undefined): EstadoParametroSesion {
  if (parametro === undefined || (Array.isArray(parametro) && parametro.length === 0)) {
    return { tipo: 'ausente' };
  }

  if (typeof parametro !== 'string' || !esSesionIdValido(parametro)) {
    return { tipo: 'invalido' };
  }

  return { tipo: 'valido', sesionId: parametro };
}

type ContenidoSesionProps = {
  nombre: string;
  descripcion: string | null;
  fecha: string;
  horario: string;
  duracionMinutos: number;
  cupo: number;
  alReservar: () => void;
  reservando: boolean;
  validarUsuario: boolean;
  usuarioAutenticado: boolean;
  errorValidarUsuario: boolean;
  alReintentarUsuario: () => void;
};

function ContenidoSesion({
  nombre,
  descripcion,
  fecha,
  horario,
  duracionMinutos,
  cupo,
  alReservar,
  reservando,
  validarUsuario,
  usuarioAutenticado,
  errorValidarUsuario,
  alReintentarUsuario,
}: ContenidoSesionProps) {
  return (
    <View style={estilos.detalle}>
      <View style={estilos.hero}>
        <Text style={estilos.nombre}>{nombre}</Text>
        <Text style={estilos.fecha}>{fecha}</Text>
      </View>

      <View style={estilos.tarjeta}>
        <Text style={estilos.etiqueta}>HORARIO</Text>
        <Text style={estilos.valor}>{horario}</Text>
        {duracionMinutos > 0 ? <Text style={estilos.apoyo}>{duracionMinutos} minutos</Text> : null}
        <View style={estilos.divisor} />
        <Text style={estilos.etiqueta}>CUPO MÁXIMO</Text>
        <Text style={estilos.valor}>{cupo} personas</Text>
        <Text style={estilos.notaDisponibilidad}>
          La disponibilidad se confirma al solicitar la reserva.
        </Text>
      </View>

      {descripcion ? (
        <View style={estilos.seccionDescripcion}>
          <Text style={estilos.tituloDescripcion}>SOBRE LA CLASE</Text>
          <Text style={estilos.descripcion}>{descripcion}</Text>
        </View>
      ) : null}

      <Boton
        alPresionar={alReservar}
        cargando={reservando || validarUsuario}
        deshabilitado={!usuarioAutenticado}
        estilo={estilos.botonReservar}
        titulo="Reservar clase"
      />
      {errorValidarUsuario ? (
        <View accessibilityRole="alert" style={estilos.estado}>
          <Text style={estilos.textoEstado}>No pudimos validar tu sesión.</Text>
          <Boton
            alPresionar={alReintentarUsuario}
            estilo={estilos.reintentar}
            titulo="Reintentar"
            variante="secundario"
          />
        </View>
      ) : null}
      {!usuarioAutenticado && !validarUsuario && !errorValidarUsuario ? (
        <Text style={estilos.notaDisponibilidad}>Inicia sesión para reservar esta clase.</Text>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: {
    backgroundColor: colors.background,
    flex: 1,
  },
  encabezado: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 64,
    paddingHorizontal: spacing.sm,
  },
  botonVolver: {
    alignItems: 'center',
    borderRadius: 24,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  flecha: {
    color: colors.text,
    fontSize: 34,
    lineHeight: 38,
  },
  tituloEncabezado: {
    ...typography.button,
    color: colors.text,
  },
  espaciador: {
    height: 48,
    width: 48,
  },
  contenido: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  detalle: {
    gap: spacing.lg,
  },
  hero: {
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  nombre: {
    ...typography.title,
    color: colors.text,
  },
  fecha: {
    ...typography.body,
    color: colors.supportBlue,
  },
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: 20,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.lg,
  },
  etiqueta: {
    ...typography.label,
    color: colors.textMuted,
    letterSpacing: 0.8,
  },
  valor: {
    ...typography.subtitle,
    color: colors.text,
  },
  apoyo: {
    ...typography.body,
    color: colors.textSecondary,
  },
  notaDisponibilidad: {
    ...typography.label,
    color: colors.textMuted,
  },
  botonReservar: {
    marginTop: spacing.xs,
  },
  divisor: {
    backgroundColor: colors.divider,
    height: StyleSheet.hairlineWidth,
    marginVertical: spacing.sm,
  },
  seccionDescripcion: {
    gap: spacing.sm,
  },
  tituloDescripcion: {
    ...typography.subtitle,
    color: colors.supportBlue,
  },
  descripcion: {
    ...typography.body,
    color: colors.textMuted,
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
  presionado: {
    opacity: 0.72,
  },
});
