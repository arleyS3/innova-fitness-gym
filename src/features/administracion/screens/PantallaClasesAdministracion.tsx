import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { BotonIcono } from '@/components/atoms/BotonIcono';
import { Esqueleto } from '@/components/atoms/Esqueleto';
import { useAvisos } from '@/components/organisms/AvisoFlotante';
import { colors, radii, spacing, typography } from '@/theme';

import { Campo } from '../components/Campo';
import type { Clase, IntensidadClase } from '../domain/Clase';
import { codigoDesdeNombre } from '../domain/codigos';
import type { CampoClase } from '../domain/validacionClase';
import { kcalPorIntensidad, validarClase } from '../domain/validacionClase';
import { useClasesAdministracion, useGuardarClase } from '../hooks/useClasesAdministracion';
import { useSubirPortadaClase } from '../hooks/useSubirPortadaClase';

/** Ancho a partir del cual la tabla muestra todas sus columnas. */
const ANCHO_TABLA = 820;

/** Intensidades ofrecidas y su etiqueta visible. */
const INTENSIDADES: { valor: IntensidadClase; etiqueta: string }[] = [
  { valor: 'baja', etiqueta: 'Suave' },
  { valor: 'media', etiqueta: 'Media' },
  { valor: 'alta', etiqueta: 'Alta' },
];

/** Valores del formulario mientras se escribe. */
type Formulario = {
  nombre: string;
  descripcion: string;
  intensidad: string;
  kcalEstimadas: string;
  activa: boolean;
  imagenUrl: string | null;
};

const FORMULARIO_VACIO: Formulario = {
  nombre: '',
  descripcion: '',
  intensidad: '',
  kcalEstimadas: '',
  activa: true,
  imagenUrl: null,
};

/** Pista del campo de calorías: el valor que se va a usar si se deja vacío. */
function placeholderKcal(intensidad: string): string {
  const sugeridas = kcalPorIntensidad(intensidad);

  return sugeridas === null ? '450' : String(sugeridas);
}

/** Texto legible de la intensidad de una clase. */
function etiquetaIntensidad(intensidad: IntensidadClase | null): string {
  return INTENSIDADES.find((opcion) => opcion.valor === intensidad)?.etiqueta ?? 'Sin definir';
}

/**
 * Catálogo de clases del panel.
 *
 * La tabla muestra el estado de cada clase y la edición se abre sobre la fila elegida, sin
 * pantallas ni diálogos extra. El código y las calorías no se piden: se derivan del nombre y de
 * la intensidad. La validación local replica las restricciones de la base y el servidor vuelve
 * a comprobarlas.
 *
 * @returns La pantalla de clases del panel administrativo.
 */
export function PantallaClasesAdministracion() {
  const margenes = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const tablaCompleta = width >= ANCHO_TABLA;
  const catalogo = useClasesAdministracion();
  const guardar = useGuardarClase();
  const subirPortada = useSubirPortadaClase();
  const { avisar } = useAvisos();
  const [formulario, setFormulario] = useState<Formulario | null>(null);
  const [idEdicion, setIdEdicion] = useState<string | null>(null);
  const [errores, setErrores] = useState<Partial<Record<CampoClase, string>>>({});

  const clases = catalogo.data ?? [];
  const activas = clases.filter((clase) => clase.activa).length;
  const conPortada = clases.filter((clase) => clase.imagenUrl !== null).length;

  const abrirNueva = () => {
    setFormulario(FORMULARIO_VACIO);
    setIdEdicion(null);
    setErrores({});
  };

  const abrirEdicion = (clase: Clase) => {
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
    setFormulario(null);
    setIdEdicion(null);
    setErrores({});
  };

  const actualizarCampo = <C extends keyof Formulario>(campo: C, valor: Formulario[C]) => {
    setFormulario((actual) => (actual === null ? actual : { ...actual, [campo]: valor }));
  };

  const elegirPortada = async () => {
    if (formulario === null) {
      return;
    }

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
      avisar({
        tono: 'error',
        mensaje: 'No se pudo subir la portada',
        detalle: error instanceof Error ? error.message : 'Elegí otra imagen e intentá de nuevo.',
      });
    }
  };

  const enviar = () => {
    if (formulario === null) {
      return;
    }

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
          avisar({
            tono: 'error',
            mensaje: 'No se pudo guardar la clase',
            detalle: error.message,
          });
        },
      },
    );
  };

  const editor = formulario ? (
    <View style={estilos.editor}>
      <View style={estilos.editorCabecera}>
        <Text style={estilos.editorTitulo}>{idEdicion ? 'Editar clase' : 'Nueva clase'}</Text>
        <Text style={estilos.editorMeta}>
          El código y las calorías se calculan solos; podés cambiarlas si hace falta.
        </Text>
      </View>

      <View style={estilos.campos}>
        <View style={estilos.campoDoble}>
          <Campo
            error={errores.nombre}
            etiqueta="Nombre"
            onChangeText={(texto) => actualizarCampo('nombre', texto)}
            placeholder="Cross funcional"
            value={formulario.nombre}
          />
        </View>

        <View style={estilos.campo}>
          <Text style={estilos.etiquetaCampo}>Intensidad</Text>
          <View style={estilos.chips}>
            {INTENSIDADES.map((opcion) => {
              const activa = formulario.intensidad === opcion.valor;

              return (
                <Pressable
                  accessibilityLabel={`Intensidad ${opcion.etiqueta}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activa }}
                  key={opcion.valor}
                  onPress={() => actualizarCampo('intensidad', opcion.valor)}
                  style={[estilos.chip, activa && estilos.chipActivo]}
                >
                  <Text style={[estilos.chipTexto, activa && estilos.chipTextoActivo]}>
                    {opcion.etiqueta}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={estilos.campo}>
          <Text style={estilos.etiquetaCampo}>Calorías</Text>
          <View style={estilos.valorCalculado}>
            <Text style={estilos.valorCifra}>{placeholderKcal(formulario.intensidad)}</Text>
            <Text style={estilos.valorNota}>calculado</Text>
          </View>
        </View>

        <View style={estilos.campoDoble}>
          <Campo
            error={errores.descripcion}
            etiqueta="Descripción"
            multiline
            onChangeText={(texto) => actualizarCampo('descripcion', texto)}
            placeholder="Circuitos de fuerza y cardio"
            value={formulario.descripcion}
          />
        </View>

        <View style={estilos.campoDoble}>
          <Text style={estilos.etiquetaCampo}>Portada</Text>
          <View style={estilos.portada}>
            {formulario.imagenUrl ? (
              <Image
                accessibilityIgnoresInvertColors
                source={{ uri: formulario.imagenUrl }}
                style={estilos.miniatura}
              />
            ) : (
              <View style={estilos.miniaturaVacia} />
            )}
            <View style={estilos.portadaTexto}>
              <Text style={estilos.portadaTitulo}>
                {formulario.imagenUrl ? 'Portada cargada' : 'Sin portada'}
              </Text>
              <Text style={estilos.portadaNota}>Se recorta sola a la tarjeta de la app</Text>
            </View>
            <Boton
              alPresionar={() => void elegirPortada()}
              titulo={formulario.imagenUrl ? 'Cambiar' : 'Subir'}
              variante="secundario"
            />
          </View>
        </View>

        <View style={estilos.campoDoble}>
          <View style={estilos.interruptorFila}>
            <Text style={estilos.interruptorTexto}>
              {formulario.activa ? 'Se ofrece a los socios' : 'Guardada como borrador'}
            </Text>
            <Switch
              accessibilityLabel="Clase activa"
              onValueChange={(valor) => actualizarCampo('activa', valor)}
              thumbColor={colors.text}
              trackColor={{ false: colors.surfaceOverlay, true: colors.selection }}
              value={formulario.activa}
            />
          </View>
        </View>
      </View>

      <View style={estilos.editorPie}>
        <Text style={estilos.editorNota}>Los cambios valen para las sesiones futuras.</Text>
        <View style={estilos.botones}>
          <Boton alPresionar={cerrarFormulario} titulo="Descartar" variante="secundario" />
          <Boton
            alPresionar={enviar}
            deshabilitado={guardar.isPending}
            titulo={guardar.isPending ? 'Guardando…' : 'Guardar cambios'}
          />
        </View>
      </View>
    </View>
  ) : null;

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
        <Boton etiquetaAccesible="Crear una clase" alPresionar={abrirNueva} titulo="Nueva clase" />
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

      <View style={estilos.banda}>
        <View style={estilos.bandaCelda}>
          <Text style={estilos.etiqueta}>En el catálogo</Text>
          <Text style={estilos.bandaCifra}>{clases.length}</Text>
          <Text style={estilos.bandaNota}>{activas} activas</Text>
        </View>
        <View style={estilos.bandaCelda}>
          <Text style={estilos.etiqueta}>Borradores</Text>
          <Text style={estilos.bandaCifra}>{clases.length - activas}</Text>
          <Text style={estilos.bandaNota}>no se ofrecen a los socios</Text>
        </View>
        <View style={estilos.bandaCelda}>
          <Text style={estilos.etiqueta}>Con portada</Text>
          <Text style={estilos.bandaCifra}>{conPortada}</Text>
          <Text style={estilos.bandaNota}>de {clases.length}</Text>
        </View>
      </View>

      {formulario && idEdicion === null ? editor : null}

      <View style={estilos.tabla}>
        <View style={[estilos.fila, estilos.filaCabecera]}>
          <Text style={[estilos.celdaCabecera, estilos.colClase]}>Clase</Text>
          {tablaCompleta ? (
            <Text style={[estilos.celdaCabecera, estilos.colIntensidad]}>Intensidad</Text>
          ) : null}
          {tablaCompleta ? (
            <Text style={[estilos.celdaCabecera, estilos.colKcal]}>Calorías</Text>
          ) : null}
          <Text style={[estilos.celdaCabecera, estilos.colEstado]}>Estado</Text>
          <Text style={[estilos.celdaCabecera, estilos.colAccion]}> </Text>
        </View>

        {catalogo.isPending ? (
          <Esqueleto altoFila={56} etiqueta="Cargando clases" filas={5} />
        ) : null}

        {!catalogo.isPending && clases.length === 0 ? (
          <Text style={estilos.vacio}>Todavía no hay clases. Creá la primera.</Text>
        ) : null}

        {clases.map((clase) => {
          const enEdicion = clase.id === idEdicion;

          return (
            <View key={clase.id}>
              <View style={[estilos.fila, enEdicion && estilos.filaActiva]}>
                <View style={estilos.colClase}>
                  <Text style={estilos.claseNombre}>{clase.nombre}</Text>
                  <Text style={estilos.claseDetalle}>
                    {clase.descripcion.length > 0 ? clase.descripcion : 'Sin descripción'}
                  </Text>
                </View>
                {tablaCompleta ? (
                  <Text style={[estilos.celda, estilos.colIntensidad]}>
                    {etiquetaIntensidad(clase.intensidad)}
                  </Text>
                ) : null}
                {tablaCompleta ? (
                  <Text style={[estilos.celda, estilos.colKcal]}>
                    {clase.kcalEstimadas === null ? '—' : `${clase.kcalEstimadas} kcal`}
                  </Text>
                ) : null}
                <View style={estilos.colEstado}>
                  <Text style={clase.activa ? estilos.estadoActiva : estilos.estadoBorrador}>
                    {clase.activa ? 'Activa' : 'Borrador'}
                  </Text>
                </View>
                <View style={estilos.colAccion}>
                  <BotonIcono
                    alPresionar={() => (enEdicion ? cerrarFormulario() : abrirEdicion(clase))}
                    etiqueta={
                      enEdicion ? `Cerrar la edición de ${clase.nombre}` : `Editar ${clase.nombre}`
                    }
                    icono={enEdicion ? 'cerrar' : 'editar'}
                    pista={enEdicion ? 'Cerrar' : 'Editar'}
                  />
                </View>
              </View>

              {enEdicion && formulario ? <View style={estilos.editorFila}>{editor}</View> : null}
            </View>
          );
        })}
      </View>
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
  banda: {
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    backgroundColor: colors.surfaceBar,
    flexDirection: 'row',
    flexWrap: 'wrap',
    overflow: 'hidden',
  },
  bandaCelda: {
    borderRightColor: colors.divider,
    borderRightWidth: 1,
    flex: 1,
    gap: spacing.xxs,
    minWidth: 140,
    padding: spacing.md,
  },
  bandaCifra: {
    color: colors.text,
    fontFamily: typography.subtitle.fontFamily,
    fontSize: 24,
    lineHeight: 28,
  },
  bandaNota: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: 11,
  },
  tabla: {},
  fila: {
    alignItems: 'center',
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 56,
    paddingVertical: spacing.sm,
  },
  filaCabecera: { minHeight: 36 },
  filaActiva: { backgroundColor: colors.selectionVeil },
  celdaCabecera: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: 10,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  celda: {
    color: colors.textSecondary,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
  },
  colClase: { flex: 3, gap: spacing.xxs },
  colIntensidad: { flex: 1 },
  colKcal: { flex: 1 },
  colEstado: { flex: 1 },
  colAccion: { alignItems: 'flex-end', flex: 1 },
  claseNombre: {
    color: colors.text,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
  },
  claseDetalle: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: 11,
  },
  estadoActiva: {
    color: colors.successBright,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
  },
  estadoBorrador: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
  },
  botonFila: {
    borderColor: colors.divider,
    borderRadius: radii.sm,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: spacing.smPlus,
  },
  botonPresionado: { opacity: 0.8 },
  botonFilaTexto: {
    color: colors.textSecondary,
    fontFamily: typography.button.fontFamily,
    fontSize: typography.label.fontSize,
  },
  editor: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.md,
  },
  editorFila: { marginVertical: spacing.sm },
  editorCabecera: { gap: spacing.xxs },
  editorTitulo: {
    color: colors.text,
    fontFamily: typography.subtitle.fontFamily,
    fontSize: typography.subtitle.fontSize,
  },
  editorMeta: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
  },
  campos: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  campo: { flexBasis: 180, flexGrow: 1, gap: spacing.xs, minWidth: 160 },
  campoDoble: { flexBasis: 360, flexGrow: 2, gap: spacing.xs, minWidth: 240 },
  etiquetaCampo: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
  },
  chips: { flexDirection: 'row', gap: spacing.sm },
  chip: {
    borderColor: colors.divider,
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
  chipActivo: { backgroundColor: colors.selection, borderColor: colors.selection },
  chipTexto: {
    color: colors.textSecondary,
    fontFamily: typography.button.fontFamily,
    fontSize: typography.label.fontSize,
  },
  chipTextoActivo: { color: colors.text },
  valorCalculado: {
    alignItems: 'baseline',
    backgroundColor: colors.surfaceOverlay,
    borderRadius: radii.md,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  valorCifra: {
    color: colors.text,
    fontFamily: typography.subtitle.fontFamily,
    fontSize: typography.subtitle.fontSize,
  },
  valorNota: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: 11,
  },
  portada: {
    alignItems: 'center',
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.sm,
  },
  miniatura: { borderRadius: radii.sm, height: 40, width: 64 },
  miniaturaVacia: {
    backgroundColor: colors.surfaceBadge,
    borderRadius: radii.sm,
    height: 40,
    width: 64,
  },
  portadaTexto: { flex: 1, gap: spacing.xxs },
  portadaTitulo: {
    color: colors.text,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
  },
  portadaNota: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: 11,
  },
  interruptorFila: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  interruptorTexto: {
    color: colors.textSecondary,
    flex: 1,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
  },
  editorPie: {
    alignItems: 'center',
    borderTopColor: colors.divider,
    borderTopWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'space-between',
    paddingTop: spacing.md,
  },
  editorNota: {
    color: colors.textMuted,
    flexShrink: 1,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
  },
  botones: { flexDirection: 'row', gap: spacing.sm },
  vacio: {
    color: colors.textMuted,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    paddingVertical: spacing.md,
  },
});
