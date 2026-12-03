import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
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
import { useAvisos } from '@/components/organisms/AvisoFlotante';
import { useCerrarSesion } from '@/features/autenticacion';
import { colors, radii, spacing, typography } from '@/theme';

import { demoraReevaluacion, resolverEscaner } from '../domain/horarioEscaner';
import { resultadoDeAsistencia, resultadoDeRechazo } from '../domain/resultadoEscaneo';
import type { ResultadoEscaneo } from '../domain/resultadoEscaneo';
import { useMisSesionesDelDia, useRegistrarAsistencia } from '../hooks/useMiClase';
import { ResultadoEscaneoMiClase } from './ResultadoEscaneoMiClase';

/** Ancho a partir del cual las sesiones y el escáner se muestran en dos columnas. */
const ANCHO_DOS_COLUMNAS = 900;

/** Ancho por debajo del cual la cabecera y el contenido usan su composición compacta de teléfono. */
const ANCHO_COMPACTO = 600;

/** Formato de la hora de cada sesión. */
const FORMATO_HORA = new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit' });

/** Formato corto de fecha para distinguir sesiones futuras de las de hoy. */
const FORMATO_FECHA = new Intl.DateTimeFormat('es-PE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

type Estado =
  { tipo: 'listo' } | { tipo: 'enviando' } | { tipo: 'resultado'; resultado: ResultadoEscaneo };

/** Propiedades de la pantalla. */
type PropiedadesPantallaMiClase = {
  /**
   * Dibuja el botón de salir en la cabecera. En web ancha la salida vive en el pie de la barra
   * lateral, así que la pantalla no la repite; en móvil y en pantallas angostas sigue acá.
   */
  salirEnCabecera?: boolean;
};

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
 * clase y puede activar o desactivar la cámara para escanear el pase QR de los socios. El escáner
 * solo se abre cuando llega la hora de la clase: antes no hay cámara, y se habilita solo al
 * empezar, al volver a la app o al cambiar de clase. La base rechaza la asistencia temprana con su
 * propio reloj, así que esta decisión no es la que autoriza: es la que evita abrir la cámara en
 * vano.
 *
 * @param props - Props de la pantalla.
 * @param props.salirEnCabecera - Si la cabecera dibuja el botón de salir.
 * @returns La pantalla «Mi clase».
 */
export function PantallaMiClase({ salirEnCabecera = true }: PropiedadesPantallaMiClase = {}) {
  const margenes = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const dosColumnas = width >= ANCHO_DOS_COLUMNAS;
  const compacto = width < ANCHO_COMPACTO;
  const [permiso, pedirPermiso] = useCameraPermissions();
  const sesiones = useMisSesionesDelDia();
  const registrar = useRegistrarAsistencia();
  const cerrarSesion = useCerrarSesion();
  const { avisar } = useAvisos();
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

  const [ahora, setAhora] = useState(() => new Date());
  const estadoEscaner = resolverEscaner(sesionElegida, ahora);
  const escanerAbierto = estadoEscaner.tipo === 'abierto';
  const esperaMs = estadoEscaner.tipo === 'por_comenzar' ? estadoEscaner.esperaMs : null;

  /** Sesión elegida en este instante: el diálogo de permisos puede volver con otra clase abierta. */
  const sesionIdVigente = useRef<string | null>(null);

  useEffect(() => {
    sesionIdVigente.current = sesionId;
  }, [sesionId]);

  // La clase se abre sola cuando llega su hora, sin recargar la pantalla. Si falta demasiado para
  // el inicio, el temporizador se corta en el máximo que admite `setTimeout` y la reevaluación
  // queda a cargo del regreso desde segundo plano.
  useEffect(() => {
    if (esperaMs === null) {
      return;
    }

    const temporizador = setTimeout(() => setAhora(new Date()), demoraReevaluacion(esperaMs));

    return () => clearTimeout(temporizador);
  }, [esperaMs]);

  // Volver a la app también reevalúa: el temporizador de un celular en segundo plano no es
  // confiable, y la clase pudo empezar mientras la pantalla estaba oculta.
  useEffect(() => {
    const suscripcion = AppState.addEventListener('change', (estadoApp) => {
      if (estadoApp === 'active') {
        setAhora(new Date());
      }
    });

    return () => suscripcion.remove();
  }, []);

  const alLeerCodigo = (token: string) => {
    if (lecturaBloqueada.current || sesionId === null || !escanerAbierto) {
      return;
    }

    lecturaBloqueada.current = true;
    setEstado({ tipo: 'enviando' });

    registrar.mutate(
      { sesionId, token },
      {
        onSuccess: (asistencia) => {
          const resultado = resultadoDeAsistencia(asistencia);

          setEstado({ tipo: 'resultado', resultado });
          avisar(resultado.aviso);
        },
        onError: (error) => {
          const resultado = resultadoDeRechazo(error.message);

          setEstado({ tipo: 'resultado', resultado });
          avisar(resultado.aviso);
        },
      },
    );
  };

  const reiniciar = () => {
    lecturaBloqueada.current = false;
    setEstado({ tipo: 'listo' });
  };

  const activarCamara = async () => {
    setErrorCamara(null);
    const sesionSolicitada = sesionId;

    if (permiso?.granted) {
      reiniciar();
      setCamaraActiva(true);
      return;
    }

    setSolicitandoCamara(true);
    try {
      const resultado = await pedirPermiso();

      // El coach pudo cambiar de clase mientras el sistema mostraba su diálogo: la respuesta se
      // aplica a la clase vigente al volver, no a la que abrió el diálogo.
      if (sesionIdVigente.current !== sesionSolicitada) {
        return;
      }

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

  const leyendo =
    camaraActiva &&
    permiso?.granted === true &&
    escanerAbierto &&
    estado.tipo === 'listo' &&
    sesionId !== null;

  return (
    <ScrollView
      contentContainerStyle={[
        estilos.contenido,
        compacto && estilos.contenidoCompacto,
        {
          paddingTop: margenes.top + (compacto ? spacing.md : spacing.lg),
          paddingBottom: margenes.bottom + (compacto ? spacing.lg : spacing.xl),
        },
      ]}
      style={estilos.pantalla}
    >
      <View style={[estilos.cabeceraFila, compacto && estilos.cabeceraFilaCompacta]}>
        <View style={[estilos.cabecera, compacto && estilos.cabeceraCompacta]}>
          <Text style={estilos.etiqueta}>Coach</Text>
          <Text accessibilityRole="header" style={estilos.titulo}>
            Mi clase
          </Text>
          {compacto ? null : (
            <Text style={estilos.entradilla}>
              Revisá tus clases asignadas y escaneá la asistencia desde que empieza la clase.
            </Text>
          )}
        </View>
        {salirEnCabecera ? (
          <Pressable
            accessibilityLabel="Cerrar sesión"
            accessibilityRole="button"
            disabled={cerrarSesion.isPending}
            onPress={() => cerrarSesion.mutate()}
            style={({ pressed }) => [
              estilos.botonSalir,
              compacto && estilos.botonSalirCompacto,
              pressed && estilos.botonPresionado,
            ]}
          >
            <Text style={estilos.textoSalir}>
              {cerrarSesion.isPending ? 'Saliendo…' : 'Cerrar sesión'}
            </Text>
          </Pressable>
        ) : null}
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
            <View style={[estilos.filaTituloGrupo, compacto && estilos.filaTituloGrupoCompacta]}>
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
                    setAhora(new Date());
                    setSesionIdSeleccionada(sesion.id);
                  }}
                  style={[
                    estilos.sesion,
                    compacto && estilos.sesionCompacta,
                    activa && estilos.sesionActiva,
                  ]}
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
                {escanerAbierto && camaraActiva && permiso?.granted ? (
                  <CameraView
                    barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                    facing="back"
                    onBarcodeScanned={leyendo ? ({ data }) => alLeerCodigo(data) : undefined}
                    style={StyleSheet.absoluteFill}
                  />
                ) : (
                  <View style={[estilos.avisoCamara, compacto && estilos.avisoCamaraCompacto]}>
                    {!escanerAbierto ? (
                      <>
                        <Text style={estilos.avisoTitulo}>Escáner cerrado hasta el inicio</Text>
                        <Text style={estilos.avisoTexto}>
                          {`${sesionElegida.claseNombre} empieza a las ${FORMATO_HORA.format(
                            new Date(sesionElegida.inicio),
                          )}. ${
                            camaraActiva
                              ? 'La cámara se habilita sola a esa hora.'
                              : 'Podés activar la cámara desde esa hora.'
                          }`}
                        </Text>
                      </>
                    ) : solicitandoCamara ? (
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

              {estado.tipo === 'enviando' ? (
                <Text accessibilityLiveRegion="polite" style={estilos.estadoEscaner}>
                  Registrando asistencia…
                </Text>
              ) : null}

              {estado.tipo === 'resultado' ? (
                <ResultadoEscaneoMiClase alEscanearOtro={reiniciar} resultado={estado.resultado} />
              ) : null}

              {escanerAbierto && camaraActiva && permiso?.granted ? (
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
  contenidoCompacto: {
    gap: spacing.md,
    paddingHorizontal: spacing.md,
  },
  cabeceraFila: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  cabeceraFilaCompacta: {
    gap: spacing.sm,
  },
  cabecera: {
    flex: 1,
    gap: spacing.xs,
    minWidth: 220,
  },
  // En el teléfono la cabecera ocupa su propia fila y la salida baja completa debajo: el título
  // nunca comparte ancho con el botón y la muesca no recorta nada.
  cabeceraCompacta: {
    flexBasis: '100%',
    minWidth: 0,
  },
  botonSalir: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  botonSalirCompacto: {
    flexBasis: '100%',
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
  filaTituloGrupoCompacta: {
    flexWrap: 'wrap',
    gap: spacing.xs,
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
  sesionCompacta: {
    gap: spacing.sm,
    paddingHorizontal: spacing.smPlus,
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
    flexShrink: 0,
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
  avisoCamaraCompacto: {
    paddingHorizontal: spacing.md,
  },
  estadoEscaner: {
    ...typography.label,
    color: colors.textMuted,
    textAlign: 'center',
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
