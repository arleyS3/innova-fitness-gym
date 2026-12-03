import { useEffect, useRef, type ComponentRef } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { BotonIcono } from '@/components/atoms/BotonIcono';
import { colors, radii, spacing, typography } from '@/theme';

import { Campo } from './Campo';
import type { IntensidadClase } from '../domain/Clase';
import type { CampoClase } from '../domain/validacionClase';
import { kcalPorIntensidad } from '../domain/validacionClase';

/** Intensidades ofrecidas y su etiqueta visible. */
const INTENSIDADES: { valor: IntensidadClase; etiqueta: string }[] = [
  { valor: 'baja', etiqueta: 'Suave' },
  { valor: 'media', etiqueta: 'Media' },
  { valor: 'alta', etiqueta: 'Alta' },
];

/** Valores del formulario mientras se escribe. */
export type FormularioClase = {
  /** Nombre visible de la clase. */
  nombre: string;
  /** Descripción breve. */
  descripcion: string;
  /** Intensidad elegida, o vacío si todavía no se eligió. */
  intensidad: string;
  /** Calorías escritas a mano; vacío cuando se usa la sugerida. */
  kcalEstimadas: string;
  /** Indica si la clase se ofrece a los socios. */
  activa: boolean;
  /** URL de la portada ya subida, o `null`. */
  imagenUrl: string | null;
};

/** Nodo de web que la prueba de tipos no conoce, pero el navegador sí dibuja. */
type NodoWeb = {
  /** Busca un descendiente enfocable por su selector. */
  querySelector?: (selector: string) => { focus?: () => void } | null;
};

/** Propiedades del editor modal de una clase. */
export type PropsEditorClase = {
  /** Indica si el editor está abierto. */
  visible: boolean;
  /** Título del editor: alta o edición. */
  titulo: string;
  /** Valores actuales del formulario. */
  formulario: FormularioClase;
  /** Errores de validación por campo. */
  errores: Partial<Record<CampoClase, string>>;
  /** Error de la última escritura o subida, para mostrarlo dentro del diálogo. */
  error: string | null;
  /** Indica si la escritura está en curso. */
  guardando: boolean;
  /** Cambia un campo del formulario. */
  alCambiarCampo: <C extends keyof FormularioClase>(campo: C, valor: FormularioClase[C]) => void;
  /** Abre el selector de la portada. */
  alElegirPortada: () => void;
  /** Envía el formulario. */
  alGuardar: () => void;
  /** Cierra el editor sin guardar. */
  alCerrar: () => void;
};

/** Pista del campo de calorías: el valor que se va a usar si no se escribe otro. */
function placeholderKcal(intensidad: string): string {
  const sugeridas = kcalPorIntensidad(intensidad);

  return sugeridas === null ? '450' : String(sugeridas);
}

/**
 * Editor de una clase en una capa modal.
 *
 * Reutiliza el mismo formulario para crear y editar, con los campos y la validación que ya tenía
 * la pantalla. La tarjeta tiene tope de alto y el cuerpo hace scroll propio: en una pantalla
 * corta los botones de guardar y cancelar siguen a la vista. Es un diálogo con nombre para la
 * web, el foco inicial entra en su botón de cerrar y Escape cierra salvo que la escritura esté en
 * curso, para no perder el envío a medio camino. Los errores de escritura se muestran dentro del
 * propio diálogo, porque el aviso flotante compartido queda detrás de la capa modal.
 *
 * @param props - Valores, errores y acciones del formulario.
 * @param props.visible - Indica si el editor está abierto.
 * @param props.titulo - Título del editor: alta o edición.
 * @param props.formulario - Valores actuales del formulario.
 * @param props.errores - Errores de validación por campo.
 * @param props.error - Error de la última escritura o subida, o `null`.
 * @param props.guardando - Indica si la escritura está en curso.
 * @param props.alCambiarCampo - Cambia un campo del formulario.
 * @param props.alElegirPortada - Abre el selector de la portada.
 * @param props.alGuardar - Envía el formulario.
 * @param props.alCerrar - Cierra el editor sin guardar.
 * @returns La capa modal con el formulario.
 */
export function EditorClaseModal({
  alCambiarCampo,
  alCerrar,
  alElegirPortada,
  alGuardar,
  error,
  errores,
  formulario,
  guardando,
  titulo,
  visible,
}: PropsEditorClase) {
  const margenes = useSafeAreaInsets();
  const refInicio = useRef<ComponentRef<typeof View> | null>(null);
  const cerrar = () => {
    if (!guardando) {
      alCerrar();
    }
  };

  // El foco inicial entra en el botón de cerrar: no abre el teclado del móvil y deja el formulario
  // a un Tab. react-native-web no siempre activa el foco de la capa modal, así que se pide acá.
  useEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }

    const cerrarBoton = refInicio.current as unknown as NodoWeb | null;

    cerrarBoton?.querySelector?.('button, [role="button"]')?.focus?.();
  }, []);

  // Escape cierra el diálogo también cuando el foco está fuera de un campo; mientras guarda, no.
  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof document === 'undefined') {
      return;
    }

    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape' || guardando) {
        return;
      }

      evento.stopPropagation();
      alCerrar();
    };

    document.addEventListener('keydown', alTeclear);

    return () => document.removeEventListener('keydown', alTeclear);
  }, [alCerrar, guardando, visible]);

  return (
    <Modal
      animationType="fade"
      onRequestClose={cerrar}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View style={estilos.capa}>
        <View
          accessibilityLabel={titulo}
          accessibilityViewIsModal
          role="dialog"
          style={[estilos.tarjeta, { marginBottom: margenes.bottom }]}
        >
          <View style={estilos.cabecera}>
            <View style={estilos.cabeceraTexto}>
              <Text accessibilityRole="header" style={estilos.titulo}>
                {titulo}
              </Text>
              <Text style={estilos.meta}>
                El código y las calorías se calculan solos a partir del nombre y la intensidad.
              </Text>
            </View>
            <View ref={refInicio}>
              <BotonIcono
                alPresionar={alCerrar}
                deshabilitado={guardando}
                etiqueta="Cerrar el editor de clases"
                icono="cerrar"
                pista="Cerrar"
              />
            </View>
          </View>

          <ScrollView
            contentContainerStyle={estilos.cuerpo}
            keyboardShouldPersistTaps="handled"
            style={estilos.scroll}
          >
            <View style={estilos.campos}>
              <View style={estilos.campoDoble}>
                <Campo
                  error={errores.nombre}
                  etiqueta="Nombre"
                  onChangeText={(texto) => alCambiarCampo('nombre', texto)}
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
                        onPress={() => alCambiarCampo('intensidad', opcion.valor)}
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
                  onChangeText={(texto) => alCambiarCampo('descripcion', texto)}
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
                    alPresionar={alElegirPortada}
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
                    onValueChange={(valor) => alCambiarCampo('activa', valor)}
                    thumbColor={colors.text}
                    trackColor={{ false: colors.surfaceOverlay, true: colors.selection }}
                    value={formulario.activa}
                  />
                </View>
              </View>
            </View>
          </ScrollView>

          {error ? (
            <Text
              accessibilityLiveRegion="assertive"
              accessibilityRole="alert"
              style={estilos.error}
            >
              {error}
            </Text>
          ) : null}

          <View style={estilos.pie}>
            <Text style={estilos.notaPie}>Los cambios valen para las sesiones futuras.</Text>
            <View style={estilos.botones}>
              <Boton
                alPresionar={alCerrar}
                deshabilitado={guardando}
                titulo="Cancelar"
                variante="secundario"
              />
              <Boton
                alPresionar={alGuardar}
                deshabilitado={guardando}
                titulo={guardando ? 'Guardando…' : 'Guardar cambios'}
              />
            </View>
          </View>
        </View>

        <Pressable
          accessibilityLabel="Cerrar el editor de clases"
          accessibilityRole="button"
          disabled={guardando}
          onPress={cerrar}
          style={StyleSheet.absoluteFill}
        />
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  capa: {
    alignItems: 'center',
    backgroundColor: colors.backdrop,
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.md,
    maxHeight: '92%',
    maxWidth: 560,
    padding: spacing.lg,
    shadowColor: colors.shadow,
    shadowOffset: { height: 16, width: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 32,
    width: '100%',
    zIndex: 1,
  },
  cabecera: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  cabeceraTexto: { flex: 1, gap: spacing.xxs, minWidth: 0 },
  titulo: {
    color: colors.text,
    fontFamily: typography.subtitle.fontFamily,
    fontSize: typography.subtitle.fontSize,
  },
  meta: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
  },
  scroll: { flexShrink: 1 },
  error: {
    backgroundColor: colors.dangerVeil,
    borderColor: colors.dangerLine,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.danger,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
    padding: spacing.sm,
  },
  cuerpo: { paddingVertical: spacing.xxs },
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
    flexWrap: 'wrap',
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
  portadaTexto: { flex: 1, gap: spacing.xxs, minWidth: 120 },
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
  pie: {
    alignItems: 'center',
    borderTopColor: colors.divider,
    borderTopWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'space-between',
    paddingTop: spacing.md,
  },
  notaPie: {
    color: colors.textMuted,
    flexShrink: 1,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
  },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
