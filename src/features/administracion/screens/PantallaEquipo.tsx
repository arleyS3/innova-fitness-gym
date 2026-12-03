import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { usePathname } from 'expo-router';

import { Boton } from '@/components/atoms/Boton';
import { Esqueleto } from '@/components/atoms/Esqueleto';
import { useAvisos } from '@/components/organisms/AvisoFlotante';
import { ModalDialogo } from '@/components/organisms/ModalDialogo';
import { colors, radii, spacing, typography } from '@/theme';

import { EquipoEdicionModal } from '../components/EquipoEdicionModal';
import { EquipoTabla, type AccionFila } from '../components/EquipoTabla';
import type { PersonaEquipo } from '../data/equipoRepositorio';
import { generarContrasenaTemporal } from '../domain/contrasenaTemporal';
import {
  filtrarPersonas,
  necesitaGuardarFicha,
  nombreDeRol,
  personasDelEquipo,
  rolesAsignables,
  type FichaEquipo,
} from '../domain/equipo';
import { useConfirmacionPanel } from '../hooks/useConfirmacionPanel';
import {
  useCrearCuentaEquipo,
  useEquipo,
  useGuardarFicha,
  useQuitarDelEquipo,
  useReemplazarRolesEquipo,
} from '../hooks/useEquipo';
import { useRolesPanel } from '../hooks/useRolesPanel';

/** Edición abierta: la persona elegida y la ruta en la que se abrió. */
type Edicion = { userId: string; ruta: string };

/**
 * Pantalla del equipo.
 *
 * Una tabla con las cuentas que tienen al menos un rol de equipo, su búsqueda por nombre o
 * correo y las acciones de cada fila detrás de sus tres puntos: editar abre un modal con el
 * selector de roles y quitar del equipo pide confirmación. Las dos escrituras son una sola
 * llamada atómica a la base, que además valida el rol y el último administrador, así que su
 * rechazo se muestra con el mensaje autorizado del servidor.
 *
 * @returns La pantalla completa del equipo.
 */
export function PantallaEquipo() {
  const ruta = usePathname();
  const { personas: crudas, cargando, error, recargar } = useEquipo();
  const { roles } = useRolesPanel();
  const reemplazar = useReemplazarRolesEquipo();
  const baja = useQuitarDelEquipo();
  const ficha = useGuardarFicha();
  const alta = useCrearCuentaEquipo();
  const { avisar } = useAvisos();

  // `listar_personas` devuelve también a los socios; acá se muestran solo las cuentas del
  // equipo, y el rol de socio no se dibuja como rol de staff.
  const personas = useMemo(() => personasDelEquipo(crudas), [crudas]);
  const asignables = useMemo(() => rolesAsignables(roles), [roles]);

  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState('');
  const visibles = useMemo(() => filtrarPersonas(personas, filtro), [personas, filtro]);

  // El modal se ata a la ruta y a la persona viva de la consulta: si la lista se refresca y la
  // persona ya no está, el modal se cierra en vez de editar un dato que no existe.
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const personaEnEdicion =
    edicion && edicion.ruta === ruta
      ? (personas.find((candidata) => candidata.userId === edicion.userId) ?? null)
      : null;

  // El bloque inline queda para el error de lectura del equipo: el resultado de cada mutación y
  // su rechazo se avisan arriba a la derecha, así el mismo mensaje no se repite en dos lugares.
  // El rechazo del alta se lee dentro de su modal.
  const errorVisible = error?.message ?? null;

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

  const correoSugerido = `${nombreNuevo
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '')}@innovafitness.pe`;

  // Botón y Enter aplican la misma búsqueda; tipear solo actualiza el borrador.
  const aplicarBusqueda = () => {
    setFiltro(busqueda.trim());
  };

  const limpiarBusqueda = () => {
    setBusqueda('');
    setFiltro('');
  };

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

  const abrirEdicion = (persona: PersonaEquipo) => {
    setEdicion({ ruta, userId: persona.userId });
  };

  const cerrarEdicion = () => {
    setEdicion(null);
  };

  /**
   * Guarda los roles elegidos y, solo si cambió, la ficha de coach.
   *
   * Primero los roles: si el servidor los rechaza no se guarda nada y el modal queda abierto con
   * lo elegido. Con los roles guardados, un fallo de la ficha no se presenta como un éxito: el
   * aviso dice que los roles quedaron y la ficha no.
   */
  const guardarCambios = (seleccion: string[], fichaEditada: FichaEquipo) => {
    const persona = personaEnEdicion;

    if (!persona) {
      return;
    }

    reemplazar.mutate(
      { userId: persona.userId, roles: seleccion },
      {
        onSuccess: (vigentes) => {
          const nombres = vigentes.map((rol) => nombreDeRol(roles, rol)).join(', ');
          const guardarFicha = necesitaGuardarFicha(fichaEditada, persona, vigentes);

          if (!guardarFicha) {
            avisar({
              tono: 'exito',
              mensaje: 'Roles actualizados',
              detalle: `${persona.nombre} · ${nombres}`,
            });
            cerrarEdicion();
            return;
          }

          ficha.mutate(
            { userId: persona.userId, ficha: fichaEditada },
            {
              onSuccess: () => {
                avisar({
                  tono: 'exito',
                  mensaje: 'Roles y ficha actualizados',
                  detalle: persona.nombre,
                });
                cerrarEdicion();
              },
              onError: (fallo) => {
                avisar({
                  tono: 'error',
                  mensaje: 'Se guardaron los roles, no la ficha',
                  detalle: fallo.message,
                });
              },
            },
          );
        },
        onError: (fallo) => {
          avisar({
            tono: 'error',
            mensaje: 'No se pudieron guardar los roles',
            detalle: fallo.message,
          });
        },
      },
    );
  };

  // Quitar del equipo revoca los roles de staff de esa cuenta y se confirma en el diálogo del
  // sistema: el mensaje dice qué no se borra. El diálogo se cierra al terminar, también cuando
  // falla, así el pendiente no tapa el aviso del resultado.
  const quitarEquipo = useConfirmacionPanel<PersonaEquipo>((persona, completar) => {
    baja.mutate(persona.userId, {
      onSuccess: () => {
        avisar({ tono: 'exito', mensaje: 'Quitado del equipo', detalle: persona.nombre });
        completar();
      },
      onError: (fallo) => {
        avisar({ tono: 'error', mensaje: 'No se pudo quitar del equipo', detalle: fallo.message });
        completar();
      },
    });
  });

  const accionesDe = (persona: PersonaEquipo): AccionFila[] => [
    { etiqueta: 'Editar', icono: 'editar', alPresionar: () => abrirEdicion(persona) },
    {
      etiqueta: 'Quitar del equipo',
      icono: 'cerrar',
      alPresionar: () => quitarEquipo.pedir(persona),
    },
  ];

  return (
    <ScrollView contentContainerStyle={estilos.pagina}>
      <View style={estilos.cabecera}>
        <Text accessibilityRole="header" style={estilos.titulo}>
          Equipo
        </Text>
        <Text style={estilos.subtitulo}>
          Cuentas del panel y de la app · los socios no están acá: su lugar es Membresías
        </Text>
      </View>

      <View style={estilos.barra}>
        <View style={estilos.buscador}>
          <Text style={estilos.etiquetaBusqueda}>Buscar en el equipo</Text>
          <TextInput
            accessibilityLabel="Buscar en el equipo"
            onChangeText={setBusqueda}
            onSubmitEditing={aplicarBusqueda}
            placeholder="Nombre o correo"
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
            style={estilos.campoBusqueda}
            value={busqueda}
          />
        </View>
        <Boton
          alPresionar={aplicarBusqueda}
          etiquetaAccesible="Buscar en el equipo"
          titulo="Buscar"
          variante="secundario"
        />
        {filtro === '' ? null : (
          <Boton
            alPresionar={limpiarBusqueda}
            etiquetaAccesible="Limpiar la búsqueda"
            titulo="Limpiar"
            variante="secundario"
          />
        )}
        <View style={estilos.espaciador} />
        <Boton
          alPresionar={abrirAlta}
          etiquetaAccesible="Registrar una cuenta del equipo"
          titulo="Registrar usuario"
        />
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

      <View style={estilos.tarjeta}>
        <View style={estilos.resumen}>
          <Text style={estilos.resumenTitulo}>Personas del equipo</Text>
          <Text style={estilos.contador}>
            {filtro === ''
              ? `${personas.length} ${personas.length === 1 ? 'cuenta' : 'cuentas'}`
              : `${visibles.length} de ${personas.length} cuentas`}
          </Text>
        </View>

        {cargando ? (
          <Esqueleto altoFila={64} etiqueta="Cargando equipo" filas={5} />
        ) : personas.length === 0 ? (
          <Text style={estilos.vacio}>
            Todavía no hay cuentas de equipo. Registrá la primera con «Registrar usuario».
          </Text>
        ) : visibles.length === 0 ? (
          <View style={estilos.sinResultados}>
            <Text style={estilos.vacio}>Ningún nombre ni correo coincide con «{filtro}».</Text>
            <Boton alPresionar={limpiarBusqueda} titulo="Limpiar búsqueda" variante="secundario" />
          </View>
        ) : (
          <EquipoTabla acciones={accionesDe} personas={visibles} roles={roles} />
        )}
      </View>

      {personaEnEdicion ? (
        <EquipoEdicionModal
          alCerrar={cerrarEdicion}
          alGuardar={guardarCambios}
          guardando={reemplazar.isPending || ficha.isPending}
          key={personaEnEdicion.userId}
          persona={personaEnEdicion}
          roles={asignables}
        />
      ) : null}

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
              <Boton
                alPresionar={() => setClaveNueva(generarContrasenaTemporal())}
                etiquetaAccesible="Generar otra contraseña"
                titulo="Generar"
                variante="secundario"
              />
            </View>

            <Text style={[estilos.etiqueta, estilos.etiquetaSeparada]}>Roles</Text>
            <View style={estilos.rolesEditor}>
              {asignables.map((rol) => {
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
              <Boton
                alPresionar={() => setAltaEnRuta(null)}
                titulo="Cancelar"
                variante="secundario"
              />
              <Boton
                alPresionar={crearCuenta}
                cargando={alta.isPending}
                etiquetaAccesible="Crear la cuenta del equipo"
                titulo="Crear cuenta"
              />
            </View>
          </View>
        </View>
      </Modal>

      <ModalDialogo
        acciones={[
          {
            alPresionar: quitarEquipo.confirmar,
            cargando: baja.isPending,
            titulo: 'SÍ, QUITAR DEL EQUIPO',
          },
          { alPresionar: quitarEquipo.cerrar, titulo: 'VOLVER', variante: 'secundario' },
        ]}
        alCerrar={quitarEquipo.cerrar}
        mensaje={
          quitarEquipo.pendiente
            ? 'Deja de ver el panel y sus módulos. No se borra la cuenta, ni el perfil, ni la ficha, ni el historial (asistencias, reservas, pagos): se puede volver a sumar al equipo con un rol.'
            : null
        }
        titulo={
          quitarEquipo.pendiente ? `¿Quitar del equipo a ${quitarEquipo.pendiente.nombre}?` : ''
        }
        tono="neutral"
        visible={quitarEquipo.pendiente !== null}
      />
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  pagina: { gap: spacing.md, padding: spacing.lg },
  cabecera: { gap: spacing.xs },
  titulo: { ...typography.title, color: colors.text },
  subtitulo: { ...typography.label, color: colors.textMuted },
  barra: { alignItems: 'flex-end', flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  buscador: { flex: 1, gap: spacing.xs, minWidth: 220 },
  etiquetaBusqueda: { ...typography.label, color: colors.textSecondary },
  campoBusqueda: {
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
  espaciador: { flex: 1, minWidth: spacing.md },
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
  textoError: { ...typography.body, color: colors.danger, flex: 1 },
  enlaceReintentar: { paddingHorizontal: spacing.sm },
  textoEnlace: { ...typography.button, color: colors.supportBlue },
  tarjeta: {
    backgroundColor: colors.surfaceBar,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.md,
  },
  resumen: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  resumenTitulo: { ...typography.subtitle, color: colors.text },
  contador: { ...typography.label, color: colors.textMuted },
  sinResultados: {
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  vacio: { ...typography.body, color: colors.textMuted, paddingVertical: spacing.md },
  etiqueta: {
    ...typography.label,
    color: colors.textMuted,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  etiquetaSeparada: { marginTop: spacing.md },
  anexoAyuda: { ...typography.label, color: colors.textMuted, marginTop: 2 },
  campo: {
    ...typography.body,
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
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
  opcionTexto: { ...typography.button, color: colors.textSecondary },
  opcionTextoActivo: { color: colors.text },
  fondoModal: { bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 },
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
    maxHeight: '90%',
    maxWidth: 480,
    padding: spacing.lg,
    width: '100%',
  },
  modalCabecera: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  modalTitulo: { ...typography.subtitle, color: colors.text },
  modalAyuda: { ...typography.label, color: colors.textMuted, marginBottom: spacing.sm },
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
    ...typography.button,
    color: colors.text,
    fontSize: typography.body.fontSize,
    letterSpacing: 1,
  },
  modalPie: {
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'flex-end',
    marginTop: spacing.md,
  },
});
