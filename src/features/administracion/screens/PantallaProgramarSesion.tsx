import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { BotonIcono } from '@/components/atoms/BotonIcono';
import { FiltroTemporal } from '@/components/atoms/FiltroTemporal';
import { CampoFecha } from '@/components/molecules/CampoFecha';
import { useAvisos } from '@/components/organisms/AvisoFlotante';
import { colors, radii, spacing, typography } from '@/theme';

import { Campo } from '../components/Campo';
import type { CampoSesion } from '../domain/agenda';
import { sesionesPrevistas, validarSesion } from '../domain/agenda';
import { useCrearSesiones } from '../hooks/useAgendaAdministracion';
import { useClasesAdministracion } from '../hooks/useClasesAdministracion';
import { useInstructores } from '../hooks/useInstructores';

/** Ruta de la agenda, a la que se vuelve al programar, al descartar y con la flecha de atrás. */
const RUTA_AGENDA = '/administracion/agenda';

/** Ancho máximo del formulario en pantallas anchas: una columna de lectura cómoda. */
const ANCHO_FORMULARIO = 640;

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

/** Formato de la vista previa: día de la semana, fecha y hora. */
const FORMATO_PREVIA = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  month: 'short',
  weekday: 'short',
});

/**
 * Pantalla de alta de sesiones del panel: una sola sesión o una serie semanal.
 *
 * Se abre desde «Programar» en la agenda y vive en su propia ruta, así el alta no compite con la
 * tabla de la semana. La serie se calcula en el cliente con `sesionesPrevistas` y se inserta como
 * lote; el servidor vuelve a validar cupo, fechas y permisos. Sin días elegidos se crea una sola
 * sesión.
 *
 * La ruta lleva la semana que el usuario estaba mirando, como el lunes en ISO corto. Al guardar, al
 * descartar y al volver se regresa a la agenda: abierta desde ella, a la pantalla que sigue montada
 * —semana y posición de la lista intactas—; en cualquier otro caso, a la semana que trajo la ruta o
 * a la semana actual.
 *
 * @returns La pantalla de alta de sesiones del panel administrativo.
 */
export function PantallaProgramarSesion() {
  const margenes = useSafeAreaInsets();
  const navegacion = useRouter();
  const { semana: parametroSemana } = useLocalSearchParams<{ semana?: string | string[] }>();
  const claveSemana = typeof parametroSemana === 'string' ? parametroSemana : null;

  const clases = useClasesAdministracion();
  const coaches = useInstructores();
  const crear = useCrearSesiones();
  const { avisar } = useAvisos();

  const [formulario, setFormulario] = useState<Formulario>(FORMULARIO_VACIO);
  const [errores, setErrores] = useState<Partial<Record<CampoSesion, string>>>({});
  // Rechazo del servidor al programar: se lee dentro del formulario, no en el aviso flotante.
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);

  const clasesActivas = (clases.data ?? []).filter((clase) => clase.activa);
  const previstas = sesionesPrevistas(
    `${formulario.fecha}T${formulario.hora || '00:00'}:00`,
    formulario.dias,
    formulario.hasta,
  );
  // Con días elegidos la serie necesita su corte para saberse: sin él, guardar no se puede y no
  // hay cuenta que anunciar. «0 sesiones» diría que no se crea nada cuando falta un dato.
  const serieSinCorte = formulario.dias.length > 0 && formulario.hasta.trim().length === 0;

  /**
   * Vuelve a la agenda de la semana de origen.
   *
   * La semana en la ruta es la marca de que el alta se abrió desde la agenda —es el único lugar que
   * la envía—: con ella y con historial se vuelve a la pantalla que sigue montada detrás, tal como
   * estaba, con la semana elegida y el punto de la lista. Sin esa marca el historial puede ser
   * cualquier otra pantalla del panel, así que se reemplaza la ruta por la agenda: entrar directo
   * por URL, recargar la página o llegar desde otra pantalla termina siempre en la agenda, en la
   * semana que trajo el alta o, si no hay ninguna, en la semana actual —el mismo valor que la
   * agenda usa al entrar de cero—. El alta se deja atrás en todos los casos: la flecha de atrás no
   * vuelve al formulario que ya se envió o se descartó.
   */
  const volverALaAgenda = () => {
    if (claveSemana !== null && navegacion.canGoBack()) {
      navegacion.back();
      return;
    }

    if (claveSemana === null) {
      navegacion.replace(RUTA_AGENDA);
      return;
    }

    navegacion.replace({ pathname: RUTA_AGENDA, params: { semana: claveSemana } });
  };

  const actualizar = <C extends keyof Formulario>(campo: C, valor: Formulario[C]) => {
    setFormulario((actual) => ({ ...actual, [campo]: valor }));
  };

  const alternarDia = (dia: number) => {
    setFormulario((actual) => {
      const dias = actual.dias.includes(dia)
        ? actual.dias.filter((elegido) => elegido !== dia)
        : [...actual.dias, dia];

      return { ...actual, dias };
    });
  };

  const enviar = () => {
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
        volverALaAgenda();
      },
      // La sesión programada no se creó: el formulario sigue abierto con sus valores.
      onError: (error) => {
        setErrorFormulario(error.message);
      },
    });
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
            Programar sesión
          </Text>
          <Text style={estilos.entradilla}>
            Elegí la clase, quién la dicta y el horario. Si la repetís, el corte y la vista previa
            muestran qué sesiones se van a crear antes de guardar.
          </Text>
        </View>
        <Boton alPresionar={volverALaAgenda} titulo="Volver a la agenda" variante="secundario" />
      </View>

      <View style={estilos.formulario}>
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
            El filtro temporal del sistema elige una sola opción, así que cada día es un átomo con
            su propio estado: la repetición es multi-selección. El nombre del grupo va en el
            contenedor, como en la pantalla de clases.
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

        {serieSinCorte ? null : (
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
        )}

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
            alPresionar={volverALaAgenda}
            etiqueta="Descartar el formulario"
            icono="cerrar"
            pista="Descartar"
          />
        </View>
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
  formulario: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    gap: spacing.md,
    maxWidth: ANCHO_FORMULARIO,
    padding: spacing.lg,
    width: '100%',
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
  vacio: {
    ...typography.body,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  metaFila: {
    ...typography.label,
    color: colors.textMuted,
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
