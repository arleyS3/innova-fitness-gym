import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { Esqueleto } from '@/components/atoms/Esqueleto';
import { useAvisos } from '@/components/organisms/AvisoFlotante';
import { ModalDialogo } from '@/components/organisms/ModalDialogo';
import { colors, radii, spacing, typography } from '@/theme';

import { Campo } from '../components/Campo';
import type { CampoCoach } from '../domain/validacionCoach';
import { validarCoach } from '../domain/validacionCoach';
import type { Coach } from '../domain/Coach';
import { validarFichaCoach } from '../domain/fichaCoach';
import {
  useActualizarCoach,
  useCoachesAdministracion,
  useCrearCoach,
} from '../hooks/useCoachesAdministracion';
import { useConfirmacionPanel } from '../hooks/useConfirmacionPanel';

/** Ancho a partir del cual el panel muestra la lista y el formulario en dos columnas. */
const ANCHO_DOS_COLUMNAS = 900;

type Formulario = {
  nombre: string;
  email: string;
  password: string;
  especialidad: string;
  telefono: string;
  activo: boolean;
};

const FORMULARIO_VACIO: Formulario = {
  nombre: '',
  email: '',
  password: '',
  especialidad: '',
  telefono: '',
  activo: true,
};

/**
 * Panel de administración de coaches.
 *
 * El alta crea la cuenta, el rol `coach` y la ficha en una sola llamada a la función
 * `crear-coach`, que comprueba el permiso con el token de quien administra y usa privilegios
 * elevados solo del lado del servidor.
 *
 * @returns La pantalla de coaches del panel administrativo.
 */
export function PantallaCoachesAdministracion() {
  const margenes = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const dosColumnas = width >= ANCHO_DOS_COLUMNAS;
  const coaches = useCoachesAdministracion();
  const crear = useCrearCoach();
  const actualizarFicha = useActualizarCoach();
  const { avisar } = useAvisos();
  const [editando, setEditando] = useState<string | null>(null);
  const [formulario, setFormulario] = useState<Formulario | null>(null);
  const [errores, setErrores] = useState<Partial<Record<CampoCoach, string>>>({});
  // Rechazo del servidor al guardar el formulario: vive junto a los campos, no en el aviso.
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);

  const abrirAlta = () => {
    setEditando(null);
    setFormulario(FORMULARIO_VACIO);
    setErrores({});
    setErrorFormulario(null);
  };

  // Activar o desactivar es reversible, pero cambia quién dicta clases: se confirma en el diálogo
  // del sistema y recién ahí corre la mutación. El diálogo se cierra al terminar, así el estado
  // pendiente no queda mintiendo sobre una acción que ya corrió, y el resultado se avisa arriba a
  // la derecha.
  const confirmacion = useConfirmacionPanel<Coach>((coach, completar) => {
    actualizarFicha.mutate(
      {
        userId: coach.userId,
        ficha: {
          especialidad: coach.especialidad,
          telefono: coach.telefono,
          activo: !coach.activo,
        },
      },
      {
        onSuccess: () => {
          avisar({
            tono: 'exito',
            mensaje: coach.activo ? 'Coach desactivado' : 'Coach activado',
            detalle: coach.nombre,
          });
          completar();
        },
        onError: (fallo) => {
          avisar({
            tono: 'error',
            mensaje: 'No se pudo cambiar el estado del coach',
            detalle: fallo.message,
          });
          completar();
        },
      },
    );
  });

  const abrirEdicion = (coach: Coach) => {
    setEditando(coach.userId);
    setFormulario({
      nombre: coach.nombre,
      email: coach.email ?? '',
      password: '',
      especialidad: coach.especialidad ?? '',
      telefono: coach.telefono ?? '',
      activo: coach.activo,
    });
    setErrores({});
    setErrorFormulario(null);
  };

  const cerrar = () => {
    setEditando(null);
    setFormulario(null);
    setErrores({});
    setErrorFormulario(null);
  };

  const actualizar = <C extends keyof Formulario>(campo: C, valor: Formulario[C]) => {
    setFormulario((actual) => (actual === null ? actual : { ...actual, [campo]: valor }));
  };

  const enviar = () => {
    if (formulario === null) {
      return;
    }

    setErrores({});
    setErrorFormulario(null);

    if (editando !== null) {
      const ficha = validarFichaCoach(formulario);

      if (!ficha.valido) {
        setErrores(ficha.errores);
        return;
      }

      actualizarFicha.mutate(
        { userId: editando, ficha: ficha.valor },
        {
          onSuccess: () => {
            avisar({ tono: 'exito', mensaje: 'Ficha actualizada', detalle: formulario.nombre });
            cerrar();
          },
          // El rechazo deja el formulario abierto con lo tipeado y se lee junto a los campos.
          onError: (fallo) => {
            setErrorFormulario(fallo.message);
          },
        },
      );

      return;
    }

    const validacion = validarCoach(formulario);

    if (!validacion.valido) {
      setErrores(validacion.errores);
      return;
    }

    crear.mutate(validacion.valor, {
      onSuccess: () => {
        avisar({ tono: 'exito', mensaje: 'Coach creado', detalle: validacion.valor.nombre });
        cerrar();
      },
      onError: (fallo) => {
        setErrorFormulario(fallo.message);
      },
    });
  };

  // El diálogo dibuja la acción elegida; sin ella queda cerrado y sin texto que mostrar.
  const coachEnDialogo = confirmacion.pendiente;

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
            Coaches
          </Text>
          <Text style={estilos.entradilla}>
            El equipo que dicta las clases. Cada alta crea la cuenta con la que el coach marca la
            asistencia de sus sesiones.
          </Text>
        </View>
        <Boton
          etiquetaAccesible="Dar de alta un coach"
          alPresionar={abrirAlta}
          titulo="Nuevo coach"
        />
      </View>

      <View style={[estilos.cuerpo, dosColumnas && estilos.cuerpoAncho]}>
        <View style={estilos.columnaLista}>
          <View style={estilos.filaSecundaria}>
            <Text style={estilos.subtitulo}>Equipo</Text>
            <Text style={estilos.contador}>
              {coaches.data ? `${coaches.data.length} coaches` : ''}
            </Text>
          </View>

          {coaches.isPending ? (
            // Misma altura que `estilos.fila` para que la lista no crezca al llegar los datos.
            <Esqueleto altoFila={64} etiqueta="Cargando coaches" filas={4} />
          ) : null}

          {coaches.error ? (
            <View style={estilos.bloqueError}>
              <Text style={estilos.errorGeneral}>No se pudo leer el equipo</Text>
              <Text style={estilos.detalleError}>{coaches.error.message}</Text>
              <Boton
                alPresionar={() => void coaches.refetch()}
                titulo="Reintentar"
                variante="secundario"
              />
            </View>
          ) : null}

          {coaches.data?.length === 0 ? (
            <Text style={estilos.vacio}>Todavía no hay coaches. Creá el primero.</Text>
          ) : null}

          {coaches.data?.map((coach) => (
            <Pressable
              accessibilityLabel={`Editar la ficha de ${coach.nombre}`}
              accessibilityRole="button"
              key={coach.userId}
              onPress={() => abrirEdicion(coach)}
              style={({ pressed }) => [estilos.fila, pressed && estilos.filaPresionada]}
            >
              <View style={estilos.filaPrincipal}>
                <Text style={estilos.nombreFila}>{coach.nombre}</Text>
                <Text style={estilos.metaFila}>
                  {coach.especialidad ?? 'Sin especialidad'}
                  {coach.email ? ` · ${coach.email}` : ''}
                </Text>
              </View>
              <View style={estilos.filaDerecha}>
                <Text style={coach.activo ? estilos.estadoActiva : estilos.estadoInactiva}>
                  {coach.activo ? 'Activo' : 'Inactivo'}
                </Text>
                <Pressable
                  accessibilityLabel={`${coach.activo ? 'Desactivar' : 'Activar'} a ${coach.nombre}`}
                  accessibilityRole="button"
                  disabled={actualizarFicha.isPending}
                  onPress={() => confirmacion.pedir(coach)}
                  style={({ pressed }) => [estilos.botonEstado, pressed && estilos.filaPresionada]}
                >
                  <Text style={estilos.textoBotonEstado}>
                    {coach.activo ? 'Desactivar' : 'Activar'}
                  </Text>
                </Pressable>
              </View>
            </Pressable>
          ))}
        </View>

        {formulario ? (
          <View style={estilos.columnaFormulario}>
            <Text style={estilos.subtitulo}>{editando ? 'Editar coach' : 'Nuevo coach'}</Text>

            <Campo
              error={errores.nombre}
              etiqueta="Nombre"
              onChangeText={(texto) => actualizar('nombre', texto)}
              placeholder="Diego Salazar"
              value={formulario.nombre}
            />

            {editando === null ? (
              <>
                <Campo
                  autoCapitalize="none"
                  error={errores.email}
                  etiqueta="Correo"
                  keyboardType="default"
                  onChangeText={(texto) => actualizar('email', texto)}
                  placeholder="diego@innovafitness.pe"
                  value={formulario.email}
                />

                <Campo
                  autoCapitalize="none"
                  error={errores.password}
                  etiqueta="Contraseña temporal"
                  onChangeText={(texto) => actualizar('password', texto)}
                  placeholder="Mínimo 8 caracteres"
                  value={formulario.password}
                />
              </>
            ) : null}

            <Campo
              error={errores.especialidad}
              etiqueta="Especialidad"
              onChangeText={(texto) => actualizar('especialidad', texto)}
              placeholder="Fuerza y acondicionamiento"
              value={formulario.especialidad}
            />

            <Campo
              error={errores.telefono}
              etiqueta="Teléfono"
              keyboardType="number-pad"
              onChangeText={(texto) => actualizar('telefono', texto)}
              placeholder="987654321"
              value={formulario.telefono}
            />

            {editando === null ? (
              <Text style={estilos.nota}>
                La cuenta se crea confirmada. Pedile al coach que cambie la contraseña al entrar.
              </Text>
            ) : (
              <Pressable
                accessibilityLabel="El coach sigue dictando clases"
                accessibilityRole="switch"
                accessibilityState={{ checked: formulario.activo }}
                onPress={() => actualizar('activo', !formulario.activo)}
                style={estilos.interruptor}
              >
                <View style={[estilos.casilla, formulario.activo && estilos.casillaMarcada]}>
                  {formulario.activo ? <Text style={estilos.tilde}>✓</Text> : null}
                </View>
                <Text style={estilos.textoInterruptor}>Sigue dictando clases</Text>
              </Pressable>
            )}

            {errorFormulario ? <Text style={estilos.errorGeneral}>{errorFormulario}</Text> : null}

            <View style={estilos.acciones}>
              <Boton
                alPresionar={enviar}
                cargando={crear.isPending || actualizarFicha.isPending}
                etiquetaAccesible={
                  editando ? 'Guardar la ficha del coach' : 'Crear la cuenta del coach'
                }
                estilo={estilos.accionPrincipal}
                titulo={editando ? 'Guardar cambios' : 'Crear coach'}
              />
              <Boton alPresionar={cerrar} titulo="Cancelar" variante="secundario" />
            </View>
          </View>
        ) : null}
      </View>

      <ModalDialogo
        acciones={[
          {
            alPresionar: confirmacion.confirmar,
            cargando: actualizarFicha.isPending,
            titulo: coachEnDialogo?.activo === false ? 'SÍ, ACTIVAR' : 'SÍ, DESACTIVAR',
          },
          { alPresionar: confirmacion.cerrar, titulo: 'VOLVER', variante: 'secundario' },
        ]}
        alCerrar={confirmacion.cerrar}
        mensaje={
          coachEnDialogo
            ? coachEnDialogo.activo
              ? 'Deja de dictar clases y no aparece para asignarle sesiones. La ficha se conserva: podés activarlo de nuevo cuando vuelva.'
              : 'Vuelve a dictar clases y aparece otra vez para asignarle sesiones.'
            : null
        }
        titulo={
          coachEnDialogo
            ? `¿${coachEnDialogo.activo ? 'Desactivar' : 'Activar'} a ${coachEnDialogo.nombre}?`
            : ''
        }
        tono="neutral"
        visible={confirmacion.pendiente !== null}
      />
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
  filaPrincipal: {
    flexShrink: 1,
    gap: spacing.xxs,
  },
  nombreFila: {
    ...typography.body,
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  metaFila: {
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
  nota: {
    ...typography.label,
    color: colors.textMuted,
    lineHeight: 18,
  },
  acciones: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  accionPrincipal: {
    flex: 1,
  },
  filaPresionada: {
    backgroundColor: colors.surface,
  },
  filaDerecha: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  botonEstado: {
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: spacing.xs,
  },
  textoBotonEstado: {
    ...typography.label,
    color: colors.textSecondary,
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
});
