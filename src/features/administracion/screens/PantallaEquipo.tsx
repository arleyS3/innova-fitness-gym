import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

import type { PersonaEquipo } from '../data/equipoRepositorio';
import { useAsignarRol, useEquipo, useGuardarFicha, useQuitarRol } from '../hooks/useEquipo';
import { useRolesPanel } from '../hooks/useRolesPanel';

/** Ancho a partir del cual la lista y el detalle conviven en dos columnas. */
const ANCHO_DOS_COLUMNAS = 900;

/** Ficha editable mientras se escribe, para no guardar en cada tecla. */
type BorradorFicha = { especialidad: string; telefono: string; activo: boolean };

/** Arma el borrador de la ficha de una persona. */
function borradorDe(persona: PersonaEquipo | null): BorradorFicha {
  return {
    especialidad: persona?.especialidad ?? '',
    telefono: persona?.telefono ?? '',
    activo: persona?.coachActivo ?? true,
  };
}

/**
 * Pantalla del equipo.
 *
 * Cada fila es una persona, no un coach: los roles son chips que se encienden y apagan y la
 * ficha de coach aparece solo cuando ese rol está puesto. La asignación la valida la base, así
 * que un rol sin capacidades o el último administrador se rechazan con su mensaje.
 *
 * @returns La pantalla completa del equipo.
 */
export function PantallaEquipo() {
  const { width } = useWindowDimensions();
  const dosColumnas = width >= ANCHO_DOS_COLUMNAS;
  const { personas, cargando, error, recargar } = useEquipo();
  const { roles } = useRolesPanel();
  const asignar = useAsignarRol();
  const quitar = useQuitarRol();
  const ficha = useGuardarFicha();
  const [userId, setUserId] = useState<string | null>(null);
  const [borradores, setBorradores] = useState<Record<string, BorradorFicha>>({});
  const [aviso, setAviso] = useState<string | null>(null);

  const persona = useMemo(
    () => personas.find((candidata) => candidata.userId === userId) ?? personas[0] ?? null,
    [personas, userId],
  );

  // El borrador vive por persona: lo escrito sobrevive al cambiar de fila y no se pisa con la
  // respuesta del servidor mientras la persona sigue editando.
  const borrador = (persona && borradores[persona.userId]) || borradorDe(persona);
  const actualizarBorrador = (cambio: Partial<BorradorFicha>) => {
    if (!persona) {
      return;
    }

    setBorradores((previos) => ({
      ...previos,
      [persona.userId]: { ...borrador, ...cambio },
    }));
  };

  const esCoach = Boolean(persona?.roles.includes('coach'));
  const errorVisible =
    error?.message ?? asignar.error?.message ?? quitar.error?.message ?? ficha.error?.message;
  const cambiando = asignar.isPending || quitar.isPending;

  const alternarRol = (rol: string, activo: boolean) => {
    if (!persona) {
      return;
    }

    setAviso(null);
    const mutacion = activo ? asignar : quitar;

    mutacion.mutate(
      { userId: persona.userId, rol },
      {
        onSuccess: () => setAviso(activo ? `Rol ${rol} asignado` : `Rol ${rol} quitado`),
        onError: (fallo) => setAviso(fallo.message),
      },
    );
  };

  const guardarFicha = () => {
    if (!persona) {
      return;
    }

    setAviso(null);
    ficha.mutate(
      { userId: persona.userId, ficha: borrador },
      {
        onSuccess: () => setAviso('Ficha guardada'),
        onError: (fallo) => setAviso(fallo.message),
      },
    );
  };

  if (cargando) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator accessibilityLabel="Cargando equipo" color={colors.text} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={estilos.pagina}>
      <View style={estilos.cabecera}>
        <View style={estilos.cabeceraTexto}>
          <Text accessibilityRole="header" style={estilos.titulo}>
            Equipo
          </Text>
          <Text style={estilos.subtitulo}>
            {personas.length} {personas.length === 1 ? 'cuenta' : 'cuentas'} · los socios no están
            acá: su lugar es Membresías
          </Text>
        </View>
      </View>

      {errorVisible ? (
        <View style={estilos.bloqueError}>
          <Text style={estilos.textoError}>{errorVisible}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void recargar()}
            style={estilos.enlaceReintentar}
          >
            <Text style={estilos.textoEnlace}>Reintentar</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={[estilos.grilla, dosColumnas && estilos.grillaDosColumnas]}>
        <View style={estilos.columnaLista}>
          <Text style={estilos.etiqueta}>Personas</Text>
          {personas.length === 0 ? (
            <Text style={estilos.vacio}>Todavía no hay cuentas de equipo.</Text>
          ) : null}
          {personas.map((candidata) => {
            const activa = candidata.userId === persona?.userId;

            return (
              <Pressable
                accessibilityLabel={`Ver roles de ${candidata.nombre}`}
                accessibilityRole="button"
                accessibilityState={{ selected: activa }}
                key={candidata.userId}
                onPress={() => setUserId(candidata.userId)}
                style={[estilos.filaPersona, activa && estilos.filaPersonaActiva]}
              >
                <View style={estilos.personaTexto}>
                  <Text style={estilos.personaNombre}>{candidata.nombre}</Text>
                  <Text style={estilos.personaCorreo}>{candidata.email}</Text>
                </View>
                <View style={estilos.chipsRoles}>
                  {candidata.roles.map((rol) => (
                    <Text key={rol} style={estilos.chip}>
                      {roles.find((catalogo) => catalogo.id === rol)?.nombre ?? rol}
                    </Text>
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={estilos.columnaDetalle}>
          {persona ? (
            <>
              <View style={estilos.detalleCabecera}>
                <View style={estilos.detalleTexto}>
                  <Text style={estilos.detalleTitulo}>{persona.nombre}</Text>
                  <Text style={estilos.detalleMeta}>{persona.email}</Text>
                </View>
              </View>

              <Text style={[estilos.etiqueta, estilos.etiquetaSeparada]}>Roles</Text>
              <View style={estilos.rolesEditor}>
                {roles.map((rol) => {
                  const activo = persona.roles.includes(rol.id);

                  return (
                    <Pressable
                      accessibilityLabel={`${activo ? 'Quitar' : 'Asignar'} ${rol.nombre}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected: activo }}
                      disabled={cambiando}
                      key={rol.id}
                      onPress={() => alternarRol(rol.id, !activo)}
                      style={[
                        estilos.opcion,
                        activo && estilos.opcionActiva,
                        cambiando && estilos.opcionDeshabilitada,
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
                  <Text style={estilos.anexoAyuda}>
                    Aparece porque tiene el rol. Quitar el rol no borra la ficha.
                  </Text>

                  <Text style={[estilos.etiqueta, estilos.etiquetaSeparada]}>Especialidad</Text>
                  <TextInput
                    accessibilityLabel="Especialidad"
                    maxLength={60}
                    onChangeText={(texto) => actualizarBorrador({ especialidad: texto })}
                    placeholder="Fuerza y acondicionamiento"
                    placeholderTextColor={colors.textMuted}
                    style={estilos.campo}
                    value={borrador.especialidad}
                  />

                  <Text style={[estilos.etiqueta, estilos.etiquetaSeparada]}>Teléfono</Text>
                  <TextInput
                    accessibilityLabel="Teléfono"
                    keyboardType="phone-pad"
                    maxLength={20}
                    onChangeText={(texto) => actualizarBorrador({ telefono: texto })}
                    placeholder="987 654 321"
                    placeholderTextColor={colors.textMuted}
                    style={estilos.campo}
                    value={borrador.telefono}
                  />

                  <View style={estilos.interruptorFila}>
                    <Text style={estilos.interruptorTexto}>Dicta clases</Text>
                    <Text style={borrador.activo ? estilos.si : estilos.no}>
                      {borrador.activo ? 'Sí' : 'No'}
                    </Text>
                    <Switch
                      accessibilityLabel="Dicta clases"
                      onValueChange={(valor) => actualizarBorrador({ activo: valor })}
                      thumbColor={colors.text}
                      trackColor={{ false: colors.surfaceOverlay, true: colors.selection }}
                      value={borrador.activo}
                    />
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    disabled={ficha.isPending}
                    onPress={guardarFicha}
                    style={({ pressed }) => [
                      estilos.boton,
                      (pressed || ficha.isPending) && estilos.botonPresionado,
                    ]}
                  >
                    <Text style={estilos.botonTexto}>
                      {ficha.isPending ? 'Guardando…' : 'Guardar ficha'}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Text style={estilos.notaPie}>
                  Sin el rol de coach no hay ficha: los datos de la persona viven en su cuenta y los
                  edita la propia persona desde la app.
                </Text>
              )}

              {aviso ? (
                <Text accessibilityLiveRegion="polite" style={estilos.aviso}>
                  {aviso}
                </Text>
              ) : null}
            </>
          ) : (
            <Text style={estilos.vacio}>Elegí una persona para ver sus roles.</Text>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  pagina: { gap: spacing.md, padding: spacing.lg },
  centro: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  cabecera: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.md },
  cabeceraTexto: { flex: 1, gap: spacing.xs },
  titulo: {
    color: colors.text,
    fontFamily: typography.title.fontFamily,
    fontSize: typography.title.fontSize,
    lineHeight: typography.title.lineHeight,
  },
  subtitulo: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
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
  enlaceReintentar: { paddingHorizontal: spacing.sm },
  textoEnlace: {
    color: colors.supportBlue,
    fontFamily: typography.button.fontFamily,
    fontSize: typography.button.fontSize,
  },
  grilla: { gap: spacing.md },
  grillaDosColumnas: { alignItems: 'flex-start', flexDirection: 'row' },
  columnaLista: {
    backgroundColor: colors.surfaceBar,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    flex: 1,
    gap: spacing.xs,
    minWidth: 260,
    padding: spacing.md,
  },
  columnaDetalle: {
    backgroundColor: colors.surfaceBar,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    flex: 2,
    minWidth: 320,
    padding: spacing.md,
  },
  etiqueta: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  etiquetaSeparada: { marginTop: spacing.md },
  filaPersona: {
    alignItems: 'center',
    borderRadius: radii.sm,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
    minHeight: 52,
    paddingHorizontal: spacing.sm,
  },
  filaPersonaActiva: { backgroundColor: colors.selectionVeilStrong },
  personaTexto: { flex: 1, gap: 2 },
  personaNombre: {
    color: colors.text,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
  },
  personaCorreo: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: 11,
  },
  chipsRoles: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, justifyContent: 'flex-end' },
  chip: {
    borderColor: colors.divider,
    borderRadius: radii.pill,
    borderWidth: 1,
    color: colors.textSecondary,
    fontFamily: typography.label.fontFamily,
    fontSize: 10,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  detalleCabecera: {
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
    paddingBottom: spacing.sm,
  },
  detalleTexto: { gap: 2 },
  detalleTitulo: {
    color: colors.text,
    fontFamily: typography.subtitle.fontFamily,
    fontSize: typography.subtitle.fontSize,
  },
  detalleMeta: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
  },
  rolesEditor: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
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
  opcionTexto: {
    color: colors.textSecondary,
    fontFamily: typography.button.fontFamily,
    fontSize: 12,
  },
  opcionTextoActivo: { color: '#FFFFFF' },
  anexo: {
    borderTopColor: colors.divider,
    borderTopWidth: 1,
    marginTop: spacing.md,
    paddingTop: spacing.md,
  },
  anexoAyuda: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: 11,
    marginTop: 2,
  },
  campo: {
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
  },
  interruptorFila: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  interruptorTexto: {
    color: colors.textSecondary,
    flex: 1,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
  },
  si: { color: colors.text, fontFamily: typography.label.fontFamily, fontSize: 11 },
  no: { color: colors.textMuted, fontFamily: typography.label.fontFamily, fontSize: 11 },
  boton: {
    alignItems: 'center',
    backgroundColor: colors.action,
    borderRadius: radii.md,
    justifyContent: 'center',
    marginTop: spacing.md,
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  botonPresionado: { opacity: 0.85 },
  botonTexto: {
    color: colors.onPrimary,
    fontFamily: typography.button.fontFamily,
    fontSize: typography.button.fontSize,
  },
  notaPie: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
    lineHeight: 18,
    marginTop: spacing.md,
  },
  aviso: {
    color: colors.supportBlue,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
    marginTop: spacing.md,
  },
  vacio: {
    color: colors.textMuted,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
  },
});
