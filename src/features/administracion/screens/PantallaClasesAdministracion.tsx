import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { colors, radii, spacing, typography } from '@/theme';

import { Campo } from '../components/Campo';
import type { Clase, IntensidadClase } from '../domain/Clase';
import type { CampoClase } from '../domain/validacionClase';
import { kcalPorIntensidad, validarClase } from '../domain/validacionClase';
import { codigoDesdeNombre } from '../domain/codigos';
import { useClasesAdministracion, useGuardarClase } from '../hooks/useClasesAdministracion';
import { useSubirPortadaClase } from '../hooks/useSubirPortadaClase';

/** Ancho a partir del cual el panel muestra la lista y el formulario en dos columnas. */
const ANCHO_DOS_COLUMNAS = 900;

type Formulario = {
  codigo: string;
  nombre: string;
  descripcion: string;
  intensidad: string;
  kcalEstimadas: string;
  activa: boolean;
  imagenUrl: string | null;
};

const FORMULARIO_VACIO: Formulario = {
  codigo: '',
  nombre: '',
  descripcion: '',
  intensidad: '',
  kcalEstimadas: '',
  activa: true,
  imagenUrl: null,
};

const INTENSIDADES: IntensidadClase[] = ['baja', 'media', 'alta'];

/** Pista del campo de calorías: el valor que se va a usar si se deja vacío. */
function placeholderKcal(intensidad: string): string {
  const sugeridas = kcalPorIntensidad(intensidad);

  return sugeridas === null ? '450' : String(sugeridas);
}

/**
 * Panel de administración del catálogo de clases.
 *
 * Lista el catálogo completo y permite crear o editar una clase en el mismo lugar. La
 * validación local repite las restricciones de la base para mostrar el error junto al
 * campo; el servidor vuelve a comprobarlas y también exige el rol `admin`.
 *
 * @returns La pantalla de clases del panel administrativo.
 */
export function PantallaClasesAdministracion() {
  const margenes = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const dosColumnas = width >= ANCHO_DOS_COLUMNAS;
  const catalogo = useClasesAdministracion();
  const guardar = useGuardarClase();
  const [formulario, setFormulario] = useState<Formulario | null>(null);
  const [idEdicion, setIdEdicion] = useState<string | null>(null);
  const [errores, setErrores] = useState<Partial<Record<CampoClase, string>>>({});
  const [aviso, setAviso] = useState<string | null>(null);
  const subirPortada = useSubirPortadaClase();

  const abrirNueva = () => {
    setFormulario(FORMULARIO_VACIO);
    setIdEdicion(null);
    setErrores({});
    setAviso(null);
  };

  const abrirEdicion = (clase: Clase) => {
    setFormulario({
      codigo: clase.codigo,
      nombre: clase.nombre,
      descripcion: clase.descripcion,
      intensidad: clase.intensidad ?? '',
      kcalEstimadas: clase.kcalEstimadas === null ? '' : String(clase.kcalEstimadas),
      activa: clase.activa,
      imagenUrl: clase.imagenUrl,
    });
    setIdEdicion(clase.id);
    setErrores({});
    setAviso(null);
  };

  const cerrarFormulario = () => {
    setFormulario(null);
    setErrores({});
  };

  const elegirPortada = async () => {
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

    const url = await subirPortada.mutateAsync({
      archivo: { mimeType: archivo.mimeType, nombre: archivo.fileName, uri: archivo.uri },
      codigo: codigoDesdeNombre(formulario?.nombre ?? ''),
    });

    actualizarCampo('imagenUrl', url);
  };

  const actualizarCampo = <C extends keyof Formulario>(campo: C, valor: Formulario[C]) => {
    setFormulario((actual) => (actual === null ? actual : { ...actual, [campo]: valor }));
  };

  const enviar = () => {
    if (formulario === null) {
      return;
    }

    const validacion = validarClase(formulario);

    if (!validacion.valido) {
      setErrores(validacion.errores);
      return;
    }

    setErrores({});
    guardar.mutate(
      { ...validacion.valor, id: idEdicion ?? undefined },
      {
        onSuccess: (clase) => {
          setAviso(`${clase.nombre} guardada`);
          cerrarFormulario();
        },
      },
    );
  };

  return (
    <ScrollView
      contentContainerStyle={[
        estilos.contenido,
        { paddingTop: margenes.top + spacing.lg, paddingBottom: margenes.bottom + spacing.xl },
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
            Catálogo de clases del gimnasio. Los horarios y la asistencia se gestionan aparte.
          </Text>
        </View>
        <Boton etiquetaAccesible="Crear una clase" alPresionar={abrirNueva} titulo="Nueva clase" />
      </View>

      {aviso ? (
        <Text accessibilityLiveRegion="polite" style={estilos.aviso}>
          {aviso}
        </Text>
      ) : null}

      {guardar.error ? (
        <Text accessibilityLiveRegion="polite" style={estilos.errorGeneral}>
          No se pudo guardar: {guardar.error.message}
        </Text>
      ) : null}

      <View style={[estilos.cuerpo, dosColumnas && estilos.cuerpoAncho]}>
        <View style={estilos.columnaLista}>
          <View style={estilos.filaSecundaria}>
            <Text style={estilos.subtitulo}>Catálogo</Text>
            <Text style={estilos.contador}>
              {catalogo.data ? `${catalogo.data.length} clases` : ''}
            </Text>
          </View>

          {catalogo.isPending ? (
            <ActivityIndicator accessibilityLabel="Cargando clases" color={colors.text} />
          ) : null}

          {catalogo.error ? (
            <View style={estilos.bloqueError}>
              <Text style={estilos.errorGeneral}>No se pudo leer el catálogo</Text>
              <Text style={estilos.detalleError}>{catalogo.error.message}</Text>
              <Boton
                alPresionar={() => void catalogo.refetch()}
                titulo="Reintentar"
                variante="secundario"
              />
            </View>
          ) : null}

          {catalogo.data?.length === 0 ? (
            <Text style={estilos.vacio}>Todavía no hay clases. Creá la primera.</Text>
          ) : null}

          {catalogo.data?.map((clase) => (
            <Pressable
              accessibilityLabel={`Editar ${clase.nombre}`}
              accessibilityRole="button"
              key={clase.id}
              onPress={() => abrirEdicion(clase)}
              style={({ pressed }) => [estilos.fila, pressed && estilos.filaPresionada]}
            >
              <View style={estilos.filaPrincipal}>
                <Text style={estilos.nombreClase}>{clase.nombre}</Text>
                <Text style={estilos.metaClase}>
                  {clase.codigo}
                  {clase.intensidad ? ` · ${clase.intensidad}` : ''}
                  {clase.kcalEstimadas === null ? '' : ` · ${clase.kcalEstimadas} kcal`}
                </Text>
              </View>
              <Text style={clase.activa ? estilos.estadoActiva : estilos.estadoInactiva}>
                {clase.activa ? 'Activa' : 'Inactiva'}
              </Text>
            </Pressable>
          ))}
        </View>

        {formulario ? (
          <View style={estilos.columnaFormulario}>
            <Text style={estilos.subtitulo}>{idEdicion ? 'Editar clase' : 'Nueva clase'}</Text>

            <View style={estilos.portada}>
              {formulario.imagenUrl ? (
                <Image
                  accessibilityLabel="Portada de la clase"
                  resizeMode="cover"
                  source={{ uri: formulario.imagenUrl }}
                  style={estilos.portadaImagen}
                />
              ) : (
                <View style={estilos.portadaVacia}>
                  <Text style={estilos.portadaVaciaTexto}>Sin portada</Text>
                </View>
              )}

              <View style={estilos.portadaAcciones}>
                <Boton
                  alPresionar={() => void elegirPortada()}
                  cargando={subirPortada.isPending}
                  estilo={estilos.accionPortada}
                  etiquetaAccesible="Subir la portada de la clase"
                  titulo={formulario.imagenUrl ? 'Cambiar portada' : 'Subir portada'}
                  variante="secundario"
                />
                {formulario.imagenUrl ? (
                  <Boton
                    alPresionar={() => actualizarCampo('imagenUrl', null)}
                    etiquetaAccesible="Quitar la portada"
                    titulo="Quitar"
                    variante="secundario"
                  />
                ) : null}
              </View>

              {subirPortada.error ? (
                <Text style={estilos.errorGeneral}>
                  No se pudo subir la portada: {subirPortada.error.message}
                </Text>
              ) : null}
            </View>

            <Campo
              error={errores.nombre}
              etiqueta="Nombre"
              onChangeText={(texto) => actualizarCampo('nombre', texto)}
              placeholder="Cross funcional"
              value={formulario.nombre}
            />

            <Campo
              error={errores.descripcion}
              etiqueta="Descripción"
              multiline
              onChangeText={(texto) => actualizarCampo('descripcion', texto)}
              placeholder="Circuitos de fuerza y cardio"
              value={formulario.descripcion}
            />

            <View style={estilos.grupo}>
              <Text style={estilos.etiquetaCampo}>Intensidad</Text>
              <View style={estilos.opciones}>
                {INTENSIDADES.map((intensidad) => {
                  const activa = formulario.intensidad === intensidad;

                  return (
                    <Pressable
                      accessibilityLabel={`Intensidad ${intensidad}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected: activa }}
                      key={intensidad}
                      onPress={() => actualizarCampo('intensidad', activa ? '' : intensidad)}
                      style={[estilos.opcion, activa && estilos.opcionActiva]}
                    >
                      <Text style={[estilos.textoOpcion, activa && estilos.textoOpcionActiva]}>
                        {intensidad}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {errores.intensidad ? (
                <Text style={estilos.errorCampo}>{errores.intensidad}</Text>
              ) : null}
            </View>

            <Campo
              error={errores.kcalEstimadas}
              etiqueta="Calorías estimadas"
              keyboardType="number-pad"
              onChangeText={(texto) => actualizarCampo('kcalEstimadas', texto)}
              placeholder={placeholderKcal(formulario.intensidad)}
              value={formulario.kcalEstimadas}
            />

            <Pressable
              accessibilityLabel="La clase está activa"
              accessibilityRole="switch"
              accessibilityState={{ checked: formulario.activa }}
              onPress={() => actualizarCampo('activa', !formulario.activa)}
              style={estilos.interruptor}
            >
              <View style={[estilos.casilla, formulario.activa && estilos.casillaMarcada]}>
                {formulario.activa ? <Text style={estilos.tilde}>✓</Text> : null}
              </View>
              <Text style={estilos.textoInterruptor}>Disponible para los socios</Text>
            </Pressable>

            <View style={estilos.acciones}>
              <Boton
                alPresionar={enviar}
                cargando={guardar.isPending}
                etiquetaAccesible="Guardar clase"
                estilo={estilos.accionPrincipal}
                titulo="Guardar"
              />
              <Boton alPresionar={cerrarFormulario} titulo="Cancelar" variante="secundario" />
            </View>
          </View>
        ) : null}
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
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  cabecera: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  cabeceraTexto: {
    flexShrink: 1,
    gap: spacing.xs,
    minWidth: 260,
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
    fontSize: 30,
  },
  entradilla: {
    ...typography.body,
    color: colors.textMuted,
    maxWidth: 520,
  },
  aviso: {
    ...typography.body,
    color: colors.successBright,
  },
  errorGeneral: {
    ...typography.body,
    color: colors.danger,
  },
  detalleError: {
    ...typography.label,
    color: colors.textMuted,
  },
  cuerpo: {
    gap: spacing.lg,
  },
  cuerpoAncho: {
    alignItems: 'flex-start',
    flexDirection: 'row',
  },
  columnaLista: {
    flex: 2,
    gap: spacing.sm,
    minWidth: 0,
  },
  columnaFormulario: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    flex: 1,
    gap: spacing.md,
    minWidth: 300,
    padding: spacing.lg,
  },
  filaSecundaria: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  subtitulo: {
    ...typography.subtitle,
    color: colors.text,
  },
  contador: {
    ...typography.label,
    color: colors.textMuted,
  },
  fila: {
    alignItems: 'center',
    borderBottomColor: colors.divider,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
    minHeight: 64,
    paddingVertical: spacing.smPlus,
  },
  filaPresionada: {
    backgroundColor: colors.surface,
  },
  filaPrincipal: {
    flexShrink: 1,
    gap: 2,
  },
  nombreClase: {
    ...typography.body,
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  metaClase: {
    ...typography.label,
    color: colors.textMuted,
  },
  estadoActiva: {
    ...typography.label,
    color: colors.successBright,
  },
  estadoInactiva: {
    ...typography.label,
    color: colors.textMuted,
  },
  vacio: {
    ...typography.body,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  bloqueError: {
    gap: spacing.sm,
  },
  grupo: {
    gap: spacing.xs,
  },
  etiquetaCampo: {
    ...typography.label,
    color: colors.textSecondary,
  },
  entrada: {
    ...typography.body,
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    minHeight: 44,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: spacing.sm,
  },
  entradaMultilinea: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  entradaConError: {
    borderColor: colors.danger,
  },
  errorCampo: {
    ...typography.label,
    color: colors.danger,
  },
  opciones: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  opcion: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.sm,
  },
  opcionActiva: {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.supportBlue,
  },
  textoOpcion: {
    ...typography.label,
    color: colors.textMuted,
    textTransform: 'capitalize',
  },
  textoOpcionActiva: {
    color: colors.text,
  },
  interruptor: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 44,
  },
  casilla: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    height: 22,
    justifyContent: 'center',
    width: 22,
  },
  casillaMarcada: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  tilde: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 16,
  },
  textoInterruptor: {
    ...typography.body,
    color: colors.textSecondary,
  },
  acciones: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  accionPrincipal: {
    flex: 1,
  },
  portada: {
    gap: spacing.sm,
  },
  portadaImagen: {
    borderRadius: radii.md,
    height: 120,
    width: '100%',
  },
  portadaVacia: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    height: 120,
    justifyContent: 'center',
  },
  portadaVaciaTexto: {
    ...typography.label,
    color: colors.textMuted,
  },
  portadaAcciones: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  accionPortada: {
    flex: 1,
  },
});
