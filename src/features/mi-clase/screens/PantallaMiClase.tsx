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
import { useCerrarSesion } from '@/features/autenticacion';
import { colors, radii, spacing, typography } from '@/theme';

import { useMisSesionesDelDia, useRegistrarAsistencia } from '../hooks/useMiClase';

/** Ancho a partir del cual las sesiones y el escáner se muestran en dos columnas. */
const ANCHO_DOS_COLUMNAS = 900;

/** Formato de la hora de cada sesión. */
const FORMATO_HORA = new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit' });

/** Formato corto de fecha para distinguir sesiones futuras de las de hoy. */
const FORMATO_FECHA = new Intl.DateTimeFormat('es-PE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

type Estado =
  | { tipo: 'listo' }
  | { tipo: 'enviando' }
  | { tipo: 'registrado'; conReserva: boolean; socioId: string }
  | { tipo: 'rechazado'; mensaje: string };

/** Determina si una fecha ISO corresponde al día local actual. */
function esHoy(fechaIso: string): boolean {
  const fecha = new Date(fechaIso);
  const ahora = new Date();
  return (
    fecha.getFullYear() === ahora.getFullYear() &&
    fecha.getMonth() === ahora.getMonth() &&
    fecha.getDate() === ahora.getDate()
  );
}

/**
 * Pantalla del coach para ver sus clases asignadas y marcar la asistencia.
 *
 * Muestra las clases asignadas al coach autenticado desde hoy en adelante. El coach elige su
 * clase y puede activar o desactivar la cámara para escanear el pase QR de los socios.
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
  const cerrarSesion = useCerrarSesion();
  const [sesionIdSeleccionada, setSesionIdSeleccionada] = useState<string | null>(null);
  const [camaraActiva, setCamaraActiva] = useState(false);
  const [solicitandoCamara, setSolicitandoCamara] = useState(false);
  const [errorCamara, setErrorCamara] = useState<string | null>(null);
  const [estado, setEstado] = useState<Estado>({ tipo: 'listo' });
  const lecturaBloqueada = useRef(false);

  const listaSesiones = sesiones.data ?? [];
  const sesionElegida =
    listaSesiones.find((sesion) => sesion.id === sesionIdSeleccionada) ?? listaSesiones[0] ?? null;
  const sesionId = sesionElegida?.id ?? null;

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

  const activarCamara = async () => {
    setErrorCamara(null);
    if (permiso?.granted) {
      reiniciar();
      setCamaraActiva(true);
      return;
    }

    setSolicitandoCamara(true);
    try {
      const resultado = await pedirPermiso();
      if (resultado.granted) {
        reiniciar();
        setCamaraActiva(true);
      } else {
        setCamaraActiva(false);
        setErrorCamara(
          resultado.canAskAgain
            ? 'Necesitamos acceso a tu cámara para escanear la asistencia.'
            : 'Habilitá el permiso de cámara desde los ajustes de tu navegador o dispositivo.',
        );
      }
    } catch {
      setCamaraActiva(false);
      setErrorCamara('No pudimos acceder a la cámara en este dispositivo.');
    } finally {
      setSolicitandoCamara(false);
    }
  };

  const desactivarCamara = () => {
    setCamaraActiva(false);
    reiniciar();
  };

  const leyendo = camaraActiva && estado.tipo === 'listo' && sesionId !== null;

  return (
    <ScrollView
      contentContainerStyle={[
        estilos.contenido,
        { paddingTop: margenes.top + spacing.lg, paddingBottom: margenes.bottom + spacing.xl },
      ]}
      style={estilos.pantalla}
    >
      <View style={estilos.cabeceraFila}>
        <View style={estilos.cabecera}>
          <Text style={estilos.etiqueta}>Coach</Text>
          <Text accessibilityRole="header" style={estilos.titulo}>
            Mi clase
          </Text>
          <Text style={estilos.entradilla}>
            Revisá tus clases asignadas y activá tu cámara para escanear la asistencia.
          </Text>
        </View>
        <Pressable
          accessibilityLabel="Cerrar sesión"
          accessibilityRole="button"
          disabled={cerrarSesion.isPending}
          onPress={() => cerrarSesion.mutate()}
          style={({ pressed }) => [estilos.botonSalir, pressed && estilos.botonPresionado]}
        >
          <Text style={estilos.textoSalir}>
            {cerrarSesion.isPending ? 'Saliendo…' : 'Cerrar sesión'}
          </Text>
        </Pressable>
      </View>

      {sesiones.isPending ? (
        <Esqueleto altoFila={64} etiqueta="Cargando tus clases asignadas" filas={3} />
      ) : null}

      {sesiones.error ? (
        <View style={estilos.bloqueError}>
          <Text style={estilos.errorGeneral}>No se pudieron leer tus clases asignadas</Text>
          <Text style={estilos.detalleError}>{sesiones.error.message}</Text>
          <Boton
            alPresionar={() => void sesiones.refetch()}
            titulo="Reintentar"
            variante="secundario"
          />
        </View>
      ) : null}

      {!sesiones.isPending && !sesiones.error && listaSesiones.length === 0 ? (
        <View style={estilos.bloqueVacio}>
          <Text style={estilos.tituloVacio}>Sin clases asignadas</Text>
          <Text style={estilos.vacio}>
            Todavía no tenés clases asignadas. Cuando administración programe una sesión con vos,
            aparecerá aquí.
          </Text>
        </View>
      ) : null}

      {listaSesiones.length > 0 ? (
        <View style={[estilos.cuerpo, dosColumnas && estilos.cuerpoAncho]}>
          <View style={[estilos.grupo, dosColumnas && estilos.columnaSesiones]}>
            <View style={estilos.filaTituloGrupo}>
              <Text style={estilos.etiquetaCampo}>Tus clases asignadas</Text>
              <Text style={estilos.contadorClases}>
                {listaSesiones.length}{' '}
                {listaSesiones.length === 1 ? 'clase asignada' : 'clases asignadas'}
              </Text>
            </View>
            {listaSesiones.map((sesion) => {
              const activa = sesion.id === sesionElegida?.id;
              const etiquetaDia = esHoy(sesion.inicio)
                ? 'Hoy'
                : FORMATO_FECHA.format(new Date(sesion.inicio));

              return (
                <Pressable
                  accessibilityLabel={`Clase asignada ${sesion.claseNombre}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activa }}
                  key={sesion.id}
                  onPress={() => {
                    reiniciar();
                    setSesionIdSeleccionada(sesion.id);
                  }}
                  style={[estilos.sesion, activa && estilos.sesionActiva]}
                >
                  <View style={estilos.sesionPrincipal}>
                    <View style={estilos.filaNombreBadge}>
                      <Text style={[estilos.nombreSesion, activa && estilos.textoActivo]}>
                        {sesion.claseNombre}
                      </Text>
                      <View style={estilos.badgeAsignada}>
                        <Text style={estilos.textoBadgeAsignada}>{etiquetaDia}</Text>
                      </View>
                    </View>
                    <Text style={estilos.metaSesion}>
                      {[sesion.sala ?? 'Sala por confirmar', `${sesion.cupo} cupos`].join(' · ')}
                    </Text>
                  </View>
                  <Text style={estilos.hora}>{FORMATO_HORA.format(new Date(sesion.inicio))}</Text>
                </Pressable>
              );
            })}
          </View>

          {sesionElegida ? (
            <View style={[estilos.grupo, dosColumnas && estilos.columnaEscaner]}>
              <Text style={estilos.etiquetaCampo}>
                Escáner de asistencia · {sesionElegida.claseNombre}
              </Text>
              <View style={estilos.marco}>
                {camaraActiva && permiso?.granted ? (
                  <CameraView
                    barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                    facing="back"
                    onBarcodeScanned={leyendo ? ({ data }) => alLeerCodigo(data) : undefined}
                    style={StyleSheet.absoluteFill}
                  />
                ) : (
                  <View style={estilos.avisoCamara}>
                    {solicitandoCamara ? (
                      <ActivityIndicator color={colors.text} />
                    ) : (
                      <>
                        <Text style={estilos.avisoTitulo}>
                          {errorCamara ? 'Permiso de cámara requerido' : 'Cámara desactivada'}
                        </Text>
                        <Text style={estilos.avisoTexto}>
                          {errorCamara ??
                            `Activá tu cámara para escanear el pase QR de los clientes en ${sesionElegida.claseNombre}.`}
                        </Text>
                        <Boton
                          alPresionar={() => void activarCamara()}
                          titulo="Activar cámara"
                          variante="primario"
                        />
                      </>
                    )}
                  </View>
                )}
              </View>

              {camaraActiva && permiso?.granted ? (
                <View style={estilos.controlesCamara}>
                  <Boton
                    alPresionar={desactivarCamara}
                    titulo="Desactivar cámara"
                    variante="secundario"
                  />
                </View>
              ) : null}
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
  cabeceraFila: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  cabecera: {
    flex: 1,
    gap: spacing.xs,
    minWidth: 220,
  },
  botonSalir: {
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
  botonPresionado: {
    opacity: 0.75,
  },
  textoSalir: {
    ...typography.label,
    color: colors.textSecondary,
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
    maxWidth: 480,
  },
  grupo: {
    gap: spacing.sm,
  },
  filaTituloGrupo: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  etiquetaCampo: {
    ...typography.label,
    color: colors.textSecondary,
  },
  contadorClases: {
    ...typography.label,
    color: colors.supportBlue,
  },
  sesion: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
    minHeight: 68,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  sesionActiva: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.supportBlue,
  },
  sesionPrincipal: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  filaNombreBadge: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  badgeAsignada: {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.divider,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  textoBadgeAsignada: {
    color: colors.supportBlue,
    fontFamily: typography.label.fontFamily,
    fontSize: 10,
    textTransform: 'capitalize',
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
  controlesCamara: {
    alignSelf: 'center',
    maxWidth: 440,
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
  bloqueVacio: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.lg,
  },
  tituloVacio: {
    ...typography.subtitle,
    color: colors.text,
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
