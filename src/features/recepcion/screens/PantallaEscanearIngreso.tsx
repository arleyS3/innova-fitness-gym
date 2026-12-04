import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { FiltroTemporal } from '@/components/atoms/FiltroTemporal';
import { useAvisos } from '@/components/organisms/AvisoFlotante';
import { colors, radii, spacing, typography } from '@/theme';

import type { AccesoRegistrado } from '../domain/AccesoRegistrado';
import { MENSAJE_ACCESO_NO_REGISTRADO } from '../domain/RechazoAcceso';
import {
  camaraRecordada,
  detectarCamaras,
  fijarCamaraEnElNavegador,
  nombreDeCamara,
  ofreceSelector,
  recordarCamara,
  resolverCamara,
  type CamaraDisponible,
  type EleccionCamara,
  type MotivoSinCamaraWeb,
} from '../domain/seleccionCamara';
import { useRegistrarAcceso } from '../hooks/useRegistrarAcceso';
import { ResultadoEscaneoIngreso, type ResultadoIngreso } from './ResultadoEscaneoIngreso';

/** Ancho por debajo del cual la pantalla usa su composición compacta de teléfono. */
const ANCHO_COMPACTO = 600;

/** Mensaje del rechazo: el motivo concreto del servidor viaja en el detalle. */
const MENSAJE_INGRESO_RECHAZADO = 'No se registró el ingreso';

/** Ancho máximo del marco del escáner, también en el panel de escritorio. */
const ANCHO_MARCO = 380;

/**
 * La web solo abre la cámara en un contexto seguro; en el teléfono nativo no hay nada que detectar.
 */
const esWeb = Platform.OS === 'web';

/**
 * Explicación de cada motivo por el que la web no ofrece ninguna cámara.
 *
 * No es el aviso de permiso: acá el permiso puede estar concedido y aun así no haber cámara, o no
 * haber forma de pedirla. Cada motivo dice qué puede hacer el operador, en vez de ofrecer un botón
 * que no va a servir.
 */
const MENSAJES_SIN_CAMARA: Record<MotivoSinCamaraWeb, string> = {
  sin_contexto_seguro:
    'El navegador solo presta la cámara en una conexión segura. Abrí el panel con https:// o desde localhost.',
  sin_api:
    'Este navegador no le presta la cámara a la página. Probá con Chrome, Edge o Safari actualizados.',
  sin_lista: 'No pudimos leer la lista de cámaras. Recargá la página y volvé a intentar.',
  sin_dispositivos:
    'La computadora no reporta ninguna cámara conectada. Enchufá la del teléfono o la webcam y volvé a intentar.',
};

/**
 * Traduce el ingreso confirmado por el servidor al aviso de éxito.
 *
 * El pase se consume en la misma llamada que registra el acceso, así que el detalle lo dice para
 * que el mostrador no tenga que volver a escanearlo esperando otra confirmación.
 *
 * @param acceso - Socio cuyo pase consumió el servidor.
 * @returns El resultado registrado con su aviso de éxito.
 */
export function resultadoDeAcceso(acceso: AccesoRegistrado): ResultadoIngreso {
  return {
    tipo: 'registrado',
    aviso: {
      detalle: `Socio ${acceso.socioId.slice(0, 8)} · El pase quedó consumido.`,
      mensaje: 'Ingreso registrado',
      tono: 'exito',
    },
  };
}

/**
 * Traduce el rechazo del servidor al aviso de error.
 *
 * El pase de acceso es de un solo uso: al validarse se borra, así que repetirlo vuelve a dar
 * «Pase inexistente». El backend no distingue un estado neutral de «ya estaba registrado», por eso
 * aquí todo rechazo es un error con su motivo real y nunca un aviso informativo.
 *
 * @param mensaje - Motivo que devolvió el servidor.
 * @returns El rechazo con su aviso de error.
 */
export function resultadoDeRechazoIngreso(mensaje: string): ResultadoIngreso {
  return {
    tipo: 'rechazado',
    aviso: {
      detalle: mensaje.trim() || MENSAJE_ACCESO_NO_REGISTRADO,
      mensaje: MENSAJE_INGRESO_RECHAZADO,
      tono: 'error',
    },
  };
}

/**
 * Extrae el motivo de un rechazo sin ocultar el texto del servidor.
 *
 * `SupabaseRegistroAccesoRepository` ya entrega un `RechazoAcceso` con el mensaje original, y
 * cualquier otro error de la mutación conserva su propio mensaje. Sólo cuando no hay detalle se
 * usa el mensaje genérico, para que el mostrador nunca vea un aviso vacío.
 *
 * @param error - Error recibido de la mutación, de tipo desconocido.
 * @returns El motivo del servidor o el mensaje genérico.
 */
export function motivoDeRechazo(error: unknown): string {
  const mensaje = error instanceof Error ? error.message.trim() : '';

  return mensaje || MENSAJE_ACCESO_NO_REGISTRADO;
}

/** Estado del escaneo; un pase solo se valida cuando la pantalla está en `listo`. */
type EstadoEscaneo =
  { tipo: 'listo' } | { tipo: 'enviando' } | { tipo: 'resultado'; resultado: ResultadoIngreso };

/**
 * Pantalla de recepción para registrar el ingreso de un socio escaneando su pase.
 *
 * La pantalla no decide si el ingreso es válido: envía el token al servidor, que valida la
 * membresía, consume el pase y deja el registro en `accesos_gimnasio`. El resultado sale en el
 * aviso flotante compartido del panel —el éxito con su check, el rechazo con el motivo real— y el
 * escáner queda en pausa hasta que el personal confirme con «Escanear otro», que sigue junto al
 * marco de la cámara para que el aviso pueda cerrarse sin perder el control.
 *
 * En el teléfono la pantalla usa el margen compacto y respeta la muesca y la barra gestual; en
 * escritorio conserva el margen amplio y el tope del marco. La misma pantalla se dibuja desde
 * `/recepcion/ingreso` y desde el panel de administración, sin props.
 *
 * La cámara es la que el equipo tiene mejor a mano: en la web se prefiere la del teléfono
 * expuesta por USB y se vuelve a la de la computadora cuando no hay ninguna así, con un selector
 * para cambiarla cuando hay más de una. En el teléfono nativo no hay selector ni detección: se
 * sigue abriendo la cámara trasera. La elección y la detección viven en `seleccionCamara`.
 *
 * @returns La pantalla completa de escaneo de ingreso.
 */
export function PantallaEscanearIngreso() {
  const margenes = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compacto = width < ANCHO_COMPACTO;
  const navegacion = useRouter();
  const [permiso, pedirPermiso] = useCameraPermissions();
  const registrar = useRegistrarAcceso();
  const { avisar } = useAvisos();
  const [estado, setEstado] = useState<EstadoEscaneo>({ tipo: 'listo' });
  const lecturaBloqueada = useRef(false);
  const [camaras, setCamaras] = useState<CamaraDisponible[]>([]);
  const [motivoSinCamara, setMotivoSinCamara] = useState<MotivoSinCamaraWeb | null>(null);
  const [elegida, setElegida] = useState<EleccionCamara>({ id: null, motivo: 'sistema' });
  const [descartadas, setDescartadas] = useState<string[]>([]);
  const [ultimaQueFunciono, setUltimaQueFunciono] = useState<string | null>(null);
  const restaurarCamara = useRef<() => void>(() => {});

  const fijarCamara = useCallback((eleccion: EleccionCamara) => {
    restaurarCamara.current();
    restaurarCamara.current = esWeb ? fijarCamaraEnElNavegador(eleccion.id) : () => {};
  }, []);

  const decidirCamara = useCallback(
    (
      disponibles: readonly CamaraDisponible[],
      opciones: { preferida?: string | null; descartadas?: readonly string[] },
    ) => {
      const siguiente = resolverCamara(disponibles, opciones);

      // La restricción se instala antes de que la cámara se dibuje: la petición del navegador
      // tiene que llevar ya el dispositivo elegido.
      fijarCamara(siguiente);
      setElegida(siguiente);
    },
    [fijarCamara],
  );

  useEffect(() => {
    if (!esWeb || !permiso?.granted) return;

    let vigente = true;

    void detectarCamaras().then((resultado) => {
      if (!vigente) return;

      if (resultado.tipo === 'camaras') {
        decidirCamara(resultado.camaras, { preferida: camaraRecordada() });
        setCamaras(resultado.camaras);
        setMotivoSinCamara(null);
        return;
      }

      setCamaras([]);

      if (resultado.motivo !== 'nativo') {
        setMotivoSinCamara(resultado.motivo);
      }
    });

    return () => {
      vigente = false;
    };
  }, [permiso?.granted, decidirCamara]);

  useEffect(() => {
    return () => {
      restaurarCamara.current();
    };
  }, []);

  const alLeerCodigo = useCallback(
    (token: string) => {
      if (lecturaBloqueada.current) {
        return;
      }

      lecturaBloqueada.current = true;
      setEstado({ tipo: 'enviando' });

      registrar.mutate(token, {
        onSuccess: (acceso) => {
          const resultado = resultadoDeAcceso(acceso);

          setEstado({ tipo: 'resultado', resultado });
          avisar(resultado.aviso);
        },
        onError: (error) => {
          const resultado = resultadoDeRechazoIngreso(motivoDeRechazo(error));

          setEstado({ tipo: 'resultado', resultado });
          avisar(resultado.aviso);
        },
      });
    },
    [avisar, registrar],
  );

  const reiniciar = () => {
    lecturaBloqueada.current = false;
    setEstado({ tipo: 'listo' });
  };

  const alElegirCamara = useCallback(
    (id: string) => {
      // Elegir a mano una cámara que había fallado la vuelve a intentar: quizá ya está enchufada.
      const sinElDescarte = descartadas.filter((fallida) => fallida !== id);

      recordarCamara(id);
      setDescartadas(sinElDescarte);
      setMotivoSinCamara(null);
      decidirCamara(camaras, { descartadas: sinElDescarte, preferida: id });
    },
    [camaras, decidirCamara, descartadas],
  );

  const alArrancarCamara = useCallback(() => {
    // Antes de detectar, la cámara montada es la del sistema y no tiene `deviceId`: recordarla
    // borraría la cámara que el operador eligió en su visita anterior. Solo se recuerda un
    // dispositivo concreto, y la última que arrancó sí puede ser la del sistema.
    if (elegida.id) {
      recordarCamara(elegida.id);
    }

    setUltimaQueFunciono(elegida.id);
  }, [elegida.id]);

  const alFallarArranque = useCallback(() => {
    const fallida = elegida.id;

    // Ninguna cámara arrancó: no hay elección que descartar ni otra a la que volver, así que se
    // muestra el aviso de siempre en vez de dejar el marco en blanco.
    if (!fallida) {
      setMotivoSinCamara('sin_dispositivos');
      return;
    }

    // Se vuelve a la última cámara que arrancó y la que falló no se reintenta sola.
    const nuevas = descartadas.includes(fallida) ? descartadas : [...descartadas, fallida];

    recordarCamara(ultimaQueFunciono);
    setDescartadas(nuevas);
    decidirCamara(camaras, { descartadas: nuevas, preferida: ultimaQueFunciono });
  }, [camaras, decidirCamara, descartadas, elegida.id, ultimaQueFunciono]);

  const leyendo = estado.tipo === 'listo';
  const sinCamara = permiso?.granted === true && motivoSinCamara !== null;
  const indiceEnUso = camaras.findIndex((camara) => camara.id === elegida.id);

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
      <View style={estilos.encabezado}>
        <Pressable
          accessibilityLabel="Volver"
          accessibilityRole="button"
          onPress={() => navegacion.back()}
          style={({ pressed }) => [estilos.volver, pressed && estilos.presionado]}
        >
          <Text style={estilos.flecha}>‹</Text>
        </Pressable>
        <Text style={estilos.encabezadoTitulo}>Recepción</Text>
        <View style={estilos.hueco} />
      </View>

      <View style={[estilos.cuerpo, compacto && estilos.cuerpoCompacto]}>
        <Text accessibilityRole="header" style={estilos.titulo}>
          Ingreso al gimnasio
        </Text>

        <View style={estilos.marco}>
          {permiso?.granted ? (
            sinCamara ? (
              <View style={[estilos.avisoCamara, compacto && estilos.avisoCamaraCompacto]}>
                <Text style={estilos.avisoTitulo}>No hay cámara disponible</Text>
                <Text style={estilos.avisoTexto}>
                  {motivoSinCamara === null ? '' : MENSAJES_SIN_CAMARA[motivoSinCamara]}
                </Text>
              </View>
            ) : (
              <CameraView
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                facing="back"
                key={elegida.id ?? 'camara-del-sistema'}
                onBarcodeScanned={leyendo ? ({ data }) => alLeerCodigo(data) : undefined}
                onCameraReady={alArrancarCamara}
                onMountError={alFallarArranque}
                style={StyleSheet.absoluteFill}
              />
            )
          ) : (
            <View style={[estilos.avisoCamara, compacto && estilos.avisoCamaraCompacto]}>
              {permiso === null ? (
                <ActivityIndicator color={colors.text} />
              ) : (
                <>
                  <Text style={estilos.avisoTitulo}>Necesitamos la cámara</Text>
                  <Text style={estilos.avisoTexto}>
                    {permiso.canAskAgain
                      ? 'Concedé el permiso para leer el pase del socio.'
                      : 'Habilitá la cámara desde los ajustes del teléfono y volvé a intentar.'}
                  </Text>
                  {permiso.canAskAgain ? (
                    <Boton
                      alPresionar={() => void pedirPermiso()}
                      estilo={estilos.botonPermiso}
                      etiquetaAccesible="Conceder permiso de cámara"
                      titulo="Permitir cámara"
                    />
                  ) : null}
                </>
              )}
            </View>
          )}
        </View>

        {esWeb && ofreceSelector(camaras) ? (
          <View style={estilos.selector}>
            <Text style={estilos.selectorTitulo}>Cámara</Text>
            <ScrollView
              contentContainerStyle={estilos.selectorOpciones}
              horizontal
              showsHorizontalScrollIndicator={false}
            >
              {camaras.map((camara, indice) => (
                <FiltroTemporal
                  alPresionar={() => alElegirCamara(camara.id)}
                  etiqueta={nombreDeCamara(camara, indice)}
                  etiquetaAccesible={`Usar la cámara ${nombreDeCamara(camara, indice)}`}
                  key={camara.id}
                  seleccionado={camara.id === elegida.id}
                />
              ))}
            </ScrollView>
            <Text style={estilos.selectorDetalle}>
              En uso:{' '}
              {indiceEnUso === -1
                ? 'la cámara que elija el sistema'
                : nombreDeCamara(camaras[indiceEnUso], indiceEnUso)}
            </Text>
          </View>
        ) : null}

        {estado.tipo === 'enviando' ? (
          <View accessibilityLiveRegion="polite" style={estilos.espera}>
            <ActivityIndicator color={colors.text} />
            <Text style={estilos.esperaTexto}>Registrando ingreso…</Text>
          </View>
        ) : null}

        {estado.tipo === 'resultado' ? (
          <ResultadoEscaneoIngreso alEscanearOtro={reiniciar} resultado={estado.resultado} />
        ) : null}

        <Text style={estilos.pie}>El pase es de un solo uso y dura 5 minutos.</Text>
      </View>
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
    maxWidth: 640,
    paddingHorizontal: spacing.lg,
    width: '100%',
  },
  contenidoCompacto: {
    gap: spacing.md,
    paddingHorizontal: spacing.md,
  },
  encabezado: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  volver: {
    alignItems: 'center',
    borderRadius: radii.md,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  presionado: {
    backgroundColor: colors.surface,
  },
  flecha: {
    color: colors.text,
    fontSize: 28,
    lineHeight: 32,
  },
  encabezadoTitulo: {
    ...typography.label,
    color: colors.textMuted,
  },
  hueco: {
    width: 44,
  },
  cuerpo: {
    flex: 1,
    gap: spacing.md,
  },
  cuerpoCompacto: {
    gap: spacing.sm,
  },
  titulo: {
    ...typography.title,
    color: colors.text,
  },
  marco: {
    alignSelf: 'center',
    aspectRatio: 1,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    maxWidth: ANCHO_MARCO,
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
  avisoCamaraCompacto: {
    paddingHorizontal: spacing.md,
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
  botonPermiso: {
    marginTop: spacing.sm,
  },
  selector: {
    alignSelf: 'center',
    gap: spacing.xs,
    maxWidth: ANCHO_MARCO,
    width: '100%',
  },
  selectorTitulo: {
    ...typography.label,
    color: colors.textMuted,
  },
  selectorOpciones: {
    flexDirection: 'row',
    gap: spacing.xs,
    paddingRight: spacing.xs,
  },
  selectorDetalle: {
    ...typography.label,
    color: colors.textSecondary,
  },
  espera: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    paddingVertical: spacing.md,
  },
  esperaTexto: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  pie: {
    ...typography.label,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
