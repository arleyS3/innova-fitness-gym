import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { BotonIcono } from '@/components/atoms/BotonIcono';
import { Esqueleto } from '@/components/atoms/Esqueleto';
import { FiltroTemporal } from '@/components/atoms/FiltroTemporal';
import { CampoFecha } from '@/components/molecules/CampoFecha';
import { useAvisos } from '@/components/organisms/AvisoFlotante';
import { ModalDialogo } from '@/components/organisms/ModalDialogo';
import { colors, radii, spacing, typography } from '@/theme';

import { Campo } from '../components/Campo';
import { validarCuposExtra } from '../domain/abrirCupos';
import type { CampoSesion, SesionAgenda } from '../domain/agenda';
import { sesionesPrevistas, validarSesion } from '../domain/agenda';
import { puede } from '../domain/capacidades';
import { useCapacidadesPropias } from '../hooks/useCapacidadesPropias';
import { useClasesAdministracion } from '../hooks/useClasesAdministracion';
import { useInstructores } from '../hooks/useInstructores';
import {
  useAbrirCupos,
  useActualizarSesion,
  useCancelarSesion,
  useCrearSesiones,
  useSesionesAgenda,
} from '../hooks/useAgendaAdministracion';

/** Ancho a partir del cual la agenda muestra la lista y el formulario en dos columnas. */
const ANCHO_DOS_COLUMNAS = 900;

/**
 * Días de la semana en el orden en que se muestran.
 *
 * `etiqueta` es la inicial que dibuja la píldora; `nombre` es el día completo que anuncia el lector
 * de pantalla, en minúscula para que se lea «Repetir el lunes». El valor es el de `Date.getDay()`.
 */
const DIAS = [
  { valor: 1, etiqueta: 'L', nombre: 'lunes' },
  { valor: 2, etiqueta: 'M', nombre: 'martes' },
  { valor: 3, etiqueta: 'X', nombre: 'miércoles' },
  { valor: 4, etiqueta: 'J', nombre: 'jueves' },
  { valor: 5, etiqueta: 'V', nombre: 'viernes' },
  { valor: 6, etiqueta: 'S', nombre: 'sábado' },
  { valor: 0, etiqueta: 'D', nombre: 'domingo' },
];

type Formulario = {
  claseId: string;
  instructorId: string;
  sala: string;
  cupo: string;
  fecha: string;
  hora: string;
  duracionMinutos: string;
  dias: number[];
  hasta: string;
};

const FORMULARIO_VACIO: Formulario = {
  claseId: '',
  instructorId: '',
  sala: '',
  cupo: '18',
  fecha: '',
  hora: '18:30',
  duracionMinutos: '60',
  dias: [],
  hasta: '',
};

const FORMATO_DIA = new Intl.DateTimeFormat('es-PE', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/** Formato de la vista previa: día de la semana, fecha y hora. */
const FORMATO_PREVIA = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  month: 'short',
  weekday: 'short',
});

const FORMATO_HORA = new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit' });

/** Agrupa las sesiones por día para leerlas como una agenda. */
function agruparPorDia(sesiones: SesionAgenda[]): [string, SesionAgenda[]][] {
  const grupos = new Map<string, SesionAgenda[]>();

  for (const sesion of sesiones) {
    const dia = sesion.inicio.slice(0, 10);
    const lista = grupos.get(dia) ?? [];
    lista.push(sesion);
    grupos.set(dia, lista);
  }

  return Array.from(grupos.entries());
}

/**
 * Panel de la agenda: lista las próximas sesiones y permite programar una o una serie semanal.
 *
 * La serie se calcula en el cliente y se inserta como lote; el servidor valida cupo, fechas y
 * permisos. Sin días elegidos se crea una sola sesión.
 *
 * «Abrir cupos» suma lugares a una sesión ya programada y solo aparece para las cuentas con la
 * capacidad `abrir_cupos`: la base la vuelve a exigir en `abrir_cupos_sesion()`.
 *
 * @returns La pantalla de agenda del panel administrativo.
 */
export function PantallaAgendaAdministracion() {
  const margenes = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const dosColumnas = width >= ANCHO_DOS_COLUMNAS;

  const sesiones = useSesionesAgenda();
  const clases = useClasesAdministracion();
  const coaches = useInstructores();
  const crear = useCrearSesiones();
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
  const [formulario, setFormulario] = useState<Formulario | null>(null);
  const [errores, setErrores] = useState<Partial<Record<CampoSesion, string>>>({});
  const [errorEdicion, setErrorEdicion] = useState<string | null>(null);
  // Rechazo del servidor al programar: se lee dentro del formulario, no en el aviso flotante.
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);

  const clasesActivas = (clases.data ?? []).filter((clase) => clase.activa);
  const nombreCoach = (userId: string) =>
    coaches.data?.find((coach) => coach.userId === userId)?.nombre ?? 'Sin instructor';

  const abrir = () => {
    cerrar();
    cerrarCupos();
    setFormulario(FORMULARIO_VACIO);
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
    cerrar();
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
    setFormulario(null);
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

  const cerrar = () => {
    setFormulario(null);
    setErrores({});
    setErrorFormulario(null);
  };

  const actualizar = <C extends keyof Formulario>(campo: C, valor: Formulario[C]) => {
    setFormulario((actual) => (actual === null ? actual : { ...actual, [campo]: valor }));
  };

  const alternarDia = (dia: number) => {
    setFormulario((actual) => {
      if (actual === null) {
        return actual;
      }

      const dias = actual.dias.includes(dia)
        ? actual.dias.filter((elegido) => elegido !== dia)
        : [...actual.dias, dia];

      return { ...actual, dias };
    });
  };

  const previstas = formulario
    ? sesionesPrevistas(
        `${formulario.fecha}T${formulario.hora || '00:00'}:00`,
        formulario.dias,
        formulario.hasta,
      )
    : [];

  const enviar = () => {
    if (formulario === null) {
      return;
    }

    const validacion = validarSesion(formulario);

    if (!validacion.valido) {
      setErrores(validacion.errores);
      return;
    }

    setErrores({});
    setErrorFormulario(null);

    const claseElegida = (clases.data ?? []).find((clase) => clase.id === validacion.valor.claseId);

    crear.mutate(validacion.valor, {
      onSuccess: (cantidad) => {
        avisar({
          tono: 'exito',
          mensaje: cantidad === 1 ? 'Sesión creada' : `${cantidad} sesiones creadas`,
          detalle: claseElegida?.nombre,
        });
        cerrar();
      },
      onError: (error) => {
        // La sesión programada no se creó: el formulario sigue abierto con sus valores.
        setErrorFormulario(error.message);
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
              Próximas sesiones del gimnasio. Podés programar una sola o repetirla todas las
              semanas.
            </Text>
          </View>
          <Boton
            etiquetaAccesible="Programar una sesión"
            alPresionar={abrir}
            titulo="Nueva sesión"
          />
        </View>

        <View style={[estilos.cuerpo, dosColumnas && estilos.cuerpoAncho]}>
          <View style={estilos.columnaLista}>
            <View style={estilos.filaSecundaria}>
              <Text style={estilos.subtitulo}>Próximas</Text>
              <Text style={estilos.contador}>
                {sesiones.data ? `${sesiones.data.length} sesiones` : ''}
              </Text>
            </View>

            {sesiones.isPending ? (
              <Esqueleto altoFila={52} etiqueta="Cargando la agenda" filas={4} />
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

            {sesiones.data?.length === 0 ? (
              <Text style={estilos.vacio}>No hay sesiones próximas. Programá la primera.</Text>
            ) : null}

            {agruparPorDia(sesiones.data ?? []).map(([dia, lista]) => (
              <View key={dia} style={estilos.grupoDia}>
                <Text style={estilos.tituloDia}>
                  {FORMATO_DIA.format(new Date(`${dia}T12:00:00`))}
                </Text>

                {lista.map((sesion) => (
                  <View key={sesion.id} style={estilos.fila}>
                    <Text style={estilos.hora}>{FORMATO_HORA.format(new Date(sesion.inicio))}</Text>
                    <View style={estilos.filaPrincipal}>
                      <Text style={estilos.nombreFila}>{sesion.claseNombre}</Text>
                      <Text style={estilos.metaFila}>
                        {[sesion.sala, nombreCoach(sesion.instructorId)]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </View>
                    <View style={estilos.filaDerecha}>
                      <Text style={estilos.cupo}>{sesion.cupo} cupos</Text>

                      <View style={estilos.accionesFila}>
                        <BotonIcono
                          alPresionar={() => abrirEdicionSesion(sesion)}
                          etiqueta={`Editar la sesión de ${sesion.claseNombre}`}
                          icono="editar"
                          pista="Editar"
                        />
                        {puedeAbrirCupos ? (
                          <BotonIcono
                            alPresionar={() => abrirFormularioCupos(sesion)}
                            etiqueta={`Abrir cupos de la sesión de ${sesion.claseNombre}`}
                            icono="cupos"
                            pista="Abrir cupos"
                          />
                        ) : null}
                        <Pressable
                          accessibilityLabel={`Cancelar la sesión de ${sesion.claseNombre}`}
                          accessibilityRole="button"
                          onPress={() => setSesionACancelar(sesion)}
                          style={estilos.botonFila}
                        >
                          <Text style={estilos.textoBotonFila}>Cancelar</Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>

          {editando && edicion ? (
            <View style={estilos.columnaFormulario}>
              <Text style={estilos.subtitulo}>Editar sesión</Text>
              <Text style={estilos.metaFila}>
                {editando.claseNombre} · {FORMATO_DIA.format(new Date(editando.inicio))} ·{' '}
                {FORMATO_HORA.format(new Date(editando.inicio))}
              </Text>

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
            </View>
          ) : null}

          {cuposDe ? (
            <View style={estilos.columnaFormulario}>
              <Text style={estilos.subtitulo}>Abrir cupos</Text>
              <Text style={estilos.metaFila}>
                {cuposDe.claseNombre} · {FORMATO_DIA.format(new Date(cuposDe.inicio))} ·{' '}
                {FORMATO_HORA.format(new Date(cuposDe.inicio))} · {cuposDe.cupo} cupos
              </Text>

              <Campo
                error={errorCupos ?? undefined}
                etiqueta="Cupos extra"
                keyboardType="number-pad"
                onChangeText={setCuposExtra}
                placeholder="5"
                value={cuposExtra}
              />

              <Text style={estilos.metaFila}>
                Se suman a la sesión sin tocar las reservas ni liberar lugares ya ocupados.
              </Text>

              {errorCuposServidor ? (
                <Text style={estilos.errorCampo}>{errorCuposServidor}</Text>
              ) : null}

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
            </View>
          ) : null}

          {formulario ? (
            <View style={estilos.columnaFormulario}>
              <Text style={estilos.subtitulo}>Nueva sesión</Text>

              <View style={estilos.grupo}>
                <Text style={estilos.etiquetaCampo}>Clase</Text>
                {clasesActivas.length === 0 ? (
                  <Text style={estilos.vacio}>No hay clases activas en el catálogo.</Text>
                ) : (
                  <View style={estilos.opcionesColumna}>
                    {clasesActivas.map((clase) => {
                      const activa = formulario.claseId === clase.id;

                      return (
                        <Pressable
                          accessibilityLabel={`Clase ${clase.nombre}`}
                          accessibilityRole="button"
                          accessibilityState={{ selected: activa }}
                          key={clase.id}
                          onPress={() => actualizar('claseId', clase.id)}
                          style={[estilos.opcion, activa && estilos.opcionActiva]}
                        >
                          <Text style={[estilos.textoOpcion, activa && estilos.textoOpcionActiva]}>
                            {clase.nombre}
                          </Text>
                          <Text style={estilos.metaFila}>{clase.codigo}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
                {errores.claseId ? <Text style={estilos.errorCampo}>{errores.claseId}</Text> : null}
              </View>

              <View style={estilos.grupo}>
                <Text style={estilos.etiquetaCampo}>Instructor</Text>
                {coaches.data?.length === 0 ? (
                  <Text style={estilos.vacio}>Todavía no hay coaches con cuenta.</Text>
                ) : (
                  <View style={estilos.opcionesColumna}>
                    {(coaches.data ?? []).map((coach) => {
                      const activo = formulario.instructorId === coach.userId;

                      return (
                        <Pressable
                          accessibilityLabel={`Instructor ${coach.nombre}`}
                          accessibilityRole="button"
                          accessibilityState={{ selected: activo }}
                          key={coach.userId}
                          onPress={() => actualizar('instructorId', coach.userId)}
                          style={[estilos.opcion, activo && estilos.opcionActiva]}
                        >
                          <Text style={[estilos.textoOpcion, activo && estilos.textoOpcionActiva]}>
                            {coach.nombre}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
                {errores.instructorId ? (
                  <Text style={estilos.errorCampo}>{errores.instructorId}</Text>
                ) : null}
              </View>

              <Campo
                error={errores.sala}
                etiqueta="Sala"
                onChangeText={(texto) => actualizar('sala', texto)}
                placeholder="Sala A"
                value={formulario.sala}
              />

              <View style={estilos.dosCampos}>
                <View style={estilos.campoMitad}>
                  <CampoFecha
                    alCambiar={(fecha) => actualizar('fecha', fecha)}
                    error={errores.fecha}
                    etiqueta="Fecha"
                    valor={formulario.fecha}
                  />
                </View>
                <View style={estilos.campoMitad}>
                  <CampoFecha
                    alCambiar={(hora) => actualizar('hora', hora)}
                    error={errores.hora}
                    etiqueta="Hora (HH:MM)"
                    tipo="hora"
                    valor={formulario.hora}
                  />
                </View>
              </View>

              <View style={estilos.dosCampos}>
                <View style={estilos.campoMitad}>
                  <Campo
                    error={errores.duracionMinutos}
                    etiqueta="Duración (min)"
                    keyboardType="number-pad"
                    onChangeText={(texto) => actualizar('duracionMinutos', texto)}
                    placeholder="60"
                    value={formulario.duracionMinutos}
                  />
                </View>
                <View style={estilos.campoMitad}>
                  <Campo
                    error={errores.cupo}
                    etiqueta="Cupo"
                    keyboardType="number-pad"
                    onChangeText={(texto) => actualizar('cupo', texto)}
                    placeholder="18"
                    value={formulario.cupo}
                  />
                </View>
              </View>

              <View style={estilos.grupo}>
                <Text style={estilos.etiquetaCampo}>Repetir</Text>
                {/*
                  El filtro temporal del sistema elige una sola opción, así que cada día es un
                  átomo con su propio estado: la repetición es multi-selección. El nombre del grupo
                  va en el contenedor, como en la pantalla de clases.
                */}
                <View accessibilityLabel="Repetir en estos días de la semana" style={estilos.dias}>
                  {DIAS.map((dia) => (
                    <FiltroTemporal
                      alPresionar={() => alternarDia(dia.valor)}
                      etiqueta={dia.etiqueta}
                      etiquetaAccesible={`Repetir el ${dia.nombre}`}
                      key={dia.valor}
                      seleccionado={formulario.dias.includes(dia.valor)}
                    />
                  ))}
                </View>
                {formulario.dias.length > 0 ? (
                  <CampoFecha
                    alCambiar={(hasta) => actualizar('hasta', hasta)}
                    error={errores.hasta}
                    etiqueta="Hasta"
                    valor={formulario.hasta}
                  />
                ) : (
                  <Text style={estilos.metaFila}>Sin días elegidos se crea una sola sesión.</Text>
                )}
              </View>

              <View style={estilos.previa}>
                <Text style={estilos.etiquetaCampo}>
                  {previstas.length === 1
                    ? 'Se va a crear 1 sesión'
                    : `Se van a crear ${previstas.length} sesiones`}
                </Text>
                {previstas.slice(0, 4).map((inicio) => (
                  <Text key={inicio} style={estilos.previaFila}>
                    {FORMATO_PREVIA.format(new Date(inicio))}
                  </Text>
                ))}
                {previstas.length > 4 ? (
                  <Text style={estilos.previaFila}>
                    y {previstas.length - 4} más hasta el {formulario.hasta}
                  </Text>
                ) : null}
              </View>

              {errorFormulario ? <Text style={estilos.errorCampo}>{errorFormulario}</Text> : null}

              <View style={estilos.acciones}>
                <Boton
                  alPresionar={enviar}
                  cargando={crear.isPending}
                  etiquetaAccesible="Programar la sesión"
                  estilo={estilos.accionPrincipal}
                  titulo="Programar"
                />
                <BotonIcono
                  alPresionar={cerrar}
                  etiqueta="Descartar el formulario"
                  icono="cerrar"
                  pista="Descartar"
                />
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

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
  grupoDia: {
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  tituloDia: {
    ...typography.label,
    color: colors.textMuted,
    letterSpacing: 1.2,
    textTransform: 'capitalize',
  },
  fila: {
    alignItems: 'center',
    borderBottomColor: colors.divider,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 56,
    paddingVertical: spacing.sm,
  },
  hora: {
    ...typography.body,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
    width: 64,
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
  cupo: {
    ...typography.label,
    color: colors.textMuted,
  },
  filaDerecha: {
    alignItems: 'flex-end',
    gap: spacing.xs,
    marginLeft: 'auto',
  },
  accionesFila: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
  },
  botonFila: {
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  textoBotonFila: {
    ...typography.label,
    color: colors.textSecondary,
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
  dosCampos: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  campoMitad: {
    flex: 1,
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
  dias: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  previa: {
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.smPlus,
  },
  previaFila: {
    color: colors.textSecondary,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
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
