import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import { usePathname } from 'expo-router';

import { Esqueleto } from '@/components/atoms/Esqueleto';
import { useAvisos } from '@/components/organisms/AvisoFlotante';
import { ModalDialogo } from '@/components/organisms/ModalDialogo';
import { colors, radii, spacing, typography } from '@/theme';

import { generarContrasenaTemporal } from '../domain/contrasenaTemporal';
import type { PersonaEquipo } from '../data/equipoRepositorio';
import { useConfirmacionPanel } from '../hooks/useConfirmacionPanel';
import {
  useAsignarRol,
  useCrearCuentaEquipo,
  useEquipo,
  useGuardarFicha,
  useQuitarRol,
} from '../hooks/useEquipo';
import { useRolesPanel } from '../hooks/useRolesPanel';

/** Ancho a partir del cual la lista y el detalle conviven en dos columnas. */
const ANCHO_DOS_COLUMNAS = 900;

/** Ficha editable mientras se escribe, para no guardar en cada tecla. */
type BorradorFicha = { especialidad: string; telefono: string; activo: boolean };

/** Rol que se va a quitar: quién lo pierde y cómo se llama cada cosa en el diálogo. */
type RolPorQuitar = { userId: string; nombrePersona: string; rol: string; nombreRol: string };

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
  const ruta = usePathname();
  const { roles } = useRolesPanel();
  const asignar = useAsignarRol();
  const quitar = useQuitarRol();
  const ficha = useGuardarFicha();
  const alta = useCrearCuentaEquipo();
  const { avisar } = useAvisos();
  const [userId, setUserId] = useState<string | null>(null);
  const [borradores, setBorradores] = useState<Record<string, BorradorFicha>>({});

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

  // Atado a la ruta: si la persona navega, el modal se cierra solo sin efectos.
  const [altaEnRuta, setAltaEnRuta] = useState<string | null>(null);
  const altaAbierta = altaEnRuta === ruta;
  const [nombreNuevo, setNombreNuevo] = useState('');
  const [correoNuevo, setCorreoNuevo] = useState('');
  const [correoEditado, setCorreoEditado] = useState(false);
  const [claveNueva, setClaveNueva] = useState(() => generarContrasenaTemporal());
  const [rolesNuevos, setRolesNuevos] = useState<string[]>(['staff']);
  const [especialidadNueva, setEspecialidadNueva] = useState('');
  const [telefonoNuevo, setTelefonoNuevo] = useState('');
  const [errorAlta, setErrorAlta] = useState<string | null>(null);

  const esCoach = Boolean(persona?.roles.includes('coach'));
  // El bloque inline queda para el error de lectura del equipo: el resultado de cada mutación y
  // el rechazo de las que no tienen formulario se avisan arriba a la derecha, así el mismo
  // mensaje no se repite en dos lugares. El rechazo del alta se lee dentro de su modal.
  const errorVisible = error?.message ?? null;
  const cambiando = asignar.isPending || quitar.isPending;

  const correoSugerido = `${nombreNuevo
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '')}@innovafitness.pe`;

  const abrirAlta = () => {
    setNombreNuevo('');
    setCorreoNuevo('');
    setCorreoEditado(false);
    setClaveNueva(generarContrasenaTemporal());
    setRolesNuevos(['staff']);
    setEspecialidadNueva('');
    setTelefonoNuevo('');
    setErrorAlta(null);
    setAltaEnRuta(ruta);
  };

  const crearCuenta = () => {
    if (rolesNuevos.length === 0) {
      setErrorAlta('Elegí al menos un rol');
      return;
    }

    setErrorAlta(null);
    const correo = (correoEditado ? correoNuevo : correoSugerido).trim();

    alta.mutate(
      {
        nombre: nombreNuevo,
        email: correo,
        password: claveNueva,
        roles: rolesNuevos,
        especialidad: rolesNuevos.includes('coach') ? especialidadNueva : undefined,
        telefono: rolesNuevos.includes('coach') ? telefonoNuevo : undefined,
      },
      {
        onSuccess: () => {
          avisar({ tono: 'exito', mensaje: 'Cuenta creada', detalle: correo });
          setAltaEnRuta(null);
        },
        // Un rechazo no cierra el modal: lo tipeado (y la contraseña temporal generada) sigue
        // ahí y el mensaje se lee junto a los campos, no en el aviso flotante.
        onError: (fallo: Error) => {
          setErrorAlta(fallo.message);
        },
      },
    );
  };

  // Quitar un rol pierde capacidades de un tercero y se confirma en el diálogo del sistema;
  // asignarlo no es destructivo y sigue saliendo directo desde el chip. El diálogo se cierra al
  // terminar, también cuando falla, así el pendiente no tapa el aviso del resultado.
  const quitarRol = useConfirmacionPanel<RolPorQuitar>((pendiente, completar) => {
    quitar.mutate(
      { userId: pendiente.userId, rol: pendiente.rol },
      {
        onSuccess: () => {
          avisar({
            tono: 'exito',
            mensaje: 'Rol quitado',
            detalle: `${pendiente.nombreRol} · ${pendiente.nombrePersona}`,
          });
          completar();
        },
        onError: (fallo) => {
          avisar({ tono: 'error', mensaje: 'No se pudo quitar el rol', detalle: fallo.message });
          completar();
        },
      },
    );
  });

  const alternarRol = (rol: string, activo: boolean) => {
    if (!persona) {
      return;
    }

    if (activo) {
      quitarRol.pedir({
        userId: persona.userId,
        nombrePersona: persona.nombre,
        rol,
        nombreRol: roles.find((catalogo) => catalogo.id === rol)?.nombre ?? rol,
      });
      return;
    }

    const nombreRol = roles.find((catalogo) => catalogo.id === rol)?.nombre ?? rol;

    asignar.mutate(
      { userId: persona.userId, rol },
      {
        onSuccess: () => {
          avisar({
            tono: 'exito',
            mensaje: 'Rol asignado',
            detalle: `${nombreRol} · ${persona.nombre}`,
          });
        },
        onError: (fallo) => {
          avisar({ tono: 'error', mensaje: 'No se pudo asignar el rol', detalle: fallo.message });
        },
      },
    );
  };

  const guardarFicha = () => {
    if (!persona) {
      return;
    }

    ficha.mutate(
      { userId: persona.userId, ficha: borrador },
      {
        onSuccess: () => {
          avisar({ tono: 'exito', mensaje: 'Ficha actualizada', detalle: persona.nombre });
        },
        onError: (fallo) => {
          avisar({ tono: 'error', mensaje: 'No se pudo guardar la ficha', detalle: fallo.message });
        },
      },
    );
  };

  if (cargando) {
    return (
      <View style={estilos.centro}>
        <Esqueleto altoFila={52} etiqueta="Cargando equipo" filas={5} />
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
        <Pressable
          accessibilityLabel="Crear una cuenta del equipo"
          accessibilityRole="button"
          onPress={abrirAlta}
          style={({ pressed }) => [estilos.boton, pressed && estilos.botonPresionado]}
        >
          <Text style={estilos.botonTexto}>+ Nueva cuenta</Text>
        </Pressable>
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
            </>
          ) : (
            <Text style={estilos.vacio}>Elegí una persona para ver sus roles.</Text>
          )}
        </View>
      </View>
      <Modal
        animationType="fade"
        onRequestClose={() => setAltaEnRuta(null)}
        transparent
        visible={altaAbierta}
      >
        <View style={estilos.capa}>
          <Pressable
            accessibilityLabel="Cerrar el diálogo"
            accessibilityRole="button"
            onPress={() => setAltaEnRuta(null)}
            style={estilos.fondoModal}
          />
          <View accessibilityViewIsModal style={estilos.modal}>
            <View style={estilos.modalCabecera}>
              <Text accessibilityRole="header" style={estilos.modalTitulo}>
                Nueva cuenta
              </Text>
              <Pressable
                accessibilityLabel="Cerrar"
                accessibilityRole="button"
                onPress={() => setAltaEnRuta(null)}
              >
                <Text style={estilos.cerrarTexto}>×</Text>
              </Pressable>
            </View>
            <Text style={estilos.modalAyuda}>
              Una cuenta, sus roles y su ficha. La persona recibe la contraseña temporal.
            </Text>

            <Text style={estilos.etiqueta}>Nombre</Text>
            <TextInput
              accessibilityLabel="Nombre de la persona"
              autoFocus
              onChangeText={setNombreNuevo}
              placeholder="Renzo Aliaga"
              placeholderTextColor={colors.textMuted}
              style={estilos.campo}
              value={nombreNuevo}
            />

            <Text style={[estilos.etiqueta, estilos.etiquetaSeparada]}>Correo</Text>
            <TextInput
              accessibilityLabel="Correo de acceso"
              autoCapitalize="none"
              onChangeText={(texto) => {
                setCorreoEditado(true);
                setCorreoNuevo(texto);
              }}
              placeholder={correoSugerido}
              placeholderTextColor={colors.textMuted}
              style={estilos.campo}
              value={correoEditado ? correoNuevo : correoSugerido}
            />
            <Text style={estilos.anexoAyuda}>Se arma solo con el nombre; se puede cambiar.</Text>

            <Text style={[estilos.etiqueta, estilos.etiquetaSeparada]}>Contraseña temporal</Text>
            <View style={estilos.claveFila}>
              <Text style={estilos.claveTexto}>{claveNueva}</Text>
              <Pressable
                accessibilityLabel="Generar otra contraseña"
                accessibilityRole="button"
                onPress={() => setClaveNueva(generarContrasenaTemporal())}
                style={estilos.botonSecundario}
              >
                <Text style={estilos.botonSecundarioTexto}>Generar</Text>
              </Pressable>
            </View>

            <Text style={[estilos.etiqueta, estilos.etiquetaSeparada]}>Roles</Text>
            <View style={estilos.rolesEditor}>
              {roles.map((rol) => {
                const activo = rolesNuevos.includes(rol.id);

                return (
                  <Pressable
                    accessibilityLabel={`${activo ? 'Quitar' : 'Agregar'} ${rol.nombre}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: activo }}
                    key={rol.id}
                    onPress={() =>
                      setRolesNuevos((previos) =>
                        previos.includes(rol.id)
                          ? previos.filter((candidato) => candidato !== rol.id)
                          : [...previos, rol.id],
                      )
                    }
                    style={[estilos.opcion, activo && estilos.opcionActiva]}
                  >
                    <Text style={[estilos.opcionTexto, activo && estilos.opcionTextoActivo]}>
                      {rol.nombre}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {rolesNuevos.includes('coach') ? (
              <>
                <Text style={[estilos.etiqueta, estilos.etiquetaSeparada]}>Especialidad</Text>
                <TextInput
                  accessibilityLabel="Especialidad del coach"
                  maxLength={60}
                  onChangeText={setEspecialidadNueva}
                  placeholder="Fuerza y acondicionamiento"
                  placeholderTextColor={colors.textMuted}
                  style={estilos.campo}
                  value={especialidadNueva}
                />
                <Text style={[estilos.etiqueta, estilos.etiquetaSeparada]}>Teléfono</Text>
                <TextInput
                  accessibilityLabel="Teléfono del coach"
                  keyboardType="phone-pad"
                  maxLength={20}
                  onChangeText={setTelefonoNuevo}
                  placeholder="987 654 321"
                  placeholderTextColor={colors.textMuted}
                  style={estilos.campo}
                  value={telefonoNuevo}
                />
              </>
            ) : null}

            {errorAlta ? <Text style={estilos.textoError}>{errorAlta}</Text> : null}

            <View style={estilos.modalPie}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setAltaEnRuta(null)}
                style={estilos.botonSecundario}
              >
                <Text style={estilos.botonSecundarioTexto}>Cancelar</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={alta.isPending}
                onPress={crearCuenta}
                style={({ pressed }) => [
                  estilos.boton,
                  (pressed || alta.isPending) && estilos.botonPresionado,
                ]}
              >
                <Text style={estilos.botonTexto}>
                  {alta.isPending ? 'Creando…' : 'Crear cuenta'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <ModalDialogo
        acciones={[
          {
            alPresionar: quitarRol.confirmar,
            cargando: quitar.isPending,
            titulo: 'SÍ, QUITAR EL ROL',
          },
          { alPresionar: quitarRol.cerrar, titulo: 'VOLVER', variante: 'secundario' },
        ]}
        alCerrar={quitarRol.cerrar}
        mensaje={
          quitarRol.pendiente
            ? 'Pierde lo que ese rol le habilita en el panel. La cuenta, sus datos y su ficha quedan: el rol se puede asignar de nuevo.'
            : null
        }
        titulo={
          quitarRol.pendiente
            ? `¿Quitar el rol ${quitarRol.pendiente.nombreRol} a ${quitarRol.pendiente.nombrePersona}?`
            : ''
        }
        tono="neutral"
        visible={quitarRol.pendiente !== null}
      />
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
  personaTexto: { flex: 1, gap: spacing.xxs },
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
  chipsRoles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    justifyContent: 'flex-end',
  },
  chip: {
    borderColor: colors.divider,
    borderRadius: radii.pill,
    borderWidth: 1,
    color: colors.textSecondary,
    fontFamily: typography.label.fontFamily,
    fontSize: 10,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  detalleCabecera: {
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
    paddingBottom: spacing.sm,
  },
  detalleTexto: { gap: spacing.xxs },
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
    fontSize: typography.label.fontSize,
  },
  opcionTextoActivo: { color: colors.text },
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
  fondoModal: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  capa: {
    alignItems: 'center',
    backgroundColor: colors.backdrop,
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modal: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.xs,
    maxWidth: 480,
    padding: spacing.lg,
    width: '100%',
  },
  modalCabecera: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  modalTitulo: {
    color: colors.text,
    fontFamily: typography.subtitle.fontFamily,
    fontSize: typography.subtitle.fontSize,
  },
  modalAyuda: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
    marginBottom: spacing.sm,
  },
  cerrarTexto: { color: colors.textSecondary, fontSize: 22, lineHeight: 24 },
  claveFila: {
    alignItems: 'center',
    backgroundColor: colors.surfaceOverlay,
    borderRadius: radii.md,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  claveTexto: {
    color: colors.text,
    fontFamily: typography.button.fontFamily,
    fontSize: typography.body.fontSize,
    letterSpacing: 1,
  },
  botonSecundario: {
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: spacing.md,
  },
  botonSecundarioTexto: {
    color: colors.textSecondary,
    fontFamily: typography.button.fontFamily,
    fontSize: typography.label.fontSize,
  },
  modalPie: {
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'flex-end',
    marginTop: spacing.md,
  },
  vacio: {
    color: colors.textMuted,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
  },
});
