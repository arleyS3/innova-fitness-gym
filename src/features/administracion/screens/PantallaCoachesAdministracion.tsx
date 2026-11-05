import { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { colors, radii, spacing, typography } from '@/theme';

import { Campo } from '../components/Campo';
import type { CampoCoach } from '../domain/validacionCoach';
import { validarCoach } from '../domain/validacionCoach';
import { useCoachesAdministracion, useCrearCoach } from '../hooks/useCoachesAdministracion';

/** Ancho a partir del cual el panel muestra la lista y el formulario en dos columnas. */
const ANCHO_DOS_COLUMNAS = 900;

type Formulario = {
  nombre: string;
  email: string;
  password: string;
  especialidad: string;
  telefono: string;
};

const FORMULARIO_VACIO: Formulario = {
  nombre: '',
  email: '',
  password: '',
  especialidad: '',
  telefono: '',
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
  const [formulario, setFormulario] = useState<Formulario | null>(null);
  const [errores, setErrores] = useState<Partial<Record<CampoCoach, string>>>({});
  const [aviso, setAviso] = useState<string | null>(null);

  const abrirAlta = () => {
    setFormulario(FORMULARIO_VACIO);
    setErrores({});
    setAviso(null);
  };

  const cerrar = () => {
    setFormulario(null);
    setErrores({});
  };

  const actualizar = <C extends keyof Formulario>(campo: C, valor: Formulario[C]) => {
    setFormulario((actual) => (actual === null ? actual : { ...actual, [campo]: valor }));
  };

  const enviar = () => {
    if (formulario === null) {
      return;
    }

    const validacion = validarCoach(formulario);

    if (!validacion.valido) {
      setErrores(validacion.errores);
      return;
    }

    setErrores({});
    crear.mutate(validacion.valor, {
      onSuccess: () => {
        setAviso(`${validacion.valor.nombre} ya tiene cuenta de coach`);
        cerrar();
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

      {aviso ? (
        <Text accessibilityLiveRegion="polite" style={estilos.aviso}>
          {aviso}
        </Text>
      ) : null}

      {crear.error ? (
        <Text accessibilityLiveRegion="polite" style={estilos.errorGeneral}>
          No se pudo crear el coach: {crear.error.message}
        </Text>
      ) : null}

      <View style={[estilos.cuerpo, dosColumnas && estilos.cuerpoAncho]}>
        <View style={estilos.columnaLista}>
          <View style={estilos.filaSecundaria}>
            <Text style={estilos.subtitulo}>Equipo</Text>
            <Text style={estilos.contador}>
              {coaches.data ? `${coaches.data.length} coaches` : ''}
            </Text>
          </View>

          {coaches.isPending ? (
            <ActivityIndicator accessibilityLabel="Cargando coaches" color={colors.text} />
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
            <View key={coach.userId} style={estilos.fila}>
              <View style={estilos.filaPrincipal}>
                <Text style={estilos.nombreFila}>{coach.nombre}</Text>
                <Text style={estilos.metaFila}>
                  {coach.especialidad ?? 'Sin especialidad'}
                  {coach.email ? ` · ${coach.email}` : ''}
                </Text>
              </View>
              <Text style={coach.activo ? estilos.estadoActiva : estilos.estadoInactiva}>
                {coach.activo ? 'Activo' : 'Inactivo'}
              </Text>
            </View>
          ))}
        </View>

        {formulario ? (
          <View style={estilos.columnaFormulario}>
            <Text style={estilos.subtitulo}>Nuevo coach</Text>

            <Campo
              error={errores.nombre}
              etiqueta="Nombre"
              onChangeText={(texto) => actualizar('nombre', texto)}
              placeholder="Diego Salazar"
              value={formulario.nombre}
            />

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

            <Text style={estilos.nota}>
              La cuenta se crea confirmada. Pedile al coach que cambie la contraseña al entrar.
            </Text>

            <View style={estilos.acciones}>
              <Boton
                alPresionar={enviar}
                cargando={crear.isPending}
                etiquetaAccesible="Crear la cuenta del coach"
                estilo={estilos.accionPrincipal}
                titulo="Crear coach"
              />
              <Boton alPresionar={cerrar} titulo="Cancelar" variante="secundario" />
            </View>
          </View>
        ) : null}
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
  aviso: {
    ...typography.body,
    color: colors.successBright,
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
    gap: 2,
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
});
