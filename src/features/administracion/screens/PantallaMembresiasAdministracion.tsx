import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { Esqueleto } from '@/components/atoms/Esqueleto';
import { colors, radii, spacing, typography } from '@/theme';

import { Campo } from '../components/Campo';
import type { Plan } from '../domain/Plan';
import type { MetodoPago, SocioMembresia } from '../domain/SocioMembresia';
import type { CampoPlan } from '../domain/validacionPlan';
import { codigoDesdeNombre, validarPlan } from '../domain/validacionPlan';
import { useGuardarPlan, usePlanesAdministracion } from '../hooks/usePlanesAdministracion';
import { useCobrarMembresia } from '../hooks/useSociosMembresia';
import { useSociosPaginados } from '../hooks/useSociosPaginados';

/** Ancho a partir del cual el panel muestra las listas y el formulario en dos columnas. */
const ANCHO_DOS_COLUMNAS = 900;

const METODOS: { valor: MetodoPago; etiqueta: string }[] = [
  { valor: 'efectivo', etiqueta: 'Efectivo' },
  { valor: 'transferencia', etiqueta: 'Transferencia' },
  { valor: 'tarjeta', etiqueta: 'Tarjeta' },
  { valor: 'otro', etiqueta: 'Otro' },
];

type FormularioPlan = {
  nombre: string;
  precio: string;
  periodoMeses: string;
  beneficios: string;
  activo: boolean;
};

type FormularioCobro = {
  socio: SocioMembresia;
  planId: string;
  metodo: MetodoPago;
  referencia: string;
};

const PLAN_VACIO: FormularioPlan = {
  nombre: '',
  precio: '',
  periodoMeses: '1',
  beneficios: '',
  activo: true,
};

/** Formatea un precio en soles con dos decimales. */
function formatearPrecio(precio: number): string {
  return `S/ ${precio.toFixed(2)}`;
}

/**
 * Panel de administración de membresías.
 *
 * Reúne los planes del catálogo y los socios con el estado de su membresía. El cobro se
 * registra con la operación del servidor `registrar_membresia_y_pago`, que extiende la
 * membresía desde el último día cubierto y deja el pago en el historial.
 *
 * @returns La pantalla de membresías del panel administrativo.
 */
export function PantallaMembresiasAdministracion() {
  const margenes = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const dosColumnas = width >= ANCHO_DOS_COLUMNAS;

  const planes = usePlanesAdministracion();
  const guardarPlan = useGuardarPlan();
  const [pestana, setPestana] = useState<'planes' | 'socios'>('socios');
  const [busqueda, setBusqueda] = useState('');
  const socios = useSociosPaginados(busqueda);
  const cobrar = useCobrarMembresia();

  const [formularioPlan, setFormularioPlan] = useState<FormularioPlan | null>(null);
  const [idPlan, setIdPlan] = useState<string | null>(null);
  const [erroresPlan, setErroresPlan] = useState<Partial<Record<CampoPlan, string>>>({});
  const [cobro, setCobro] = useState<FormularioCobro | null>(null);
  const [errorCobro, setErrorCobro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const cerrarPaneles = () => {
    setFormularioPlan(null);
    setCobro(null);
    setErroresPlan({});
    setErrorCobro(null);
  };

  const abrirNuevoPlan = () => {
    cerrarPaneles();
    setFormularioPlan(PLAN_VACIO);
    setIdPlan(null);
    setAviso(null);
  };

  const abrirEdicionPlan = (plan: Plan) => {
    cerrarPaneles();
    setFormularioPlan({
      nombre: plan.nombre,
      precio: String(plan.precio),
      periodoMeses: String(plan.periodoMeses),
      beneficios: plan.beneficios.join('\n'),
      activo: plan.activo,
    });
    setIdPlan(plan.id);
    setAviso(null);
  };

  const abrirCobro = (socio: SocioMembresia) => {
    cerrarPaneles();
    const primerPlanActivo = planes.data?.find((plan) => plan.activo);
    setCobro({
      socio,
      planId: primerPlanActivo?.id ?? '',
      metodo: 'efectivo',
      referencia: '',
    });
    setAviso(null);
  };

  const actualizarPlan = <C extends keyof FormularioPlan>(campo: C, valor: FormularioPlan[C]) => {
    setFormularioPlan((actual) => (actual === null ? actual : { ...actual, [campo]: valor }));
  };

  const enviarPlan = () => {
    if (formularioPlan === null) {
      return;
    }

    const validacion = validarPlan(formularioPlan);

    if (!validacion.valido) {
      setErroresPlan(validacion.errores);
      return;
    }

    setErroresPlan({});
    guardarPlan.mutate(
      { ...validacion.valor, id: idPlan ?? undefined },
      {
        onSuccess: (plan) => {
          setAviso(`${plan.nombre} guardado`);
          cerrarPaneles();
        },
      },
    );
  };

  const enviarCobro = () => {
    if (cobro === null) {
      return;
    }

    const plan = planes.data?.find((candidato) => candidato.id === cobro.planId);

    if (!plan) {
      setErrorCobro('Elegí un plan para cobrar');
      return;
    }

    if (cobro.referencia.trim().length === 0) {
      setErrorCobro('Escribí una referencia del cobro');
      return;
    }

    setErrorCobro(null);
    cobrar.mutate(
      {
        socioId: cobro.socio.userId,
        planId: plan.id,
        precio: plan.precio,
        metodo: cobro.metodo,
        referencia: cobro.referencia.trim(),
      },
      {
        onSuccess: () => {
          setAviso(`Cobro registrado a ${cobro.socio.nombre}`);
          cerrarPaneles();
        },
      },
    );
  };

  const planesActivos = (planes.data ?? []).filter((plan) => plan.activo);
  const planElegido = planes.data?.find((plan) => plan.id === cobro?.planId) ?? null;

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
            Membresías
          </Text>
          <Text style={estilos.entradilla}>
            Planes del gimnasio y estado de cada socio. Los cobros se registran en mostrador.
          </Text>
        </View>
        {pestana === 'planes' ? (
          <Boton
            etiquetaAccesible="Crear un plan"
            alPresionar={abrirNuevoPlan}
            titulo="Nuevo plan"
          />
        ) : null}
      </View>

      <View accessibilityRole="tablist" style={estilos.pestanas}>
        {(
          [
            { id: 'socios', etiqueta: 'Socios' },
            { id: 'planes', etiqueta: 'Planes' },
          ] as const
        ).map((opcion) => {
          const activa = pestana === opcion.id;

          return (
            <Pressable
              accessibilityLabel={`Ver ${opcion.etiqueta}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: activa }}
              key={opcion.id}
              onPress={() => setPestana(opcion.id)}
              style={[estilos.pestana, activa && estilos.pestanaActiva]}
            >
              <Text style={[estilos.pestanaTexto, activa && estilos.pestanaTextoActivo]}>
                {opcion.etiqueta}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {aviso ? (
        <Text accessibilityLiveRegion="polite" style={estilos.aviso}>
          {aviso}
        </Text>
      ) : null}

      {guardarPlan.error ? (
        <Text accessibilityLiveRegion="polite" style={estilos.errorGeneral}>
          No se pudo guardar el plan: {guardarPlan.error.message}
        </Text>
      ) : null}

      {cobrar.error ? (
        <Text accessibilityLiveRegion="polite" style={estilos.errorGeneral}>
          No se pudo registrar el cobro: {cobrar.error.message}
        </Text>
      ) : null}

      <View style={[estilos.cuerpo, dosColumnas && estilos.cuerpoAncho]}>
        <View style={estilos.columnaLista}>
          {pestana === 'planes' ? (
            <>
              <View style={estilos.filaSecundaria}>
                <Text style={estilos.subtitulo}>Planes</Text>
                <Text style={estilos.contador}>
                  {planes.data ? `${planes.data.length} planes` : ''}
                </Text>
              </View>

              {planes.isPending ? (
                <Esqueleto altoFila={48} etiqueta="Cargando planes" filas={4} />
              ) : null}

              {planes.error ? (
                <View style={estilos.bloqueError}>
                  <Text style={estilos.errorGeneral}>No se pudieron leer los planes</Text>
                  <Text style={estilos.detalleError}>{planes.error.message}</Text>
                  <Boton
                    alPresionar={() => void planes.refetch()}
                    titulo="Reintentar"
                    variante="secundario"
                  />
                </View>
              ) : null}

              {planes.data?.length === 0 ? (
                <Text style={estilos.vacio}>Todavía no hay planes. Creá el primero.</Text>
              ) : null}

              {planes.data?.map((plan) => (
                <Pressable
                  accessibilityLabel={`Editar plan ${plan.nombre}`}
                  accessibilityRole="button"
                  key={plan.id}
                  onPress={() => abrirEdicionPlan(plan)}
                  style={({ pressed }) => [estilos.fila, pressed && estilos.filaPresionada]}
                >
                  <View style={estilos.filaPrincipal}>
                    <Text style={estilos.nombreFila}>{plan.nombre}</Text>
                    <Text style={estilos.metaFila}>
                      {plan.periodoMeses === 1 ? 'mensual' : `${plan.periodoMeses} meses`}
                      {plan.beneficios.length > 0 ? ` · ${plan.beneficios.length} beneficios` : ''}
                    </Text>
                  </View>
                  <View style={estilos.filaDerecha}>
                    <Text style={estilos.precio}>{formatearPrecio(plan.precio)}</Text>
                    <Text style={plan.activo ? estilos.estadoActiva : estilos.estadoInactiva}>
                      {plan.activo ? 'Activo' : 'Inactivo'}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </>
          ) : null}

          {pestana === 'socios' ? (
            <>
              <View style={estilos.filaSecundaria}>
                <Text style={estilos.subtitulo}>Socios</Text>
                <Text style={estilos.contador}>
                  {socios.cargando
                    ? ''
                    : `${socios.socios.length}${socios.hayMas ? '+' : ''} socios`}
                </Text>
              </View>

              {socios.cargando ? (
                <ActivityIndicator accessibilityLabel="Cargando socios" color={colors.text} />
              ) : null}

              <View style={estilos.buscadorFila}>
                <Campo
                  etiqueta="Buscar socio"
                  onChangeText={setBusqueda}
                  placeholder="Nombre o correo"
                  value={busqueda}
                />
              </View>

              {socios.error ? (
                <View style={estilos.bloqueError}>
                  <Text style={estilos.errorGeneral}>No se pudieron leer los socios</Text>
                  <Text style={estilos.detalleError}>{socios.error.message}</Text>
                  <Boton
                    alPresionar={() => void socios.recargar()}
                    titulo="Reintentar"
                    variante="secundario"
                  />
                </View>
              ) : null}

              {!socios.cargando && socios.socios.length === 0 ? (
                <Text style={estilos.vacio}>Todavía no hay socios registrados.</Text>
              ) : null}

              {socios.socios.map((socio) => (
                <View key={socio.userId} style={estilos.fila}>
                  <View style={estilos.filaPrincipal}>
                    <Text style={estilos.nombreFila}>{socio.nombre}</Text>
                    <Text style={estilos.metaFila}>
                      {socio.plan ? `${socio.plan} · hasta ${socio.vigenteHasta}` : 'Sin membresía'}
                    </Text>
                  </View>
                  <View style={estilos.filaDerecha}>
                    <Text
                      style={[
                        estilos.estadoSocio,
                        socio.estado === 'vigente' && estilos.estadoActiva,
                        socio.estado === 'vencida' && estilos.estadoVencida,
                      ]}
                    >
                      {socio.estado}
                    </Text>
                    <Pressable
                      accessibilityLabel={`Cobrar membresía a ${socio.nombre}`}
                      accessibilityRole="button"
                      onPress={() => abrirCobro(socio)}
                      style={({ pressed }) => [estilos.cobrar, pressed && estilos.filaPresionada]}
                    >
                      <Text style={estilos.textoCobrar}>Cobrar</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </>
          ) : null}
        </View>

        {formularioPlan ? (
          <View style={estilos.columnaFormulario}>
            <Text style={estilos.subtitulo}>{idPlan ? 'Editar plan' : 'Nuevo plan'}</Text>

            <Campo
              error={erroresPlan.nombre}
              etiqueta="Nombre"
              onChangeText={(texto) => actualizarPlan('nombre', texto)}
              placeholder="Pro"
              value={formularioPlan.nombre}
            />

            <Text style={estilos.metaFila}>
              Código: {codigoDesdeNombre(formularioPlan.nombre) || 'se genera con el nombre'}
            </Text>
            {erroresPlan.codigo ? (
              <Text style={estilos.errorGeneral}>{erroresPlan.codigo}</Text>
            ) : null}

            <View style={estilos.dosCampos}>
              <View style={estilos.campoMitad}>
                <Campo
                  error={erroresPlan.precio}
                  etiqueta="Precio (S/)"
                  keyboardType="number-pad"
                  onChangeText={(texto) => actualizarPlan('precio', texto)}
                  placeholder="149"
                  value={formularioPlan.precio}
                />
              </View>
              <View style={estilos.campoMitad}>
                <Campo
                  error={erroresPlan.periodoMeses}
                  etiqueta="Meses"
                  keyboardType="number-pad"
                  onChangeText={(texto) => actualizarPlan('periodoMeses', texto)}
                  placeholder="1"
                  value={formularioPlan.periodoMeses}
                />
              </View>
            </View>

            <Campo
              error={erroresPlan.beneficios}
              etiqueta="Beneficios, uno por línea"
              multiline
              onChangeText={(texto) => actualizarPlan('beneficios', texto)}
              placeholder={'Clases ilimitadas\nAcceso total'}
              value={formularioPlan.beneficios}
            />

            <Pressable
              accessibilityLabel="El plan está activo"
              accessibilityRole="switch"
              accessibilityState={{ checked: formularioPlan.activo }}
              onPress={() => actualizarPlan('activo', !formularioPlan.activo)}
              style={estilos.interruptor}
            >
              <View style={[estilos.casilla, formularioPlan.activo && estilos.casillaMarcada]}>
                {formularioPlan.activo ? <Text style={estilos.tilde}>✓</Text> : null}
              </View>
              <Text style={estilos.textoInterruptor}>Disponible para los socios</Text>
            </Pressable>

            <View style={estilos.acciones}>
              <Boton
                alPresionar={enviarPlan}
                cargando={guardarPlan.isPending}
                etiquetaAccesible="Guardar plan"
                estilo={estilos.accionPrincipal}
                titulo="Guardar"
              />
              <Boton alPresionar={cerrarPaneles} titulo="Cancelar" variante="secundario" />
            </View>
          </View>
        ) : null}

        {cobro ? (
          <View style={estilos.columnaFormulario}>
            <Text style={estilos.subtitulo}>Cobrar membresía</Text>
            <Text style={estilos.metaFila}>{cobro.socio.nombre}</Text>

            {planesActivos.length === 0 ? (
              <Text style={estilos.vacio}>
                No hay planes activos. Activá uno antes de cobrar una membresía.
              </Text>
            ) : (
              <>
                <View style={estilos.grupo}>
                  <Text style={estilos.etiquetaCampo}>Plan</Text>
                  <View style={estilos.opcionesColumna}>
                    {planesActivos.map((plan) => {
                      const activo = cobro.planId === plan.id;

                      return (
                        <Pressable
                          accessibilityLabel={`Plan ${plan.nombre}`}
                          accessibilityRole="button"
                          accessibilityState={{ selected: activo }}
                          key={plan.id}
                          onPress={() =>
                            setCobro((actual) =>
                              actual === null ? actual : { ...actual, planId: plan.id },
                            )
                          }
                          style={[estilos.opcionPlan, activo && estilos.opcionActiva]}
                        >
                          <Text style={[estilos.textoOpcion, activo && estilos.textoOpcionActiva]}>
                            {plan.nombre}
                          </Text>
                          <Text style={estilos.metaFila}>{formatearPrecio(plan.precio)}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={estilos.grupo}>
                  <Text style={estilos.etiquetaCampo}>Método de pago</Text>
                  <View style={estilos.opciones}>
                    {METODOS.map((metodo) => {
                      const activo = cobro.metodo === metodo.valor;

                      return (
                        <Pressable
                          accessibilityLabel={`Método ${metodo.etiqueta}`}
                          accessibilityRole="button"
                          accessibilityState={{ selected: activo }}
                          key={metodo.valor}
                          onPress={() =>
                            setCobro((actual) =>
                              actual === null ? actual : { ...actual, metodo: metodo.valor },
                            )
                          }
                          style={[estilos.opcion, activo && estilos.opcionActiva]}
                        >
                          <Text style={[estilos.textoOpcion, activo && estilos.textoOpcionActiva]}>
                            {metodo.etiqueta}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <Campo
                  etiqueta="Referencia"
                  onChangeText={(texto) =>
                    setCobro((actual) =>
                      actual === null ? actual : { ...actual, referencia: texto },
                    )
                  }
                  placeholder="caja-01"
                  value={cobro.referencia}
                />

                <Text style={estilos.total}>
                  Total a cobrar: {planElegido ? formatearPrecio(planElegido.precio) : '—'}
                </Text>

                {errorCobro ? <Text style={estilos.errorGeneral}>{errorCobro}</Text> : null}

                <View style={estilos.acciones}>
                  <Boton
                    alPresionar={enviarCobro}
                    cargando={cobrar.isPending}
                    etiquetaAccesible="Registrar cobro"
                    estilo={estilos.accionPrincipal}
                    titulo="Registrar cobro"
                  />
                  <Boton alPresionar={cerrarPaneles} titulo="Cancelar" variante="secundario" />
                </View>
              </>
            )}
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
  buscadorFila: {
    marginBottom: spacing.sm,
  },
  pestanas: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  pestana: {
    borderColor: colors.divider,
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: spacing.lg,
  },
  pestanaActiva: {
    backgroundColor: colors.selectionVeilStrong,
    borderColor: colors.selectionLine,
  },
  pestanaTexto: {
    color: colors.textSecondary,
    fontFamily: typography.button.fontFamily,
    fontSize: 13,
  },
  pestanaTextoActivo: {
    color: colors.text,
  },
  separador: {
    marginTop: spacing.lg,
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
  filaPresionada: {
    backgroundColor: colors.surface,
  },
  filaPrincipal: {
    flexShrink: 1,
    gap: spacing.xxs,
  },
  filaDerecha: {
    alignItems: 'flex-end',
    gap: spacing.xs,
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
  precio: {
    ...typography.body,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  estadoActiva: {
    ...typography.label,
    color: colors.successBright,
  },
  estadoInactiva: {
    ...typography.label,
    color: colors.textMuted,
  },
  estadoVencida: {
    color: colors.danger,
  },
  estadoSocio: {
    ...typography.label,
    color: colors.textMuted,
    textTransform: 'capitalize',
  },
  cobrar: {
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: spacing.xs,
  },
  textoCobrar: {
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
  dosCampos: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  campoMitad: {
    flex: 1,
  },
  opciones: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  opcionesColumna: {
    gap: spacing.sm,
  },
  opcion: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    flexGrow: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.sm,
  },
  opcionPlan: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 52,
    paddingHorizontal: spacing.smPlus,
  },
  opcionActiva: {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.supportBlue,
  },
  textoOpcion: {
    ...typography.label,
    color: colors.textMuted,
  },
  textoOpcionActiva: {
    color: colors.text,
  },
  total: {
    ...typography.subtitle,
    color: colors.text,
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
  acciones: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  accionPrincipal: {
    flex: 1,
  },
});
