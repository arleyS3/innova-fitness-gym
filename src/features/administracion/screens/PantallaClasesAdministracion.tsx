import { useCallback, useEffect, useRef, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { CampoConEtiqueta } from '@/components/molecules/CampoConEtiqueta';
import { useAvisos } from '@/components/organisms/AvisoFlotante';
import { colors, radii, spacing, typography } from '@/theme';

import { EditorClaseModal, type FormularioClase } from '../components/EditorClaseModal';
import { TablaClasesAdministracion } from '../components/TablaClasesAdministracion';
import type { Clase } from '../domain/Clase';
import { codigoDesdeNombre } from '../domain/codigos';
import { filtrarClasesAdministracion } from '../domain/filtrarClasesAdministracion';
import { paginarClases } from '../domain/paginarClasesAdministracion';
import type { CampoClase } from '../domain/validacionClase';
import { validarClase } from '../domain/validacionClase';
import { useClasesAdministracion, useGuardarClase } from '../hooks/useClasesAdministracion';
import { useSubirPortadaClase } from '../hooks/useSubirPortadaClase';

/** Valores iniciales del formulario de alta. */
const FORMULARIO_VACIO: FormularioClase = {
  nombre: '',
  descripcion: '',
  intensidad: '',
  kcalEstimadas: '',
  activa: true,
  imagenUrl: null,
};

/** Botón que abrió el editor y recibe el foco cuando se cierra. */
type OrigenFoco = { id: string } | { nueva: true };

/**
 * Catálogo de clases del panel.
 *
 * La tabla pagina el catálogo de diez en diez, muestra el estado de cada clase y lleva las
 * acciones de la fila a un menú de tres puntos. La edición se abre en un modal con el mismo
 * formulario del alta, sin pantallas extra. El código y las calorías no se piden: se derivan del
 * nombre y de la intensidad. La validación local replica las restricciones de la base y el
 * servidor vuelve a comprobarlas.
 *
 * El buscador sigue el patrón de Equipo: un campo y un botón `Buscar` visible. Lo tipeado se
 * guarda como borrador y la búsqueda se aplica al hacer clic o al presionar Enter; escribir no
 * filtra la tabla. El filtro es local y se aplica antes de paginar, así los números de página y
 * el catálogo original quedan intactos.
 *
 * @returns La pantalla de clases del panel administrativo.
 */
export function PantallaClasesAdministracion() {
  const margenes = useSafeAreaInsets();
  const catalogo = useClasesAdministracion();
  const guardar = useGuardarClase();
  const subirPortada = useSubirPortadaClase();
  const { avisar } = useAvisos();
  const [formulario, setFormulario] = useState<FormularioClase | null>(null);
  const [idEdicion, setIdEdicion] = useState<string | null>(null);
  const [errores, setErrores] = useState<Partial<Record<CampoClase, string>>>({});
  const [pagina, setPagina] = useState(1);
  const [borradorBusqueda, setBorradorBusqueda] = useState('');
  const [busquedaAplicada, setBusquedaAplicada] = useState('');
  const [idMenu, setIdMenu] = useState<string | null>(null);
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);
  const origenFoco = useRef<OrigenFoco | null>(null);

  const clases = catalogo.data ?? [];
  const paginacion = paginarClases(filtrarClasesAdministracion(clases, busquedaAplicada), pagina);
  const sinResultados =
    busquedaAplicada.length > 0
      ? `No hay clases que coincidan con «${busquedaAplicada}».`
      : undefined;

  const cerrarMenu = useCallback(() => setIdMenu(null), []);

  const cambiarPagina = useCallback((nueva: number) => {
    setIdMenu(null);
    setPagina(nueva);
  }, []);

  // La búsqueda se aplica sólo al enviarla: el borrador del campo puede cambiar sin tocar la
  // tabla. Aplicar o limpiar vuelve a la primera página y cierra el menú de una fila que la
  // nueva lista podría ya no tener.
  const aplicarBusqueda = useCallback(() => {
    setIdMenu(null);
    setBusquedaAplicada(borradorBusqueda.trim());
    setPagina(1);
  }, [borradorBusqueda]);

  const limpiarBusqueda = useCallback(() => {
    setIdMenu(null);
    setBorradorBusqueda('');
    setBusquedaAplicada('');
    setPagina(1);
  }, []);

  const abrirNueva = () => {
    origenFoco.current = { nueva: true };
    setIdMenu(null);
    setErrorFormulario(null);
    setFormulario(FORMULARIO_VACIO);
    setIdEdicion(null);
    setErrores({});
  };

  const abrirEdicion = (clase: Clase) => {
    origenFoco.current = { id: clase.id };
    setIdMenu(null);
    setErrorFormulario(null);
    setFormulario({
      nombre: clase.nombre,
      descripcion: clase.descripcion,
      intensidad: clase.intensidad ?? '',
      kcalEstimadas: clase.kcalEstimadas === null ? '' : String(clase.kcalEstimadas),
      activa: clase.activa,
      imagenUrl: clase.imagenUrl,
    });
    setIdEdicion(clase.id);
    setErrores({});
  };

  const cerrarFormulario = () => {
    setErrorFormulario(null);
    setFormulario(null);
    setIdEdicion(null);
    setErrores({});
  };

  // En web, al cerrar el editor el foco vuelve al botón de la fila —o al de «Nueva clase»— que lo
  // abrió. Se busca por el id del disparador porque el menú de la fila ya no existe.
  useEffect(() => {
    if (formulario !== null) {
      return;
    }

    const origen = origenFoco.current;

    if (origen === null) {
      return;
    }

    origenFoco.current = null;

    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      return;
    }

    const contenedor =
      'id' in origen
        ? document.getElementById(`acciones-clase-${origen.id}`)
        : document.getElementById('nueva-clase');
    const boton = contenedor?.querySelector('button, [role="button"]') ?? contenedor;

    (boton as { focus?: () => void } | null)?.focus?.();
  }, [formulario]);

  const actualizarCampo = <C extends keyof FormularioClase>(
    campo: C,
    valor: FormularioClase[C],
  ) => {
    setFormulario((actual) => (actual === null ? actual : { ...actual, [campo]: valor }));
  };

  const elegirPortada = async () => {
    if (formulario === null) {
      return;
    }

    setErrorFormulario(null);

    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permiso.granted) {
      return;
    }

    const seleccion = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [16, 9],
      mediaTypes: ['images'],
      quality: 0.8,
    });

    const archivo = seleccion.assets?.[0];

    if (seleccion.canceled || !archivo) {
      return;
    }

    try {
      const url = await subirPortada.mutateAsync({
        archivo: { mimeType: archivo.mimeType, nombre: archivo.fileName, uri: archivo.uri },
        codigo: codigoDesdeNombre(formulario.nombre),
      });

      actualizarCampo('imagenUrl', url);
    } catch (error) {
      const mensaje =
        error instanceof Error ? error.message : 'Elegí otra imagen e intentá de nuevo.';

      setErrorFormulario(`No se pudo subir la portada. ${mensaje}`);
      avisar({
        tono: 'error',
        mensaje: 'No se pudo subir la portada',
        detalle: mensaje,
      });
    }
  };

  const enviar = () => {
    if (formulario === null) {
      return;
    }

    setErrorFormulario(null);

    const validacion = validarClase({
      ...formulario,
      codigo: idEdicion ? clases.find((clase) => clase.id === idEdicion)?.codigo : undefined,
    });

    if (!validacion.valido) {
      setErrores(validacion.errores);
      return;
    }

    setErrores({});
    const editando = idEdicion !== null;

    guardar.mutate(
      { ...validacion.valor, id: idEdicion ?? undefined },
      {
        onSuccess: (clase) => {
          avisar({
            tono: 'exito',
            mensaje: editando ? 'Clase actualizada' : 'Clase creada',
            detalle: clase.nombre,
          });
          cerrarFormulario();
        },
        onError: (error) => {
          setErrorFormulario(
            `No se pudo guardar la clase. ${error.message}. Revisá los datos y volvé a intentar.`,
          );
          avisar({
            tono: 'error',
            mensaje: 'No se pudo guardar la clase',
            detalle: error.message,
          });
        },
      },
    );
  };

  return (
    <ScrollView
      contentContainerStyle={[
        estilos.contenido,
        { paddingBottom: margenes.bottom + spacing.xl, paddingTop: margenes.top + spacing.lg },
      ]}
      style={estilos.pantalla}
    >
      <View style={estilos.cabecera}>
        <View style={estilos.cabeceraTexto}>
          <Text style={estilos.etiqueta}>Administración</Text>
          <Text accessibilityRole="header" style={estilos.titulo}>
            Clases
          </Text>
          <Text style={estilos.entradilla}>
            Catálogo de clases del gimnasio. Los horarios y la asistencia se gestionan en Agenda.
          </Text>
        </View>
        <View nativeID="nueva-clase">
          <Boton
            etiquetaAccesible="Crear una clase"
            alPresionar={abrirNueva}
            titulo="Nueva clase"
          />
        </View>
      </View>

      {catalogo.error ? (
        <View style={estilos.bloqueError}>
          <Text style={estilos.textoError}>{catalogo.error.message}</Text>
          <Boton
            alPresionar={() => void catalogo.refetch()}
            titulo="Reintentar"
            variante="secundario"
          />
        </View>
      ) : null}

      <View style={estilos.buscador}>
        <CampoConEtiqueta etiqueta="Buscar clases" estilo={estilos.campoBusqueda}>
          <TextInput
            accessibilityLabel="Buscar clases"
            autoCapitalize="none"
            onChangeText={setBorradorBusqueda}
            onSubmitEditing={aplicarBusqueda}
            placeholder="Nombre o descripción"
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
            style={estilos.entradaBusqueda}
            value={borradorBusqueda}
          />
        </CampoConEtiqueta>
        <Boton alPresionar={aplicarBusqueda} titulo="Buscar" variante="secundario" />
        {busquedaAplicada.length > 0 ? (
          <Boton
            alPresionar={limpiarBusqueda}
            etiquetaAccesible="Limpiar búsqueda"
            titulo="Limpiar"
            variante="secundario"
          />
        ) : null}
      </View>

      <TablaClasesAdministracion
        alAbrirMenu={setIdMenu}
        alCambiarPagina={cambiarPagina}
        alCerrarMenu={cerrarMenu}
        alEditar={abrirEdicion}
        cargando={catalogo.isPending}
        claseEnEdicion={idEdicion}
        idMenu={idMenu}
        mensajeVacio={sinResultados}
        pagina={paginacion}
      />

      {formulario ? (
        <EditorClaseModal
          alCambiarCampo={actualizarCampo}
          alCerrar={cerrarFormulario}
          alElegirPortada={() => void elegirPortada()}
          alGuardar={enviar}
          error={errorFormulario}
          errores={errores}
          formulario={formulario}
          guardando={guardar.isPending}
          titulo={idEdicion ? 'Editar clase' : 'Nueva clase'}
          visible
        />
      ) : null}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { backgroundColor: colors.background, flex: 1 },
  contenido: { gap: spacing.lg, paddingHorizontal: spacing.lg },
  cabecera: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  cabeceraTexto: { flex: 1, gap: spacing.xs, minWidth: 240 },
  etiqueta: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  titulo: {
    color: colors.text,
    fontFamily: typography.title.fontFamily,
    fontSize: typography.title.fontSize,
    lineHeight: typography.title.lineHeight,
  },
  entradilla: {
    color: colors.textSecondary,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
  },
  bloqueError: {
    alignItems: 'center',
    backgroundColor: colors.dangerVeil,
    borderColor: colors.dangerLine,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  textoError: {
    color: colors.danger,
    flex: 1,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
  },
  // Misma fila que Equipo: el campo se queda con el ancho sobrante y los botones lo acompañan;
  // en pantallas angostas los botones bajan debajo sin salir del panel.
  buscador: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  campoBusqueda: { flexBasis: 240, flexGrow: 1, flexShrink: 1, minWidth: 0 },
  // Mismos tokens que el campo del sistema: superficie de control, divisor y alto táctil.
  entradaBusqueda: {
    ...typography.body,
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    minHeight: 44,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: spacing.sm,
  },
});
