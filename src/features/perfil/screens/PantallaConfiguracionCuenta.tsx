import { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
} from 'react-native';
import { Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { FiltroTemporal } from '@/components/atoms/FiltroTemporal';
import { BarraSuperiorSocio } from '@/components/organisms/BarraSuperiorSocio';
import { useUsuarioActual } from '@/features/autenticacion';
import type { TipoNotificacion } from '@/features/notificaciones/domain/Notificacion';
import {
  colors,
  fontFamily,
  radii,
  spacing,
  useDispositivoSocio,
  useEstiloContenidoSocio,
} from '@/theme';

import {
  borradorDesdeDatosPersonales,
  validarDatosPersonales,
  type BorradorDatosPersonales,
  type DatosPersonales,
  type ErroresDatosPersonales,
} from '../domain/datosPersonales';
import {
  alternarPreferencia,
  ETIQUETAS_AVISO,
  TIPOS_AVISO,
  type PreferenciaAviso,
} from '../domain/preferenciasAviso';
import { useDatosPersonales } from '../hooks/useDatosPersonales';
import {
  useGuardarConfiguracionCuenta,
  type ConfiguracionCuenta,
} from '../hooks/useGuardarConfiguracionCuenta';
import { usePreferenciasAviso } from '../hooks/usePreferenciasAviso';

/** Etiqueta de cada opción de objetivo de peso, en el orden en que se muestran. */
const OPCIONES_OBJETIVO: { valor: BorradorDatosPersonales['objetivoPeso']; etiqueta: string }[] = [
  { valor: 'bajar', etiqueta: 'Bajar' },
  { valor: 'subir', etiqueta: 'Subir' },
  { valor: 'mantener', etiqueta: 'Mantener' },
  { valor: '', etiqueta: 'Sin definir' },
];

/** Lo que el formulario edita: los datos personales y la decisión de cada tipo de aviso. */
type BorradorCuenta = {
  datos: BorradorDatosPersonales;
  preferencias: PreferenciaAviso[];
};

/** Último valor confirmado por la base, con los datos ya normalizados. */
type DatosConfirmados = {
  datos: DatosPersonales;
  preferencias: PreferenciaAviso[];
};

/** Props de la pantalla de Configuración de cuenta. */
type PropiedadesPantallaConfiguracionCuenta = {
  /**
   * Se llama al cancelar la edición.
   *
   * La ruta lo usa para volver a Perfil; sin ruta, cancelar sólo descarta el borrador.
   */
  alCancelar?: () => void;
};

/** Props del formulario de Configuración de cuenta. */
type PropiedadesFormularioConfiguracionCuenta = {
  /** Datos personales que había en la base al abrir la pantalla. */
  datosIniciales: DatosPersonales;
  /** Preferencias de aviso que había en la base al abrir la pantalla. */
  preferenciasIniciales: PreferenciaAviso[];
  /** Correo de acceso de la cuenta; sólo se muestra. */
  correo: string | null;
  /** Indica si hay un guardado en curso. */
  guardando: boolean;
  /** Guarda en la base los datos y las preferencias ya validados. */
  alGuardar: (configuracion: ConfiguracionCuenta) => Promise<void>;
  /** Se llama al cancelar, para que la ruta vuelva a Perfil. */
  alCancelar?: () => void;
};

type PropiedadesCampoTexto = {
  etiqueta: string;
  valor: string;
  alCambiar: (valor: string) => void;
  error?: string;
  ayuda?: string;
  marcador?: string;
  tipoTeclado?: KeyboardTypeOptions;
  editable?: boolean;
};

/**
 * Campo de texto con etiqueta, ayuda y error por campo.
 *
 * @param props - Etiqueta, valor, error y ayuda del campo.
 * @param props.etiqueta - Nombre visible del campo.
 * @param props.valor - Texto actual.
 * @param props.alCambiar - Notifica cada cambio de texto.
 * @param props.error - Mensaje de validación del campo, si lo tiene.
 * @param props.ayuda - Texto de apoyo bajo la etiqueta.
 * @param props.marcador - Ejemplo que se muestra mientras el campo está vacío.
 * @param props.tipoTeclado - Teclado que abre el dispositivo.
 * @param props.editable - Indica si se puede escribir en el campo.
 * @returns La fila del formulario.
 */
function CampoTexto({
  etiqueta,
  valor,
  alCambiar,
  error,
  ayuda,
  marcador,
  tipoTeclado,
  editable = true,
}: PropiedadesCampoTexto) {
  return (
    <View style={estilos.campo}>
      <Text style={estilos.etiquetaCampo}>{etiqueta}</Text>
      {ayuda ? <Text style={estilos.ayudaCampo}>{ayuda}</Text> : null}
      <TextInput
        accessibilityLabel={etiqueta}
        editable={editable}
        keyboardType={tipoTeclado}
        onChangeText={alCambiar}
        placeholder={marcador}
        placeholderTextColor={colors.textMuted}
        style={[estilos.entrada, error ? estilos.entradaConError : null]}
        value={valor}
      />
      {error ? (
        <Text accessibilityLiveRegion="polite" style={estilos.textoError}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Configuración de cuenta del socio: datos personales y avisos internos.
 *
 * Los datos personales se guardan con la función validada `actualizar_datos_personales`, que
 * vuelve a validar del lado del servidor y toca sólo la fila del titular. Los avisos se guardan
 * por tipo en `preferencia_aviso`; la lista de Notificaciones deja de mostrar los tipos apagados.
 * Límite conocido del MVP: la base sigue generando el aviso, la cuenta deja de verlo; push, SMS y
 * correo quedan fuera de alcance.
 *
 * El formulario sólo se monta cuando las dos consultas tienen datos, y se monta con la cuenta
 * como `key`: así nace con los valores guardados y no los vuelve a leer en cada recarga.
 *
 * @param props - Props de la pantalla.
 * @param props.alCancelar - Se llama al cancelar, para que la ruta vuelva a Perfil.
 * @returns La pantalla con el formulario y los interruptores de avisos.
 */
export function PantallaConfiguracionCuenta({
  alCancelar,
}: PropiedadesPantallaConfiguracionCuenta) {
  const insets = useSafeAreaInsets();
  const { esEscritorio } = useDispositivoSocio();
  const contenedor = useEstiloContenidoSocio();
  const usuarioQuery = useUsuarioActual();
  const usuarioId = usuarioQuery.data?.identificador;
  const datosQuery = useDatosPersonales(usuarioId);
  const preferenciasQuery = usePreferenciasAviso(usuarioId);
  const guardarConfiguracion = useGuardarConfiguracionCuenta(usuarioId);

  const consultasFallidas = datosQuery.isError || preferenciasQuery.isError;
  const cargando = !consultasFallidas && (datosQuery.isPending || preferenciasQuery.isPending);
  const datos = datosQuery.data;
  const preferencias = preferenciasQuery.data;

  return (
    <View style={estilos.pantalla}>
      <Stack.Screen options={{ headerShown: !esEscritorio, title: 'Configuración de cuenta' }} />

      {esEscritorio ? (
        <BarraSuperiorSocio
          subtitulo="Tus datos personales y los avisos que querés recibir"
          titulo="Configuración de cuenta"
        />
      ) : null}

      <ScrollView
        contentContainerStyle={[
          estilos.contenido,
          contenedor,
          { paddingBottom: insets.bottom + spacing.xl },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {cargando ? (
          <Text accessibilityLiveRegion="polite" style={estilos.cargando}>
            Cargando tu configuración…
          </Text>
        ) : consultasFallidas || !datos || !preferencias ? (
          <View style={estilos.tarjetaError}>
            <Text style={estilos.tituloError}>No pudimos cargar tu configuración</Text>
            <Text style={estilos.descripcionError}>
              Ocurrió un problema al consultar tus datos. Verificá tu conexión e intentá de nuevo.
            </Text>
            <Boton
              alPresionar={() => {
                void datosQuery.refetch();
                void preferenciasQuery.refetch();
              }}
              estilo={estilos.accionError}
              titulo="Reintentar"
              variante="secundario"
            />
          </View>
        ) : (
          <FormularioConfiguracionCuenta
            alCancelar={alCancelar}
            alGuardar={(configuracion) => guardarConfiguracion.mutateAsync(configuracion)}
            correo={usuarioQuery.data?.correoElectronico ?? null}
            datosIniciales={datos}
            guardando={guardarConfiguracion.isPending}
            key={usuarioId}
            preferenciasIniciales={preferencias}
          />
        )}
      </ScrollView>
    </View>
  );
}

/**
 * Formulario editable de Configuración de cuenta.
 *
 * Guarda su propio borrador y lo inicializa una sola vez con lo que llega del servidor: así una
 * recarga en segundo plano, o el refresco que dispara el propio guardado, no pisa lo que la
 * persona está escribiendo. La pantalla lo monta recién cuando hay datos y con la cuenta como
 * `key`, de modo que sólo un cambio de cuenta rearma el borrador con los valores guardados.
 * «Cancelar» devuelve el borrador al último valor confirmado por la base, que es el inicial hasta
 * el primer guardado y el recién guardado después.
 *
 * @param props - Valores iniciales y acciones del formulario.
 * @param props.datosIniciales - Datos personales recibidos del servidor al montar.
 * @param props.preferenciasIniciales - Preferencias recibidas del servidor al montar.
 * @param props.correo - Correo de acceso de la cuenta.
 * @param props.guardando - Indica si hay un guardado en curso.
 * @param props.alGuardar - Guarda los datos y las preferencias ya validados.
 * @param props.alCancelar - Se llama al cancelar la edición.
 * @returns Las tarjetas de datos personales y avisos con sus acciones.
 */
export function FormularioConfiguracionCuenta({
  datosIniciales,
  preferenciasIniciales,
  correo,
  guardando,
  alGuardar,
  alCancelar,
}: PropiedadesFormularioConfiguracionCuenta) {
  const [guardado, setGuardado] = useState<DatosConfirmados>(() => ({
    datos: { ...datosIniciales },
    preferencias: [...preferenciasIniciales],
  }));
  const [borrador, setBorrador] = useState<BorradorCuenta>(() => ({
    datos: borradorDesdeDatosPersonales(datosIniciales),
    preferencias: [...preferenciasIniciales],
  }));
  const [errores, setErrores] = useState<ErroresDatosPersonales>({});
  const [errorGuardado, setErrorGuardado] = useState('');
  const [confirmacion, setConfirmacion] = useState('');

  function cambiarDatos(cambio: Partial<BorradorDatosPersonales>) {
    setBorrador((actual) => ({ ...actual, datos: { ...actual.datos, ...cambio } }));
    setErrores({});
    setErrorGuardado('');
    setConfirmacion('');
  }

  function cambiarPreferencia(tipo: TipoNotificacion) {
    setBorrador((actual) => ({
      ...actual,
      preferencias: alternarPreferencia(actual.preferencias, tipo),
    }));
    setErrorGuardado('');
    setConfirmacion('');
  }

  function cancelar() {
    // Cancelar descarta lo escrito y deja a la vista el último valor guardado: un guardado
    // fallido o una edición abandonada nunca dejan datos a medio camino.
    setBorrador({
      datos: borradorDesdeDatosPersonales(guardado.datos),
      preferencias: [...guardado.preferencias],
    });
    setErrores({});
    setErrorGuardado('');
    setConfirmacion('');
    alCancelar?.();
  }

  async function guardar() {
    const validacion = validarDatosPersonales(borrador.datos);

    setErrores(validacion.errores);
    setErrorGuardado('');
    setConfirmacion('');

    if (!validacion.valido) {
      return;
    }

    const preferencias = [...borrador.preferencias];

    try {
      await alGuardar({ datos: validacion.datos, preferencias });
      setGuardado({ datos: { ...validacion.datos }, preferencias: [...preferencias] });
      setConfirmacion('Guardado. Tus datos actualizados se ven en tu Perfil.');
    } catch (fallo) {
      setErrorGuardado(fallo instanceof Error ? fallo.message : String(fallo));
    }
  }

  return (
    <>
      <View style={estilos.tarjeta}>
        <Text accessibilityRole="header" style={estilos.tituloSeccion}>
          Datos personales
        </Text>
        <Text style={estilos.ayudaSeccion}>
          Los cambios se reflejan en tu Perfil apenas los guardás.
        </Text>

        <CampoTexto
          editable={!guardando}
          error={errores.nombreVisible}
          etiqueta="Nombre visible"
          marcador="Ej. Valeria Ríos"
          alCambiar={(nombreVisible) => cambiarDatos({ nombreVisible })}
          valor={borrador.datos.nombreVisible}
        />

        <CampoTexto
          editable={!guardando}
          error={errores.telefono}
          etiqueta="Teléfono"
          ayuda="Opcional. Con el código de país si lo tenés a mano."
          marcador="Ej. +51 987 654 321"
          alCambiar={(telefono) => cambiarDatos({ telefono })}
          tipoTeclado="phone-pad"
          valor={borrador.datos.telefono}
        />

        <CampoTexto
          editable={!guardando}
          error={errores.fechaNacimiento}
          etiqueta="Fecha de nacimiento"
          ayuda="Opcional, en formato aaaa-mm-dd."
          marcador="Ej. 1994-03-12"
          alCambiar={(fechaNacimiento) => cambiarDatos({ fechaNacimiento })}
          valor={borrador.datos.fechaNacimiento}
        />

        <View style={estilos.campo}>
          <Text style={estilos.etiquetaCampo}>Objetivo de peso</Text>
          <Text style={estilos.ayudaCampo}>Opcional. Lo usás en tu progreso.</Text>
          <View style={estilos.opcionesObjetivo}>
            {OPCIONES_OBJETIVO.map((opcion) => (
              <FiltroTemporal
                alPresionar={() => cambiarDatos({ objetivoPeso: opcion.valor })}
                deshabilitado={guardando}
                etiqueta={opcion.etiqueta}
                key={opcion.etiqueta}
                seleccionado={borrador.datos.objetivoPeso === opcion.valor}
              />
            ))}
          </View>
          {errores.objetivoPeso ? (
            <Text accessibilityLiveRegion="polite" style={estilos.textoError}>
              {errores.objetivoPeso}
            </Text>
          ) : null}
        </View>

        <CampoTexto
          editable={!guardando}
          error={errores.tallaCm}
          etiqueta="Talla"
          ayuda="Opcional, en centímetros."
          marcador="Ej. 168"
          alCambiar={(tallaCm) => cambiarDatos({ tallaCm })}
          tipoTeclado="number-pad"
          valor={borrador.datos.tallaCm}
        />

        <Text style={estilos.notaCorreo}>
          Tu correo de acceso ({correo ?? 'sin correo'}) se administra desde tu cuenta y no se edita
          acá.
        </Text>
      </View>

      <View style={estilos.tarjeta}>
        <Text accessibilityRole="header" style={estilos.tituloSeccion}>
          Avisos internos
        </Text>
        <Text style={estilos.ayudaSeccion}>
          Elegí qué avisos querés seguir viendo en Notificaciones. Apagar uno deja de mostrarlo en
          la app; no cambia los correos ni los mensajes de tu cuenta.
        </Text>

        {TIPOS_AVISO.map((tipo) => (
          <View key={tipo} style={estilos.filaAviso}>
            <Text style={estilos.etiquetaAviso}>{ETIQUETAS_AVISO[tipo]}</Text>
            <Switch
              accessibilityLabel={`Avisos de ${ETIQUETAS_AVISO[tipo]}`}
              disabled={guardando}
              onValueChange={() => cambiarPreferencia(tipo)}
              thumbColor={colors.text}
              trackColor={{ false: colors.divider, true: colors.primary }}
              value={
                borrador.preferencias.find((preferencia) => preferencia.tipo === tipo)?.activo ??
                true
              }
            />
          </View>
        ))}
      </View>

      {errorGuardado ? (
        <View style={estilos.bannerError}>
          <Text accessibilityLiveRegion="polite" style={estilos.textoBannerError}>
            {errorGuardado}
          </Text>
        </View>
      ) : null}

      {confirmacion ? (
        <View style={estilos.bannerConfirmacion}>
          <Text accessibilityLiveRegion="polite" style={estilos.textoBannerConfirmacion}>
            {confirmacion}
          </Text>
        </View>
      ) : null}

      <View style={estilos.acciones}>
        <Boton
          alPresionar={cancelar}
          deshabilitado={guardando}
          estilo={estilos.botonCancelar}
          titulo="Cancelar"
          variante="secundario"
        />
        <Boton
          alPresionar={() => {
            void guardar();
          }}
          cargando={guardando}
          estilo={estilos.botonGuardar}
          titulo="Guardar"
        />
      </View>
    </>
  );
}

const estilos = StyleSheet.create({
  accionError: {
    marginTop: spacing.sm,
    minWidth: 160,
  },
  acciones: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'flex-end',
    marginTop: spacing.xs,
  },
  ayudaCampo: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12,
  },
  ayudaSeccion: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  bannerConfirmacion: {
    backgroundColor: colors.successVeil,
    borderColor: colors.successGlow,
    borderRadius: radii.md,
    borderWidth: 1,
    padding: spacing.md,
  },
  bannerError: {
    backgroundColor: colors.dangerVeil,
    borderColor: colors.dangerLine,
    borderRadius: radii.md,
    borderWidth: 1,
    padding: spacing.md,
  },
  botonCancelar: {
    minWidth: 130,
  },
  botonGuardar: {
    minWidth: 160,
  },
  campo: {
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  cargando: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 13,
    paddingVertical: spacing.xl,
    textAlign: 'center',
  },
  contenido: {
    paddingTop: spacing.md,
  },
  descripcionError: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  entrada: {
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 15,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  entradaConError: {
    borderColor: colors.danger,
  },
  etiquetaAviso: {
    color: colors.text,
    flex: 1,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 14,
  },
  etiquetaCampo: {
    color: colors.text,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 13,
  },
  filaAviso: {
    alignItems: 'center',
    borderTopColor: colors.divider,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 52,
  },
  notaCorreo: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12,
    lineHeight: 16,
    marginTop: spacing.sm,
  },
  opcionesObjetivo: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  pantalla: {
    backgroundColor: colors.background,
    flex: 1,
  },
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.xs,
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  tarjetaError: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.dangerLine,
    borderRadius: radii.xl,
    borderWidth: 1,
    gap: spacing.sm,
    marginTop: spacing.sm,
    padding: spacing.xl,
  },
  textoBannerConfirmacion: {
    color: colors.successSoft,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  textoBannerError: {
    color: colors.danger,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  textoError: {
    color: colors.danger,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 12,
  },
  tituloError: {
    color: colors.danger,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 16,
    textAlign: 'center',
  },
  tituloSeccion: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 17,
  },
});
