import { useMemo, useState } from 'react';
import { usePathname } from 'expo-router';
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

import { BotonIcono } from '@/components/atoms/BotonIcono';
import { Esqueleto } from '@/components/atoms/Esqueleto';
import { useAvisos } from '@/components/organisms/AvisoFlotante';
import { ModalDialogo } from '@/components/organisms/ModalDialogo';
import { colors, radii, spacing, typography } from '@/theme';

import { CAPACIDADES, MODULOS, modulosVisibles, type AreaCapacidad } from '../domain/capacidades';
import { puedeEliminarRol, validarRol } from '../domain/validacionRol';
import type { RolPanel } from '../data/rolesPanelRepositorio';
import {
  useAlternarCapacidad,
  useCapacidadesDelRol,
  useCrearRol,
  useEliminarRol,
  useRenombrarRol,
  useRolesPanel,
} from '../hooks/useRolesPanel';

/** Ancho a partir del cual la lista de roles y la matriz conviven en dos columnas. */
const ANCHO_DOS_COLUMNAS = 900;

/** Orden y título de las áreas de la matriz. */
const AREAS: { id: AreaCapacidad; titulo: string; nota?: string }[] = [
  { id: 'mostrador', titulo: 'Mostrador' },
  { id: 'agenda', titulo: 'Agenda' },
  { id: 'reportes', titulo: 'Reportes' },
  { id: 'catalogo', titulo: 'Catálogo', nota: 'fijo por seguridad' },
  { id: 'equipo', titulo: 'Equipo', nota: 'fijo por seguridad' },
];

/**
 * Pantalla de roles y permisos.
 *
 * La lista de roles va en una columna y la matriz del rol elegido al lado, con un interruptor
 * por capacidad. El alta de rol solo pide el nombre y de qué rol copiar las capacidades: un rol
 * sin capacidades no habilita ningún módulo y la base no deja asignarlo.
 *
 * @returns La pantalla completa con su modal de alta.
 */
export function PantallaRolesPermisos() {
  const { width } = useWindowDimensions();
  const dosColumnas = width >= ANCHO_DOS_COLUMNAS;
  const ruta = usePathname();
  const { roles, capacidades, cargando, error, recargar } = useRolesPanel();
  const { avisar } = useAvisos();
  const [rolElegido, setRolElegido] = useState<string | null>(null);
  const [altaEnRuta, setAltaEnRuta] = useState<string | null>(null);
  const altaAbierta = altaEnRuta === ruta;
  const [nombreNuevo, setNombreNuevo] = useState('');
  const [copiarDe, setCopiarDe] = useState('staff');
  const [errorAlta, setErrorAlta] = useState<string | null>(null);
  const [renombrarEnRuta, setRenombrarEnRuta] = useState<string | null>(null);
  const renombrarAbierto = renombrarEnRuta === ruta;
  const [nombreRenombrado, setNombreRenombrado] = useState('');
  const [errorRenombrar, setErrorRenombrar] = useState<string | null>(null);
  const [rolAEliminar, setRolAEliminar] = useState<RolPanel | null>(null);

  const elegido = useMemo(
    () => roles.find((rol) => rol.id === rolElegido) ?? roles[0] ?? null,
    [roles, rolElegido],
  );
  const matriz = useCapacidadesDelRol(elegido?.id ?? null);
  const alternar = useAlternarCapacidad();
  const crear = useCrearRol();
  const renombrar = useRenombrarRol();
  const eliminar = useEliminarRol();

  const errorVisible = error?.message ?? null;

  /**
   * Enciende o apaga una capacidad y avisa solo el fallo.
   *
   * Alternar es una microacción repetida: el propio interruptor muestra el resultado, así que el
   * éxito no lleva aviso. El rechazo sí, porque el interruptor vuelve a su estado anterior y hay
   * que explicar por qué.
   *
   * @param capacidadId - Capacidad que se cambia.
   * @param activo - Estado nuevo que pide el interruptor.
   */
  const cambiarCapacidad = (capacidadId: string, activo: boolean) => {
    if (!elegido) {
      return;
    }

    alternar.mutate(
      { rol: elegido.id, capacidad: capacidadId, activo },
      {
        onError: (fallo) =>
          avisar({
            tono: 'error',
            mensaje: 'No se pudo cambiar la capacidad',
            detalle: fallo.message,
          }),
      },
    );
  };

  const abrirAlta = () => {
    setNombreNuevo('');
    setCopiarDe('staff');
    setErrorAlta(null);
    setAltaEnRuta(ruta);
  };

  const confirmarAlta = () => {
    const validacion = validarRol({ nombre: nombreNuevo, copiarDe });

    if (!validacion.valido) {
      setErrorAlta(validacion.errores.nombre ?? 'Revisá el nombre');
      return;
    }

    crear.mutate(validacion.valor, {
      onSuccess: () => {
        avisar({ tono: 'exito', mensaje: 'Rol creado', detalle: validacion.valor.nombre });
        setAltaEnRuta(null);
        setRolElegido(validacion.valor.id);
      },
      onError: (fallo) => {
        avisar({
          tono: 'error',
          mensaje: 'No se pudo crear el rol',
          detalle: fallo.message,
        });
        setAltaEnRuta(null);
      },
    });
  };

  const abrirEliminar = () => {
    if (!elegido) {
      return;
    }

    const decision = puedeEliminarRol({ sistema: elegido.sistema, personas: elegido.personas });
    if (!decision.permitido) {
      return;
    }

    setRolAEliminar(elegido);
  };

  const cerrarEliminacion = () => {
    setRolAEliminar(null);
  };

  const confirmarEliminacion = () => {
    if (rolAEliminar === null || eliminar.isPending) {
      return;
    }

    const rol = rolAEliminar;

    eliminar.mutate(rol.id, {
      onSuccess: () => {
        avisar({ tono: 'exito', mensaje: 'Rol eliminado', detalle: rol.nombre });
        setRolAEliminar(null);
        setRolElegido(null);
      },
      onError: (fallo) => {
        avisar({
          tono: 'error',
          mensaje: 'No se pudo eliminar el rol',
          detalle: fallo.message,
        });
        setRolAEliminar(null);
      },
    });
  };

  const abrirRenombrar = () => {
    if (!elegido) {
      return;
    }

    setNombreRenombrado(elegido.nombre);
    setErrorRenombrar(null);
    setRenombrarEnRuta(ruta);
  };

  const confirmarRenombrar = () => {
    if (!elegido) {
      return;
    }

    const validacion = validarRol({ nombre: nombreRenombrado });

    if (!validacion.valido) {
      setErrorRenombrar(validacion.errores.nombre ?? 'Revisá el nombre');
      return;
    }

    renombrar.mutate(
      { rol: elegido.id, nombre: validacion.valor.nombre },
      {
        onSuccess: () => {
          avisar({ tono: 'exito', mensaje: 'Rol renombrado', detalle: validacion.valor.nombre });
          setRenombrarEnRuta(null);
        },
        onError: (fallo) => {
          avisar({
            tono: 'error',
            mensaje: 'No se pudo renombrar el rol',
            detalle: fallo.message,
          });
          setRenombrarEnRuta(null);
        },
      },
    );
  };

  if (cargando) {
    return (
      <View style={estilos.centro}>
        <Esqueleto altoFila={52} etiqueta="Cargando roles" filas={4} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={estilos.pagina}>
      <View style={estilos.cabecera}>
        <View style={estilos.cabeceraTexto}>
          <Text accessibilityRole="header" style={estilos.titulo}>
            Roles y permisos
          </Text>
          <Text style={estilos.subtitulo}>
            {roles.length} roles · {capacidades.length} capacidades · los cambios se aplican en la
            base
          </Text>
        </View>
        <Pressable
          accessibilityLabel="Crear un rol"
          accessibilityRole="button"
          onPress={abrirAlta}
          style={({ pressed }) => [estilos.boton, pressed && estilos.botonPresionado]}
        >
          <Text style={estilos.botonTexto}>+ Nuevo rol</Text>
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
        <View style={estilos.columnaRoles}>
          <Text style={estilos.etiqueta}>Roles</Text>
          {roles.map((rol) => {
            const activo = rol.id === elegido?.id;

            return (
              <Pressable
                accessibilityLabel={`Ver permisos de ${rol.nombre}`}
                accessibilityRole="button"
                accessibilityState={{ selected: activo }}
                key={rol.id}
                onPress={() => setRolElegido(rol.id)}
                style={[estilos.filaRol, activo && estilos.filaRolActiva]}
              >
                <View style={estilos.rolTexto}>
                  <Text style={estilos.rolNombre}>{rol.nombre}</Text>
                  <Text style={estilos.rolPersonas}>
                    {rol.personas} {rol.personas === 1 ? 'persona' : 'personas'}
                  </Text>
                </View>
                <Text style={estilos.rolMarca}>{rol.sistema ? 'Sistema' : 'Editable'}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={estilos.columnaMatriz}>
          {elegido ? (
            <>
              <View style={estilos.detalleCabecera}>
                <View style={estilos.detalleTexto}>
                  <Text style={estilos.detalleTitulo}>{elegido.nombre}</Text>
                  <Text style={estilos.detalleMeta}>
                    {elegido.personas} {elegido.personas === 1 ? 'persona' : 'personas'} ·{' '}
                    {elegido.sistema ? 'rol de sistema' : 'rol editable'}
                  </Text>
                </View>
                <View style={estilos.detalleAcciones}>
                  <BotonIcono
                    alPresionar={abrirRenombrar}
                    deshabilitado={elegido.sistema || renombrar.isPending}
                    etiqueta={`Renombrar ${elegido.nombre}`}
                    icono="editar"
                    pista="Renombrar"
                  />
                  <Pressable
                    accessibilityLabel={`Eliminar ${elegido.nombre}`}
                    accessibilityRole="button"
                    disabled={
                      !puedeEliminarRol({
                        sistema: elegido.sistema,
                        personas: elegido.personas,
                      }).permitido || eliminar.isPending
                    }
                    onPress={abrirEliminar}
                    style={({ pressed }) => [
                      estilos.botonSecundario,
                      (!puedeEliminarRol({
                        sistema: elegido.sistema,
                        personas: elegido.personas,
                      }).permitido ||
                        eliminar.isPending) &&
                        estilos.botonDeshabilitado,
                      pressed && estilos.botonPresionado,
                    ]}
                  >
                    <Text style={estilos.botonSecundarioTexto}>Eliminar</Text>
                  </Pressable>
                </View>
              </View>

              {matriz.cargando ? (
                <Esqueleto altoFila={46} etiqueta="Cargando permisos" filas={5} />
              ) : null}

              {AREAS.map((area) => {
                const delArea = capacidades.filter((capacidad) => capacidad.area === area.id);

                if (delArea.length === 0) {
                  return null;
                }

                return (
                  <View key={area.id} style={estilos.grupo}>
                    <Text style={estilos.etiqueta}>
                      {area.titulo}
                      {area.nota ? ` · ${area.nota}` : ''}
                    </Text>
                    {delArea.map((capacidad) => {
                      const encendida = matriz.capacidades.includes(capacidad.id);
                      const bloqueada = Boolean(capacidad.fija) || elegido.sistema;

                      return (
                        <View key={capacidad.id} style={estilos.filaCapacidad}>
                          <View style={estilos.capacidadTexto}>
                            <Text style={estilos.capacidadNombre}>{capacidad.nombre}</Text>
                            <Text style={estilos.capacidadDetalle}>{capacidad.detalle}</Text>
                          </View>
                          <View style={estilos.capacidadControl}>
                            {capacidad.fija ? <Text style={estilos.fijo}>Fijo</Text> : null}
                            <Text style={encendida ? estilos.si : estilos.no}>
                              {encendida ? 'Sí' : 'No'}
                            </Text>
                            <Switch
                              accessibilityLabel={`${capacidad.nombre} para ${elegido.nombre}`}
                              disabled={bloqueada || alternar.isPending}
                              onValueChange={(valor) => cambiarCapacidad(capacidad.id, valor)}
                              thumbColor={colors.text}
                              trackColor={{ false: colors.surfaceOverlay, true: colors.selection }}
                              value={encendida}
                            />
                          </View>
                        </View>
                      );
                    })}
                  </View>
                );
              })}

              <View style={estilos.previa}>
                <Text style={estilos.etiqueta}>Con estas capacidades ve</Text>
                <View style={estilos.previaChips}>
                  {MODULOS.map((modulo) => {
                    const visible = modulosVisibles(matriz.capacidades).includes(modulo.id);

                    return (
                      <Text
                        key={modulo.id}
                        style={[estilos.moduloChip, !visible && estilos.moduloOculto]}
                      >
                        {modulo.etiqueta}
                      </Text>
                    );
                  })}
                </View>
              </View>

              <Text style={estilos.notaPie}>
                Las capacidades fijas se cambian con una migración. Quitar una capacidad no borra
                datos: deja de habilitar su pantalla y su operación en la base.
              </Text>
            </>
          ) : (
            <Text style={estilos.vacio}>Todavía no hay roles.</Text>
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
                Nuevo rol
              </Text>
              <Pressable
                accessibilityLabel="Cerrar"
                accessibilityRole="button"
                onPress={() => setAltaEnRuta(null)}
                style={estilos.cerrar}
              >
                <Text style={estilos.cerrarTexto}>×</Text>
              </Pressable>
            </View>
            <Text style={estilos.modalAyuda}>
              Una lista de capacidades, sin escribir permisos a mano.
            </Text>

            <Text style={estilos.etiqueta}>Nombre del rol</Text>
            <TextInput
              accessibilityLabel="Nombre del rol"
              autoFocus
              onChangeText={setNombreNuevo}
              placeholder="Supervisión"
              placeholderTextColor={colors.textMuted}
              style={estilos.campo}
              value={nombreNuevo}
            />

            <Text style={[estilos.etiqueta, estilos.etiquetaSeparada]}>
              Arranca con los permisos de
            </Text>
            <View style={estilos.opciones}>
              {roles.map((rol) => (
                <Pressable
                  accessibilityLabel={`Copiar permisos de ${rol.nombre}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: copiarDe === rol.id }}
                  key={rol.id}
                  onPress={() => setCopiarDe(rol.id)}
                  style={[estilos.opcion, copiarDe === rol.id && estilos.opcionActiva]}
                >
                  <Text
                    style={[estilos.opcionTexto, copiarDe === rol.id && estilos.opcionTextoActivo]}
                  >
                    {rol.nombre}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                accessibilityLabel="Empezar sin permisos"
                accessibilityRole="button"
                accessibilityState={{ selected: copiarDe === 'ninguno' }}
                onPress={() => setCopiarDe('ninguno')}
                style={[estilos.opcion, copiarDe === 'ninguno' && estilos.opcionActiva]}
              >
                <Text
                  style={[estilos.opcionTexto, copiarDe === 'ninguno' && estilos.opcionTextoActivo]}
                >
                  Ninguno
                </Text>
              </Pressable>
            </View>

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
                disabled={crear.isPending}
                onPress={confirmarAlta}
                style={({ pressed }) => [
                  estilos.boton,
                  (pressed || crear.isPending) && estilos.botonPresionado,
                ]}
              >
                <Text style={estilos.botonTexto}>{crear.isPending ? 'Creando…' : 'Crear rol'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => setRenombrarEnRuta(null)}
        transparent
        visible={renombrarAbierto}
      >
        <View style={estilos.capa}>
          <Pressable
            accessibilityLabel="Cerrar el diálogo"
            accessibilityRole="button"
            onPress={() => setRenombrarEnRuta(null)}
            style={estilos.fondoModal}
          />
          <View accessibilityViewIsModal style={estilos.modal}>
            <View style={estilos.modalCabecera}>
              <Text accessibilityRole="header" style={estilos.modalTitulo}>
                Renombrar rol
              </Text>
              <Pressable
                accessibilityLabel="Cerrar"
                accessibilityRole="button"
                onPress={() => setRenombrarEnRuta(null)}
                style={estilos.cerrar}
              >
                <Text style={estilos.cerrarTexto}>×</Text>
              </Pressable>
            </View>
            <Text style={estilos.modalAyuda}>
              El identificador no cambia: las cuentas y los permisos siguen donde están.
            </Text>

            <Text style={estilos.etiqueta}>Nombre visible</Text>
            <TextInput
              accessibilityLabel="Nombre visible del rol"
              autoFocus
              onChangeText={setNombreRenombrado}
              placeholder="Recepción"
              placeholderTextColor={colors.textMuted}
              style={estilos.campo}
              value={nombreRenombrado}
            />

            {errorRenombrar ? <Text style={estilos.textoError}>{errorRenombrar}</Text> : null}

            <View style={estilos.modalPie}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setRenombrarEnRuta(null)}
                style={estilos.botonSecundario}
              >
                <Text style={estilos.botonSecundarioTexto}>Cancelar</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={renombrar.isPending}
                onPress={confirmarRenombrar}
                style={({ pressed }) => [
                  estilos.boton,
                  (pressed || renombrar.isPending) && estilos.botonPresionado,
                ]}
              >
                <Text style={estilos.botonTexto}>
                  {renombrar.isPending ? 'Guardando…' : 'Guardar nombre'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <ModalDialogo
        acciones={[
          {
            alPresionar: confirmarEliminacion,
            cargando: eliminar.isPending,
            titulo: 'ELIMINAR ROL',
          },
          { alPresionar: cerrarEliminacion, titulo: 'VOLVER', variante: 'secundario' },
        ]}
        alCerrar={cerrarEliminacion}
        mensaje={
          rolAEliminar
            ? `${rolAEliminar.nombre} · ${rolAEliminar.personas} ${rolAEliminar.personas === 1 ? 'persona asignada' : 'personas asignadas'}. Se borra el rol con toda su matriz de permisos y no se puede deshacer.`
            : null
        }
        titulo="¿Eliminar este rol?"
        tono="error"
        visible={rolAEliminar !== null}
      />

      <Text style={estilos.notaCapacidades}>
        La matriz tiene {CAPACIDADES.length} capacidades declaradas en el dominio.
      </Text>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  pagina: {
    gap: spacing.md,
    padding: spacing.lg,
  },
  centro: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  cabecera: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  cabeceraTexto: {
    flex: 1,
    gap: spacing.xs,
  },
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
  boton: {
    alignItems: 'center',
    backgroundColor: colors.action,
    borderRadius: radii.md,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  botonPresionado: {
    opacity: 0.85,
  },
  botonTexto: {
    color: colors.onPrimary,
    fontFamily: typography.button.fontFamily,
    fontSize: typography.button.fontSize,
  },
  botonSecundario: {
    alignItems: 'center',
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  botonSecundarioTexto: {
    color: colors.textSecondary,
    fontFamily: typography.button.fontFamily,
    fontSize: typography.button.fontSize,
  },
  botonDeshabilitado: {
    opacity: 0.45,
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
  enlaceReintentar: {
    paddingHorizontal: spacing.sm,
  },
  textoEnlace: {
    color: colors.supportBlue,
    fontFamily: typography.button.fontFamily,
    fontSize: typography.button.fontSize,
  },
  grilla: {
    gap: spacing.md,
  },
  grillaDosColumnas: {
    alignItems: 'flex-start',
    flexDirection: 'row',
  },
  columnaRoles: {
    backgroundColor: colors.surfaceBar,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    flex: 1,
    gap: spacing.xs,
    minWidth: 260,
    padding: spacing.md,
  },
  columnaMatriz: {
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
  etiquetaSeparada: {
    marginTop: spacing.md,
  },
  filaRol: {
    alignItems: 'center',
    borderRadius: radii.sm,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: spacing.sm,
  },
  filaRolActiva: {
    backgroundColor: colors.selectionVeilStrong,
  },
  rolTexto: {
    flex: 1,
    gap: spacing.xxs,
  },
  rolNombre: {
    color: colors.text,
    fontFamily: typography.subtitle.fontFamily,
    fontSize: typography.body.fontSize,
  },
  rolPersonas: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
  },
  rolMarca: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: 10,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  detalleCabecera: {
    alignItems: 'flex-start',
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
    paddingBottom: spacing.sm,
  },
  detalleTexto: {
    flex: 1,
    gap: spacing.xxs,
  },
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
  detalleAcciones: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  grupo: {
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  filaCapacidad: {
    alignItems: 'center',
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
    minHeight: 52,
    paddingVertical: spacing.sm,
  },
  capacidadTexto: {
    flex: 1,
    gap: spacing.xxs,
    paddingRight: spacing.sm,
  },
  capacidadNombre: {
    color: colors.text,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
  },
  capacidadDetalle: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
  },
  capacidadControl: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  fijo: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: 10,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  si: {
    color: colors.text,
    fontFamily: typography.label.fontFamily,
    fontSize: 11,
  },
  no: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: 11,
  },
  previa: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  previaChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  moduloChip: {
    borderColor: colors.divider,
    borderRadius: radii.pill,
    borderWidth: 1,
    color: colors.textSecondary,
    fontFamily: typography.label.fontFamily,
    fontSize: 11,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: spacing.xs,
  },
  moduloOculto: {
    borderStyle: 'dashed',
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  notaPie: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
    lineHeight: 18,
    marginTop: spacing.md,
  },
  vacio: {
    color: colors.textMuted,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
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
    maxWidth: 460,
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
  cerrar: {
    alignItems: 'center',
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  cerrarTexto: {
    color: colors.textSecondary,
    fontSize: 22,
    lineHeight: 24,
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
  opciones: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  opcion: {
    borderColor: colors.divider,
    borderRadius: radii.pill,
    borderWidth: 1,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  opcionActiva: {
    backgroundColor: colors.selection,
    borderColor: colors.selection,
  },
  opcionTexto: {
    color: colors.textSecondary,
    fontFamily: typography.button.fontFamily,
    fontSize: typography.label.fontSize,
  },
  opcionTextoActivo: {
    color: colors.text,
  },
  modalPie: {
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'flex-end',
    marginTop: spacing.md,
  },
  notaCapacidades: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: 10,
    textAlign: 'right',
  },
});
