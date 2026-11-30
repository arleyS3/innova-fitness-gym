import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { Esqueleto } from '@/components/atoms/Esqueleto';
import { colors, radii, spacing, typography } from '@/theme';

import { useMisSesionesDelDia, useRegistrarAsistencia } from '../hooks/useMiClase';

/** Ancho a partir del cual las sesiones y el escáner se muestran en dos columnas. */
const ANCHO_DOS_COLUMNAS = 900;

/** Formato de la hora de cada sesión. */
const FORMATO_HORA = new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit' });

type Estado =
  | { tipo: 'listo' }
  | { tipo: 'enviando' }
  | { tipo: 'registrado'; conReserva: boolean; socioId: string }
  | { tipo: 'rechazado'; mensaje: string };

/**
 * Pantalla del coach para marcar la asistencia de su clase.
 *
 * Solo muestra las sesiones de hoy que dicta la persona autenticada. Elegida la sesión, el
 * coach escanea el pase del socio y el servidor valida reserva, cupo, membresía y que la sesión
 * sea suya. La pantalla no decide nada por su cuenta.
 *
 * @returns La pantalla «Mi clase».
 */
export function PantallaMiClase() {
  const margenes = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const dosColumnas = width >= ANCHO_DOS_COLUMNAS;
  const [permiso, pedirPermiso] = useCameraPermissions();
  const sesiones = useMisSesionesDelDia();
  const registrar = useRegistrarAsistencia();
  const [sesionId, setSesionId] = useState<string | null>(null);
  const [estado, setEstado] = useState<Estado>({ tipo: 'listo' });
  const lecturaBloqueada = useRef(false);

  const sesionElegida = sesiones.data?.find((sesion) => sesion.id === sesionId) ?? null;

  const alLeerCodigo = (token: string) => {
    if (lecturaBloqueada.current || sesionId === null) {
      return;
    }

    lecturaBloqueada.current = true;
    setEstado({ tipo: 'enviando' });

    registrar.mutate(
      { sesionId, token },
      {
        onSuccess: (resultado) =>
          setEstado({
            tipo: 'registrado',
            conReserva: resultado.estado === 'con_reserva',
            socioId: resultado.socioId,
          }),
        onError: (error) => setEstado({ tipo: 'rechazado', mensaje: error.message }),
      },
    );
  };

  const reiniciar = () => {
    lecturaBloqueada.current = false;
    setEstado({ tipo: 'listo' });
  };

  const leyendo = estado.tipo === 'listo' && sesionId !== null;

  return (
    <ScrollView
      contentContainerStyle={[
        estilos.contenido,
        { paddingTop: margenes.top + spacing.lg, paddingBottom: margenes.bottom + spacing.xl },
      ]}
      style={estilos.pantalla}
    >
      <View style={estilos.cabecera}>
        <Text style={estilos.etiqueta}>Coach</Text>
        <Text accessibilityRole="header" style={estilos.titulo}>
          Mi clase
        </Text>
        <Text style={estilos.entradilla}>Elegí tu sesión de hoy y escaneá el pase del socio.</Text>
      </View>

      {sesiones.isPending ? (
        <Esqueleto altoFila={64} etiqueta="Cargando tus sesiones" filas={3} />
      ) : null}

      {sesiones.error ? (
        <View style={estilos.bloqueError}>
          <Text style={estilos.errorGeneral}>No se pudieron leer tus sesiones</Text>
          <Text style={estilos.detalleError}>{sesiones.error.message}</Text>
          <Boton
            alPresionar={() => void sesiones.refetch()}
            titulo="Reintentar"
            variante="secundario"
          />
        </View>
      ) : null}

      {sesiones.data?.length === 0 ? (
        <Text style={estilos.vacio}>No tenés clases programadas para hoy.</Text>
      ) : null}

      {sesiones.data && sesiones.data.length > 0 ? (
        <View style={[estilos.cuerpo, dosColumnas && estilos.cuerpoAncho]}>
          <View style={[estilos.grupo, dosColumnas && estilos.columnaSesiones]}>
            <Text style={estilos.etiquetaCampo}>Tus sesiones de hoy</Text>
            {sesiones.data.map((sesion) => {
              const activa = sesion.id === sesionId;

              return (
                <Pressable
                  accessibilityLabel={`Sesión ${sesion.claseNombre}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activa }}
                  key={sesion.id}
                  onPress={() => {
                    reiniciar();
                    setSesionId(sesion.id);
                  }}
                  style={[estilos.sesion, activa && estilos.sesionActiva]}
                >
                  <View style={estilos.sesionPrincipal}>
                    <Text style={[estilos.nombreSesion, activa && estilos.textoActivo]}>
                      {sesion.claseNombre}
                    </Text>
                    <Text style={estilos.metaSesion}>
                      {[sesion.sala, `${sesion.cupo} cupos`].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                  <Text style={estilos.hora}>{FORMATO_HORA.format(new Date(sesion.inicio))}</Text>
                </Pressable>
              );
            })}
          </View>

          {sesionElegida ? (
            <View style={[estilos.grupo, dosColumnas && estilos.columnaEscaner]}>
              <Text style={estilos.etiquetaCampo}>Pase del socio</Text>
              <View style={estilos.marco}>
                {permiso?.granted ? (
                  <CameraView
                    barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                    facing="back"
                    onBarcodeScanned={leyendo ? ({ data }) => alLeerCodigo(data) : undefined}
                    style={StyleSheet.absoluteFill}
                  />
                ) : (
                  <View style={estilos.avisoCamara}>
                    {permiso === null ? (
                      <ActivityIndicator color={colors.text} />
                    ) : (
                      <>
                        <Text style={estilos.avisoTitulo}>Necesitamos la cámara</Text>
                        <Text style={estilos.avisoTexto}>
                          {permiso.canAskAgain
                            ? 'Concedé el permiso para leer el pase del socio.'
                            : 'Habilitá la cámara desde los ajustes del teléfono.'}
                        </Text>
                        {permiso.canAskAgain ? (
                          <Boton
                            alPresionar={() => void pedirPermiso()}
                            titulo="Permitir cámara"
                            variante="secundario"
                          />
                        ) : null}
                      </>
                    )}
                  </View>
                )}
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      {estado.tipo === 'enviando' ? (
        <Text accessibilityLiveRegion="polite" style={estilos.metaSesion}>
          Registrando asistencia…
        </Text>
      ) : null}

      {estado.tipo === 'registrado' ? (
        <View accessibilityLiveRegion="polite" style={[estilos.resultado, estilos.resultadoExito]}>
          <Text style={estilos.tituloResultado}>Asistencia registrada</Text>
          <Text style={estilos.metaSesion}>
            {estado.conReserva
              ? 'El socio llegó con reserva.'
              : 'El socio entró por cupo disponible.'}
          </Text>
          <Text style={estilos.detalleError}>Socio {estado.socioId.slice(0, 8)}</Text>
          <Boton alPresionar={reiniciar} titulo="Escanear otro" variante="secundario" />
        </View>
      ) : null}

      {estado.tipo === 'rechazado' ? (
        <View
          accessibilityLiveRegion="polite"
          style={[estilos.resultado, estilos.resultadoRechazo]}
        >
          <Text style={[estilos.tituloResultado, estilos.textoRechazo]}>No se registró</Text>
          <Text style={estilos.metaSesion}>{estado.mensaje}</Text>
          <Boton alPresionar={reiniciar} titulo="Escanear otro" variante="secundario" />
        </View>
      ) : null}

      <Text style={estilos.pie}>
        El pase es de un solo uso. Entrar al gimnasio es otro registro.
      </Text>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  pantalla: {
    backgroundColor: colors.background,
    flex: 1,
  },
  contenido: {
    alignSelf: 'center',
    gap: spacing.lg,
    maxWidth: 1040,
    paddingHorizontal: spacing.lg,
    width: '100%',
  },
  cuerpo: {
    gap: spacing.lg,
  },
  cuerpoAncho: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.xl,
  },
  columnaSesiones: {
    flex: 1.2,
    minWidth: 0,
  },
  columnaEscaner: {
    flex: 1,
    minWidth: 0,
  },
  cabecera: {
    gap: spacing.xs,
  },
  etiqueta: {
    ...typography.label,
    color: colors.textMuted,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
  },
  titulo: {
    ...typography.title,
    color: colors.text,
  },
  entradilla: {
    ...typography.body,
    color: colors.textMuted,
    maxWidth: 420,
  },
  grupo: {
    gap: spacing.sm,
  },
  etiquetaCampo: {
    ...typography.label,
    color: colors.textSecondary,
  },
  sesion: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
    minHeight: 64,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  sesionActiva: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.supportBlue,
  },
  sesionPrincipal: {
    flexShrink: 1,
    gap: 2,
  },
  nombreSesion: {
    ...typography.body,
    color: colors.text,
    fontWeight: '600',
  },
  textoActivo: {
    color: colors.text,
  },
  metaSesion: {
    ...typography.label,
    color: colors.textMuted,
  },
  hora: {
    ...typography.body,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  marco: {
    alignSelf: 'center',
    aspectRatio: 4 / 3,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    maxWidth: 440,
    overflow: 'hidden',
    width: '100%',
  },
  avisoCamara: {
    alignItems: 'center',
    flex: 1,
    gap: spacing.sm,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  avisoTitulo: {
    ...typography.subtitle,
    color: colors.text,
    textAlign: 'center',
  },
  avisoTexto: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  resultado: {
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.lg,
  },
  resultadoExito: {
    backgroundColor: colors.successChip,
    borderColor: colors.success,
  },
  resultadoRechazo: {
    backgroundColor: colors.surface,
    borderColor: colors.danger,
  },
  tituloResultado: {
    ...typography.subtitle,
    color: colors.text,
  },
  textoRechazo: {
    color: colors.danger,
  },
  errorGeneral: {
    ...typography.body,
    color: colors.danger,
  },
  detalleError: {
    ...typography.label,
    color: colors.textMuted,
  },
  bloqueError: {
    gap: spacing.sm,
  },
  vacio: {
    ...typography.body,
    color: colors.textMuted,
  },
  pie: {
    ...typography.label,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
