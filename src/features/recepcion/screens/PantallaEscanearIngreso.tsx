import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { colors, radii, spacing, typography } from '@/theme';

import { MENSAJE_ACCESO_NO_REGISTRADO, RechazoAcceso } from '../domain/RechazoAcceso';
import { useRegistrarAcceso } from '../hooks/useRegistrarAcceso';

/** Estado del escaneo; un pase solo se valida cuando la pantalla está en `listo`. */
type EstadoEscaneo =
  | { tipo: 'listo' }
  | { tipo: 'enviando' }
  | { tipo: 'registrado'; socioId: string }
  | { tipo: 'rechazado'; mensaje: string };

/**
 * Pantalla de recepción para registrar el ingreso de un socio escaneando su pase.
 *
 * La pantalla no decide si el ingreso es válido: envía el token al servidor, que valida la
 * membresía, consume el pase y deja el registro en `accesos_gimnasio`. Después de cada
 * resultado se bloquea la lectura hasta que el personal confirme con «Escanear otro», para
 * que un mismo pase no se envíe dos veces por el temblor de la cámara.
 *
 * @returns La pantalla completa de escaneo de ingreso.
 */
export function PantallaEscanearIngreso() {
  const margenes = useSafeAreaInsets();
  const navegacion = useRouter();
  const [permiso, pedirPermiso] = useCameraPermissions();
  const registrar = useRegistrarAcceso();
  const [estado, setEstado] = useState<EstadoEscaneo>({ tipo: 'listo' });
  const lecturaBloqueada = useRef(false);

  const alLeerCodigo = useCallback(
    (token: string) => {
      if (lecturaBloqueada.current) {
        return;
      }

      lecturaBloqueada.current = true;
      setEstado({ tipo: 'enviando' });

      registrar.mutate(token, {
        onSuccess: (acceso) => setEstado({ tipo: 'registrado', socioId: acceso.socioId }),
        onError: (error) =>
          setEstado({
            tipo: 'rechazado',
            mensaje:
              error instanceof RechazoAcceso && error.message
                ? error.message
                : MENSAJE_ACCESO_NO_REGISTRADO,
          }),
      });
    },
    [registrar],
  );

  const reiniciar = () => {
    lecturaBloqueada.current = false;
    setEstado({ tipo: 'listo' });
  };

  const leyendo = estado.tipo === 'listo';

  return (
    <View style={[estilos.pantalla, { paddingTop: margenes.top }]}>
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

      <View style={estilos.contenido}>
        <Text style={estilos.titulo}>Ingreso al gimnasio</Text>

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

        {estado.tipo === 'enviando' ? (
          <View accessibilityLiveRegion="polite" style={estilos.espera}>
            <ActivityIndicator color={colors.text} />
            <Text style={estilos.esperaTexto}>Registrando ingreso…</Text>
          </View>
        ) : null}

        {estado.tipo === 'registrado' ? (
          <View
            accessibilityLiveRegion="polite"
            accessible
            accessibilityLabel="Ingreso registrado"
            style={[estilos.resultado, estilos.resultadoExito]}
          >
            <Text style={estilos.resultadoTitulo}>Ingreso registrado</Text>
            <Text style={estilos.resultadoDetalle}>Socio {estado.socioId.slice(0, 8)}</Text>
            <Boton alPresionar={reiniciar} estilo={estilos.botonResultado} titulo="Escanear otro" />
          </View>
        ) : null}

        {estado.tipo === 'rechazado' ? (
          <View
            accessibilityLiveRegion="polite"
            accessible
            accessibilityLabel={`Ingreso rechazado: ${estado.mensaje}`}
            style={[estilos.resultado, estilos.resultadoRechazo]}
          >
            <Text style={[estilos.resultadoTitulo, estilos.textoRechazo]}>No se registró</Text>
            <Text style={estilos.resultadoDetalle}>{estado.mensaje}</Text>
            <Boton
              alPresionar={reiniciar}
              estilo={estilos.botonResultado}
              titulo="Escanear otro"
              variante="secundario"
            />
          </View>
        ) : null}

        <Text style={estilos.pie}>El pase es de un solo uso y dura 5 minutos.</Text>
      </View>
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
    alignSelf: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
    maxWidth: 640,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    width: '100%',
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
  contenido: {
    alignSelf: 'center',
    flex: 1,
    gap: spacing.md,
    maxWidth: 640,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    width: '100%',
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
    maxWidth: 380,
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
  botonPermiso: {
    marginTop: spacing.sm,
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
  resultadoTitulo: {
    ...typography.subtitle,
    color: colors.text,
  },
  textoRechazo: {
    color: colors.danger,
  },
  resultadoDetalle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  botonResultado: {
    marginTop: spacing.sm,
  },
  pie: {
    ...typography.label,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
