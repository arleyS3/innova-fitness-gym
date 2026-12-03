import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Boton } from '@/components/atoms/Boton';
import { colors, radii, spacing, typography } from '@/theme';

import type { PersonaEquipo } from '../data/equipoRepositorio';
import {
  ERROR_SIN_ROLES,
  fichaCambiada,
  rolesDeEquipo,
  validarSeleccionRoles,
  type FichaEquipo,
  type RolAsignable,
} from '../domain/equipo';

type Props = {
  /** Persona cuyos roles y ficha se editan. */
  persona: PersonaEquipo;
  /** Roles que se pueden asignar desde Equipo, sin el rol de socio. */
  roles: RolAsignable[];
  /** Indica si el guardado está en curso. */
  guardando: boolean;
  /** Cierra el modal sin guardar. */
  alCerrar: () => void;
  /** Guarda los roles elegidos y, si cambió, la ficha de coach. */
  alGuardar: (seleccion: string[], ficha: FichaEquipo) => void;
};

/**
 * Modal de edición de una persona del equipo.
 *
 * La identidad es de solo lectura: el nombre y el correo los administra la propia cuenta y
 * `listar_personas` no los edita. El rol se elige con un selector de varios —una cuenta acumula
 * roles— y nunca con texto libre. La ficha de coach aparece solo cuando el rol de coach está
 * marcado y se guarda con los mismos roles, porque su rechazo se informa aparte del guardado.
 *
 * @param props - Persona, catálogo de roles y acciones del modal.
 * @param props.persona - Persona que se edita.
 * @param props.roles - Roles asignables desde Equipo.
 * @param props.guardando - Indica si el guardado está en curso.
 * @param props.alCerrar - Cierra el modal sin guardar.
 * @param props.alGuardar - Guarda los roles elegidos y la ficha.
 * @returns El modal con la identidad, el selector de roles y la ficha.
 */
export function EquipoEdicionModal({ persona, roles, guardando, alCerrar, alGuardar }: Props) {
  const [seleccion, setSeleccion] = useState<string[]>(() => rolesDeEquipo(persona.roles));
  const [ficha, setFicha] = useState<FichaEquipo>(() => ({
    activo: persona.coachActivo ?? true,
    especialidad: persona.especialidad ?? '',
    telefono: persona.telefono ?? '',
  }));
  const [error, setError] = useState<string | null>(null);

  const esCoach = seleccion.includes('coach');
  const hayFichaNueva = esCoach && fichaCambiada(ficha, persona);

  const alternarRol = (rol: string) => {
    setSeleccion((previos) =>
      previos.includes(rol) ? previos.filter((candidato) => candidato !== rol) : [...previos, rol],
    );
  };

  const guardar = () => {
    const validacion = validarSeleccionRoles(seleccion);

    if (!validacion.valido) {
      setError(validacion.error ?? ERROR_SIN_ROLES);
      return;
    }

    setError(null);
    alGuardar(validacion.roles, ficha);
  };

  return (
    <Modal animationType="fade" onRequestClose={alCerrar} transparent visible>
      <View style={estilos.capa}>
        <Pressable
          accessibilityLabel="Cerrar el diálogo"
          accessibilityRole="button"
          onPress={alCerrar}
          style={estilos.fondoModal}
        />
        <View accessibilityViewIsModal style={estilos.modal}>
          <View style={estilos.cabecera}>
            <Text accessibilityRole="header" style={estilos.titulo}>
              Editar a {persona.nombre}
            </Text>
            <Pressable accessibilityLabel="Cerrar" accessibilityRole="button" onPress={alCerrar}>
              <Text style={estilos.cerrar}>×</Text>
            </Pressable>
          </View>
          <Text style={estilos.ayuda}>
            Personal del equipo. El nombre y el correo los administra la propia cuenta.
          </Text>

          <ScrollView
            contentContainerStyle={estilos.cuerpo}
            dataSet={{ focoEnScrollModal: 'true' }}
          >
            <Text style={estilos.etiqueta}>Nombre</Text>
            <Text style={estilos.identidad}>{persona.nombre}</Text>

            <Text style={[estilos.etiqueta, estilos.etiquetaSeparada]}>Correo</Text>
            <Text style={estilos.identidad}>{persona.email}</Text>

            <Text style={[estilos.etiqueta, estilos.etiquetaSeparada]}>Roles</Text>
            <Text style={estilos.ayuda}>
              Una cuenta puede tener más de un rol. Los socios se gestionan en Membresías.
            </Text>
            <View style={estilos.roles}>
              {roles.map((rol) => {
                const activo = seleccion.includes(rol.id);

                return (
                  <Pressable
                    accessibilityLabel={`${activo ? 'Quitar' : 'Agregar'} ${rol.nombre}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: activo }}
                    disabled={guardando}
                    key={rol.id}
                    onPress={() => alternarRol(rol.id)}
                    style={[
                      estilos.opcion,
                      activo && estilos.opcionActiva,
                      guardando && estilos.opcionDeshabilitada,
                    ]}
                  >
                    <Text style={[estilos.opcionTexto, activo && estilos.opcionTextoActivo]}>
                      {rol.nombre}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {esCoach ? (
              <View style={estilos.anexo}>
                <Text style={estilos.etiqueta}>Ficha de coach</Text>
                <Text style={estilos.ayuda}>
                  Aparece porque tiene el rol. Quitar el rol no borra la ficha.
                </Text>

                <Text style={[estilos.etiqueta, estilos.etiquetaSeparada]}>Especialidad</Text>
                <TextInput
                  accessibilityLabel="Especialidad"
                  maxLength={60}
                  onChangeText={(texto) =>
                    setFicha((previa) => ({ ...previa, especialidad: texto }))
                  }
                  placeholder="Fuerza y acondicionamiento"
                  placeholderTextColor={colors.textMuted}
                  style={estilos.campo}
                  value={ficha.especialidad}
                />

                <Text style={[estilos.etiqueta, estilos.etiquetaSeparada]}>Teléfono</Text>
                <TextInput
                  accessibilityLabel="Teléfono"
                  keyboardType="phone-pad"
                  maxLength={20}
                  onChangeText={(texto) => setFicha((previa) => ({ ...previa, telefono: texto }))}
                  placeholder="987 654 321"
                  placeholderTextColor={colors.textMuted}
                  style={estilos.campo}
                  value={ficha.telefono}
                />

                <View style={estilos.interruptor}>
                  <Text style={estilos.interruptorTexto}>Dicta clases</Text>
                  <Text style={ficha.activo ? estilos.si : estilos.no}>
                    {ficha.activo ? 'Sí' : 'No'}
                  </Text>
                  <Switch
                    accessibilityLabel="Dicta clases"
                    onValueChange={(valor) => setFicha((previa) => ({ ...previa, activo: valor }))}
                    thumbColor={colors.text}
                    trackColor={{ false: colors.surfaceOverlay, true: colors.selection }}
                    value={ficha.activo}
                  />
                </View>
              </View>
            ) : null}

            {error ? <Text style={estilos.error}>{error}</Text> : null}
          </ScrollView>

          <Text style={estilos.pieAyuda}>
            {hayFichaNueva
              ? 'Guardar aplica los roles y también su ficha de coach.'
              : 'Guardar aplica los roles de equipo de esta cuenta.'}
          </Text>
          <View style={estilos.pie}>
            <Boton alPresionar={alCerrar} titulo="Cancelar" variante="secundario" />
            <Boton
              alPresionar={guardar}
              cargando={guardando}
              etiquetaAccesible={`Guardar los cambios de ${persona.nombre}`}
              titulo="Guardar cambios"
            />
          </View>
        </View>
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
  fondoModal: { bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 },
  modal: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.xs,
    maxHeight: '90%',
    maxWidth: 480,
    padding: spacing.lg,
    width: '100%',
  },
  cabecera: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  titulo: { ...typography.subtitle, color: colors.text, flex: 1 },
  cerrar: { color: colors.textSecondary, fontSize: 22, lineHeight: 24 },
  ayuda: { ...typography.label, color: colors.textMuted },
  cuerpo: { gap: spacing.xs },
  etiqueta: {
    ...typography.label,
    color: colors.textMuted,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  etiquetaSeparada: { marginTop: spacing.sm },
  identidad: { ...typography.body, color: colors.text },
  roles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  opcion: {
    borderColor: colors.divider,
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
  opcionActiva: { backgroundColor: colors.selection, borderColor: colors.selection },
  opcionDeshabilitada: { opacity: 0.45 },
  opcionTexto: { ...typography.button, color: colors.textSecondary },
  opcionTextoActivo: { color: colors.text },
  anexo: {
    borderTopColor: colors.divider,
    borderTopWidth: 1,
    marginTop: spacing.md,
    paddingTop: spacing.md,
  },
  campo: {
    ...typography.body,
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    marginTop: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
  },
  interruptor: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  interruptorTexto: { ...typography.body, color: colors.textSecondary, flex: 1 },
  si: { ...typography.label, color: colors.text },
  no: { ...typography.label, color: colors.textMuted },
  error: { ...typography.body, color: colors.danger, marginTop: spacing.sm },
  pieAyuda: { ...typography.label, color: colors.textMuted, marginTop: spacing.sm },
  pie: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end', marginTop: spacing.sm },
});
