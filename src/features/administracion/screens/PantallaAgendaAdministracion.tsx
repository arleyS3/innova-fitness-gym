import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { Esqueleto } from '@/components/atoms/Esqueleto';
import { SelectorFecha } from '@/components/molecules/SelectorFecha';
import { useAvisos } from '@/components/organisms/AvisoFlotante';
import { ModalDialogo } from '@/components/organisms/ModalDialogo';
import { colors, radii, spacing, typography } from '@/theme';

import { AgendaModalFormulario } from '../components/AgendaModalFormulario';
import { AgendaSemanaTabla } from '../components/AgendaSemanaTabla';
import { Campo } from '../components/Campo';
import { validarCuposExtra } from '../domain/abrirCupos';
import type { SesionAgenda } from '../domain/agenda';
import type { SemanaAgenda } from '../domain/agendaSemanal';
import { agruparPorDia, desplazarSemana, semanaDeLima, sumaCupos } from '../domain/agendaSemanal';
import { puede } from '../domain/capacidades';
import { useCapacidadesPropias } from '../hooks/useCapacidadesPropias';
import { useInstructores } from '../hooks/useInstructores';
import {
  useAbrirCupos,
  useActualizarSesion,
  useCancelarSesion,
  useSesionesAgendaSemanal,
} from '../hooks/useAgendaAdministracion';

/** Ruta del alta de sesiones, que vive en su propia pantalla del panel. */
const RUTA_ALTA = '/administracion/agenda-nueva';

/** Día ISO corto del parámetro con el que el alta devuelve la semana que se estaba mirando. */
const FORMATO_SEMANA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Semana a la que volver cuando el alta devuelve el control a la agenda.
 *
 * El alta viaja en la ruta con la clave del lunes que la agenda estaba mostrando. La clave se
 * valida como un día ISO corto y se lee al mediodía de Lima —la zona del gimnasio, que no tiene
 * horario de verano—, así un día a mitad de semana cae en su propia semana. Sin parámetro, o con
 * uno que no es un día, la pantalla arranca en la semana actual: es la misma que muestra la agenda
 * al entrar directo por URL, y por eso la vuelta es determinista.
 *
 * @param valor - Parámetro `semana` de la ruta, tal como llega.
 * @param ahora - Reloj de referencia.
 * @returns La semana del parámetro, o la actual.
 */
function semanaDelParametro(valor: string | string[] | undefined, ahora: Date): SemanaAgenda {
  const clave = typeof valor === 'string' && FORMATO_SEMANA.test(valor) ? valor : null;
  const fecha = clave === null ? null : new Date(`${clave}T12:00:00-05:00`);

  return fecha === null || Number.isNaN(fecha.getTime())
    ? semanaDeLima(ahora)
    : semanaDeLima(fecha);
}

/** Formato de los días de la cabecera de la tabla y de los diálogos. */
const FORMATO_DIA = new Intl.DateTimeFormat('es-PE', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const FORMATO_HORA = new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit' });

/** Detalle de una sesión para los formularios: clase, día y hora. */
function detalleDe(sesion: SesionAgenda): string {
  return `${sesion.claseNombre} · ${FORMATO_DIA.format(new Date(sesion.inicio))} · ${FORMATO_HORA.format(new Date(sesion.inicio))}`;
}

/**
 * Panel de la agenda: una semana de sesiones en tabla.
 *
 * La semana visible arranca en la actual —o en la que pidió el alta al volver, si la ruta la trae—
 * y se mueve con las flechas; «Hoy» vuelve a ella. Las sesiones se leen con un rango semiabierto
 * de lunes a lunes de Lima, no filtrando la lista corta de próximas que usa la mesa de trabajo. La
 * tabla agrupa por día, muestra el estado y el cupo total, y esconde editar, abrir cupos y cancelar
 * detrás del menú de cada fila.
 *
 * El alta de una sesión o de una serie semanal vive en su propia pantalla
 * (`/administracion/agenda-nueva`): «Programar» navega a ella con la semana visible, y el alta
 * vuelve a esta misma semana al guardar o al descartar.
 *
 * «Abrir cupos» suma lugares a una sesión ya programada y solo aparece para las cuentas con la
 * capacidad `abrir_cupos`: la base la vuelve a exigir en `abrir_cupos_sesion()`.
 *
 * @returns La pantalla de agenda del panel administrativo.
 */
export function PantallaAgendaAdministracion() {
  const margenes = useSafeAreaInsets();
  const navegacion = useRouter();
  const parametros = useLocalSearchParams<{ semana?: string | string[] }>();
  const [ahora] = useState(() => new Date());
  const [semana, setSemana] = useState(() => semanaDelParametro(parametros.semana, ahora));

  const sesiones = useSesionesAgendaSemanal(semana);
  const coaches = useInstructores();
  const cancelarSesion = useCancelarSesion();
  const actualizarSesion = useActualizarSesion();
  const abrirCupos = useAbrirCupos();
  const { capacidades } = useCapacidadesPropias();
  const { avisar } = useAvisos();
  const puedeAbrirCupos = puede(capacidades, 'abrir_cupos');

  const [sesionACancelar, setSesionACancelar] = useState<SesionAgenda | null>(null);
  const [editando, setEditando] = useState<SesionAgenda | null>(null);
  const [cuposDe, setCuposDe] = useState<SesionAgenda | null>(null);
  const [cuposExtra, setCuposExtra] = useState('5');
  const [errorCupos, setErrorCupos] = useState<string | null>(null);
  // Rechazo del servidor al abrir cupos: se lee dentro del formulario, no en el aviso flotante.
  const [errorCuposServidor, setErrorCuposServidor] = useState<string | null>(null);
  const [edicion, setEdicion] = useState<{
    cupo: string;
    sala: string;
    instructorId: string;
  } | null>(null);
  const [errorEdicion, setErrorEdicion] = useState<string | null>(null);

  const nombreCoach = (userId: string) =>
    coaches.data?.find((coach) => coach.userId === userId)?.nombre ?? 'Sin instructor';

  const grupos = agruparPorDia(sesiones.data ?? [], semana);
  // Suma en vivo del formulario de cupos: actual + extra = final.
  const totalCupos = cuposDe ? sumaCupos(cuposDe.cupo, cuposExtra) : null;
  const extraCupos = cuposDe && totalCupos !== null ? totalCupos - cuposDe.cupo : 0;

  const irAAnterior = () => {
    setSemana((actual) => desplazarSemana(actual, -1, ahora));
  };

  const irASiguiente = () => {
    setSemana((actual) => desplazarSemana(actual, 1, ahora));
  };

  const volverAHoy = () => {
    setSemana(semanaDeLima(ahora));
  };

  /**
   * Abre el alta en su propia pantalla, con la semana visible para poder volver a esta lista.
   */
  const abrir = () => {
    navegacion.push({
      pathname: RUTA_ALTA,
      params: { semana: semana.dias[0].clave },
    });
  };

  const cerrarEdicion = () => {
    setEditando(null);
    setEdicion(null);
    setErrorEdicion(null);
  };

  const cerrarCupos = () => {
    setCuposDe(null);
    setErrorCupos(null);
    setErrorCuposServidor(null);
    abrirCupos.reset();
  };

  const abrirFormularioCupos = (sesion: SesionAgenda) => {
    cerrarEdicion();
    setCuposDe(sesion);
    setCuposExtra('5');
    setErrorCupos(null);
    setErrorCuposServidor(null);
    abrirCupos.reset();
  };

  const enviarCupos = () => {
    if (cuposDe === null) {
      return;
    }

    const validacion = validarCuposExtra(cuposExtra);

    if (!validacion.valido) {
      setErrorCupos(validacion.error);
      return;
    }

    setErrorCupos(null);
    setErrorCuposServidor(null);
    abrirCupos.mutate(
      { sesionId: cuposDe.id, cuposExtra: validacion.cuposExtra },
      {
        onSuccess: () => {
          avisar({
            tono: 'exito',
            mensaje: 'Cupos abiertos',
            detalle: cuposDe.claseNombre,
          });
          setCuposDe(null);
        },
        // El formulario queda abierto con el monto tipeado y el rechazo se lee adentro.
        onError: (error) => {
          setErrorCuposServidor(error.message);
        },
      },
    );
  };

  const abrirEdicionSesion = (sesion: SesionAgenda) => {
    cerrarCupos();
    setEditando(sesion);
    setEdicion({
      cupo: String(sesion.cupo),
      sala: sesion.sala ?? '',
      instructorId: sesion.instructorId,
    });
    setErrorEdicion(null);
  };

  const guardarEdicion = () => {
    if (editando === null || edicion === null) {
      return;
    }

    const cupo = Number(edicion.cupo);

    if (!Number.isInteger(cupo) || cupo < 1 || cupo > 60) {
      setErrorEdicion('El cupo debe ser un número entre 1 y 60');
      return;
    }

    if (edicion.instructorId.length === 0) {
      setErrorEdicion('Elegí quién dicta la sesión');
      return;
    }

    setErrorEdicion(null);

    actualizarSesion.mutate(
      {
        sesionId: editando.id,
        cupo,
        sala: edicion.sala.trim().length > 0 ? edicion.sala.trim() : null,
        instructorId: edicion.instructorId,
      },
      {
        onSuccess: () => {
          avisar({
            tono: 'exito',
            mensaje: 'Sesión actualizada',
            detalle: editando.claseNombre,
          });
          cerrarEdicion();
        },
        // El formulario de la edición queda abierto con lo tipeado y el rechazo se lee adentro.
        onError: (error) => {
          setErrorEdicion(error.message);
        },
      },
    );
  };

  const cerrarCancelacion = () => {
    setSesionACancelar(null);
  };

  const confirmarCancelacion = () => {
    if (sesionACancelar === null || cancelarSesion.isPending) {
      return;
    }

    const sesionId = sesionACancelar.id;
    const claseNombre = sesionACancelar.claseNombre;

    cancelarSesion.mutate(sesionId, {
      onSuccess: () => {
        avisar({ tono: 'exito', mensaje: 'Sesión cancelada', detalle: claseNombre });
        setSesionACancelar(null);
      },
      onError: (error) => {
        avisar({
          tono: 'error',
          mensaje: 'No se pudo cancelar la sesión',
          detalle: error.message,
        });
        setSesionACancelar(null);
      },
    });
  };

  return (
    <>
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
              Agenda
            </Text>
            <Text style={estilos.entradilla}>
              Las sesiones de la semana, agrupadas por día. «Programar» abre el alta de una sesión o
              de una serie semanal en su propia pantalla.
            </Text>
          </View>
          <Boton alPresionar={abrir} etiquetaAccesible="Programar una sesión" titulo="Programar" />
        </View>

        <View style={estilos.barraSemana}>
          <View style={estilos.selectorSemana}>
            <SelectorFecha
              alMostrarAnterior={irAAnterior}
              alMostrarSiguiente={irASiguiente}
              fechaVisible={semana.etiqueta}
            />
          </View>
          <Boton
            alPresionar={volverAHoy}
            deshabilitado={semana.esSemanaActual}
            etiquetaAccesible="Ver la semana actual"
            titulo="Hoy"
            variante="secundario"
          />
        </View>

        <View style={estilos.lista}>
          <View style={estilos.filaSecundaria}>
            <Text style={estilos.subtitulo}>Sesiones de la semana</Text>
            <Text style={estilos.contador}>
              {sesiones.data ? `${sesiones.data.length} sesiones` : ''}
            </Text>
          </View>

          {sesiones.isPending ? (
            <Esqueleto altoFila={56} etiqueta="Cargando la agenda" filas={4} />
          ) : null}

          {sesiones.error ? (
            <View style={estilos.bloqueError}>
              <Text style={estilos.errorGeneral}>No se pudo leer la agenda</Text>
              <Text style={estilos.detalleError}>{sesiones.error.message}</Text>
              <Boton
                alPresionar={() => void sesiones.refetch()}
                titulo="Reintentar"
                variante="secundario"
              />
            </View>
          ) : null}

          {sesiones.data && grupos.length === 0 ? (
            <Text style={estilos.vacio}>No hay sesiones programadas en esta semana.</Text>
          ) : null}

          {sesiones.data && grupos.length > 0 ? (
            <AgendaSemanaTabla
              ahora={ahora}
              alAbrirCupos={abrirFormularioCupos}
              alCancelar={setSesionACancelar}
              alEditar={abrirEdicionSesion}
              grupos={grupos}
              nombreCoach={nombreCoach}
              puedeAbrirCupos={puedeAbrirCupos}
            />
          ) : null}
        </View>
      </ScrollView>

      {editando && edicion ? (
        <AgendaModalFormulario
          alCerrar={cerrarEdicion}
          detalle={detalleDe(editando)}
          titulo="Editar sesión"
          visible
        >
          <Campo
            etiqueta="Cupo"
            keyboardType="number-pad"
            onChangeText={(texto) =>
              setEdicion((actual) => (actual === null ? actual : { ...actual, cupo: texto }))
            }
            placeholder="18"
            value={edicion.cupo}
          />

          <Campo
            etiqueta="Sala"
            onChangeText={(texto) =>
              setEdicion((actual) => (actual === null ? actual : { ...actual, sala: texto }))
            }
            placeholder="Sala A"
            value={edicion.sala}
          />

          <View style={estilos.grupo}>
            <Text style={estilos.etiquetaCampo}>Instructor</Text>
            <View style={estilos.opcionesColumna}>
              {(coaches.data ?? []).map((coach) => {
                const elegido = edicion.instructorId === coach.userId;

                return (
                  <Pressable
                    accessibilityLabel={`Instructor ${coach.nombre}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: elegido }}
                    key={coach.userId}
                    onPress={() =>
                      setEdicion((actual) =>
                        actual === null ? actual : { ...actual, instructorId: coach.userId },
                      )
                    }
                    style={[estilos.opcion, elegido && estilos.opcionActiva]}
                  >
                    <Text style={[estilos.textoOpcion, elegido && estilos.textoOpcionActiva]}>
                      {coach.nombre}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {errorEdicion ? <Text style={estilos.errorCampo}>{errorEdicion}</Text> : null}

          <View style={estilos.acciones}>
            <Boton
              alPresionar={guardarEdicion}
              cargando={actualizarSesion.isPending}
              etiquetaAccesible="Guardar los cambios de la sesión"
              estilo={estilos.accionPrincipal}
              titulo="Guardar cambios"
            />
            <Boton alPresionar={cerrarEdicion} titulo="Descartar" variante="secundario" />
          </View>
        </AgendaModalFormulario>
      ) : null}

      {cuposDe ? (
        <AgendaModalFormulario
          alCerrar={cerrarCupos}
          detalle={`${detalleDe(cuposDe)} · ${cuposDe.cupo} cupos`}
          titulo="Abrir cupos"
          visible
        >
          <Campo
            error={errorCupos ?? undefined}
            etiqueta="Cupos extra"
            keyboardType="number-pad"
            onChangeText={setCuposExtra}
            placeholder="5"
            value={cuposExtra}
          />

          <Text style={estilos.resumenCupos}>
            {`${cuposDe.cupo} cupos actuales + ${extraCupos} extra = ${totalCupos ?? cuposDe.cupo} cupos`}
          </Text>

          <Text style={estilos.metaFila}>
            Se suman a la sesión sin tocar las reservas ni liberar lugares ya ocupados.
          </Text>

          {errorCuposServidor ? <Text style={estilos.errorCampo}>{errorCuposServidor}</Text> : null}

          <View style={estilos.acciones}>
            <Boton
              alPresionar={enviarCupos}
              cargando={abrirCupos.isPending}
              etiquetaAccesible="Abrir los cupos extra de la sesión"
              estilo={estilos.accionPrincipal}
              titulo="Abrir cupos"
            />
            <Boton alPresionar={cerrarCupos} titulo="Descartar" variante="secundario" />
          </View>
        </AgendaModalFormulario>
      ) : null}

      <ModalDialogo
        acciones={[
          {
            alPresionar: confirmarCancelacion,
            cargando: cancelarSesion.isPending,
            titulo: 'SÍ, CANCELAR SESIÓN',
          },
          { alPresionar: cerrarCancelacion, titulo: 'VOLVER', variante: 'secundario' },
        ]}
        alCerrar={cerrarCancelacion}
        mensaje={
          sesionACancelar
            ? `${sesionACancelar.claseNombre} · ${FORMATO_DIA.format(new Date(sesionACancelar.inicio))} · ${FORMATO_HORA.format(new Date(sesionACancelar.inicio))}. Se borra de la agenda y quienes ya reservaron pierden su lugar, sin aviso previo.`
            : null
        }
        titulo="¿Cancelar la sesión?"
        tono="error"
        visible={sesionACancelar !== null}
      />
    </>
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
  barraSemana: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  selectorSemana: {
    flexGrow: 1,
    flexShrink: 1,
    maxWidth: 420,
    minWidth: 260,
  },
  errorGeneral: {
    ...typography.body,
    color: colors.danger,
  },
  detalleError: {
    ...typography.label,
    color: colors.textMuted,
  },
  lista: {
    gap: spacing.sm,
    minWidth: 0,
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
  metaFila: {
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
  errorCampo: {
    ...typography.label,
    color: colors.danger,
  },
  resumenCupos: {
    ...typography.label,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  opcionesColumna: {
    gap: spacing.sm,
  },
  opcion: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: spacing.smPlus,
  },
  opcionActiva: {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.supportBlue,
  },
  textoOpcion: {
    ...typography.body,
    color: colors.textMuted,
  },
  textoOpcionActiva: {
    color: colors.text,
  },
  acciones: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  accionPrincipal: {
    flex: 1,
  },
});
