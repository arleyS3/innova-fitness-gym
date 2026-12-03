import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { Esqueleto } from '@/components/atoms/Esqueleto';
import { useAvisos } from '@/components/organisms/AvisoFlotante';
import { colors, radii, spacing, typography } from '@/theme';

import { Campo } from '../components/Campo';
import { MembresiasTabla, type ColumnaTabla, type FilaTabla } from '../components/MembresiasTabla';
import type { Plan } from '../domain/Plan';
import type { MetodoPago, SocioMembresia } from '../domain/SocioMembresia';
import {
  accionMembresiaSocio,
  avisoVencimiento,
  fechaEnPalabras,
  periodoProximo,
} from '../domain/renovacionSocio';
import type { CampoPlan } from '../domain/validacionPlan';
import { codigoDesdeNombre, validarPlan } from '../domain/validacionPlan';
import { useGuardarPlan, usePlanesAdministracion } from '../hooks/usePlanesAdministracion';
import { useCobrarMembresia } from '../hooks/useSociosMembresia';
import { useSociosPaginados } from '../hooks/useSociosPaginados';

/** Filas de planes por página: el catálogo se queda en decenas, así que se pagina en el cliente. */
const FILAS_POR_PAGINA_PLANES = 10;

const METODOS: { valor: MetodoPago; etiqueta: string }[] = [
  { valor: 'efectivo', etiqueta: 'Efectivo' },
  { valor: 'transferencia', etiqueta: 'Transferencia' },
  { valor: 'tarjeta', etiqueta: 'Tarjeta' },
  { valor: 'otro', etiqueta: 'Otro' },
];

/**
 * Columnas de la tabla de socios; en pantallas angostas quedan nombre, estado y acciones.
 *
 * Llevan la geometría de las columnas de Clases: la de identidad se queda con el ancho sobrante y
 * es la única que cede espacio, y cada columna de valor tiene ancho propio y un piso `anchoMinimo`
 * que impide que su título se monte sobre el de al lado.
 */
const COLUMNAS_SOCIOS: ColumnaTabla[] = [
  { titulo: 'Socio', peso: 2.4 },
  { titulo: 'Plan', ancho: 132, anchoMinimo: 104, ocultaEnAngosto: true },
  { titulo: 'Vence', ancho: 128, anchoMinimo: 104, ocultaEnAngosto: true },
  { titulo: 'Estado', ancho: 112, anchoMinimo: 84 },
];

/** Columnas de la tabla de planes, con el precio y los beneficios a la derecha. */
const COLUMNAS_PLANES: ColumnaTabla[] = [
  { titulo: 'Plan', peso: 2.2 },
  { titulo: 'Precio', ancho: 112, anchoMinimo: 50, alineacion: 'derecha' },
  { titulo: 'Período', ancho: 112, anchoMinimo: 72, ocultaEnAngosto: true },
  {
    titulo: 'Beneficios',
    ancho: 128,
    anchoMinimo: 74,
    alineacion: 'derecha',
    ocultaEnAngosto: true,
  },
  { titulo: 'Estado', ancho: 112, anchoMinimo: 44 },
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
 * Normaliza un texto para buscarlo sin distinguir tildes ni mayúsculas.
 *
 * @param texto - Texto escrito en el buscador.
 * @returns El texto comparable.
 */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Filtra el catálogo de planes por nombre o código.
 *
 * @param planes - Catálogo leído del servidor.
 * @param busqueda - Texto escrito en el buscador; vacío devuelve el catálogo completo.
 * @returns Los planes que coinciden, en el orden del catálogo.
 */
function filtrarPlanes(planes: Plan[], busqueda: string): Plan[] {
  const texto = normalizar(busqueda.trim());

  if (texto === '') {
    return planes;
  }

  return planes.filter(
    (plan) => normalizar(plan.nombre).includes(texto) || normalizar(plan.codigo).includes(texto),
  );
}

/** Período de un plan en palabras, para la tabla. */
function periodoEnPalabras(periodoMeses: number): string {
  return periodoMeses === 1 ? 'mensual' : `${periodoMeses} meses`;
}

/**
 * Panel de administración de membresías.
 *
 * Reúne los planes del catálogo y los socios con el estado de su membresía, cada lista con su
 * propio buscador y su tabla. Los socios se paginan en la base de 50 en 50; los planes, que se
 * quedan en decenas, se paginan en el cliente. Editar un plan y cobrar una membresía se hacen en
 * un modal centrado, para que el formulario no le robe ancho a la lista.
 *
 * El cobro se registra con la operación del servidor `registrar_membresia_y_pago`, que extiende la
 * membresía desde el último día cubierto y deja el pago en el historial. Cada socio trae el rótulo
 * que le corresponde —«Activar membresía», «Renovar» o «Reactivar»— y el aviso de vencimiento
 * próximo; el diálogo muestra el período que va a quedar cubierto antes de que nadie confirme el
 * pago.
 *
 * El buscador de socios se aplica con su botón **Buscar** o con Enter: escribir no consulta la base,
 * porque cada búsqueda pide una página de 50 socios. El buscador de planes, que son decenas,
 * sigue filtrando mientras se escribe.
 *
 * @returns La pantalla de membresías del panel administrativo.
 */
export function PantallaMembresiasAdministracion() {
  const margenes = useSafeAreaInsets();

  const planes = usePlanesAdministracion();
  const guardarPlan = useGuardarPlan();
  const [pestana, setPestana] = useState<'planes' | 'socios'>('socios');
  const [busquedaSocios, setBusquedaSocios] = useState('');
  const [borradorSocios, setBorradorSocios] = useState('');
  const [paginaSocios, setPaginaSocios] = useState(0);
  const [busquedaPlanes, setBusquedaPlanes] = useState('');
  const [paginaPlanes, setPaginaPlanes] = useState(0);
  const socios = useSociosPaginados(busquedaSocios, paginaSocios);
  const cobrar = useCobrarMembresia();
  const { avisar } = useAvisos();

  // El rótulo de cada acción y el aviso de vencimiento se miden con el reloj de Lima en cada
  // dibujo: con la pantalla abierta, el día que manda es el de hoy y no el de la apertura.
  const ahora = new Date();

  const [formularioPlan, setFormularioPlan] = useState<FormularioPlan | null>(null);
  const [idPlan, setIdPlan] = useState<string | null>(null);
  const [erroresPlan, setErroresPlan] = useState<Partial<Record<CampoPlan, string>>>({});
  // Rechazo del servidor al guardar el plan: se lee dentro del formulario, no en el aviso.
  const [errorPlan, setErrorPlan] = useState<string | null>(null);
  const [cobro, setCobro] = useState<FormularioCobro | null>(null);
  const [errorCobro, setErrorCobro] = useState<string | null>(null);

  const cerrarPaneles = () => {
    setFormularioPlan(null);
    setCobro(null);
    setErroresPlan({});
    setErrorPlan(null);
    setErrorCobro(null);
  };

  // Escribir no consulta la base: una página pide 50 socios y no se busca a medio nombre. La
  // búsqueda se aplica con el botón Buscar o con Enter, y solo entonces vuelve a la primera página.
  const aplicarBusquedaSocios = () => {
    const texto = borradorSocios.trim();

    if (texto === busquedaSocios) {
      return;
    }

    setBusquedaSocios(texto);
    setPaginaSocios(0);
  };

  const abrirNuevoPlan = () => {
    cerrarPaneles();
    setFormularioPlan(PLAN_VACIO);
    setIdPlan(null);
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
  };

  const abrirCobro = (socio: SocioMembresia) => {
    cerrarPaneles();
    const primerPlanActivo = planes.data?.find((plan) => plan.activo);
    setCobro({
      socio,
      planId: primerPlanActivo?.id ?? '',
      metodo: 'efectivo',
    });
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
    setErrorPlan(null);
    const editando = idPlan !== null;

    guardarPlan.mutate(
      { ...validacion.valor, id: idPlan ?? undefined },
      {
        onSuccess: (plan) => {
          avisar({
            tono: 'exito',
            mensaje: editando ? 'Plan actualizado' : 'Plan creado',
            detalle: plan.nombre,
          });
          cerrarPaneles();
        },
        onError: (error) => {
          // El panel sigue abierto con lo tipeado y el rechazo se lee junto a los campos.
          setErrorPlan(error.message);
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

    setErrorCobro(null);
    cobrar.mutate(
      {
        socioId: cobro.socio.userId,
        planId: plan.id,
        precio: plan.precio,
        metodo: cobro.metodo,
        referencia: null,
      },
      {
        onSuccess: () => {
          avisar({
            tono: 'exito',
            mensaje: 'Cobro registrado',
            detalle: cobro.socio.nombre,
          });
          cerrarPaneles();
        },
        // El panel queda abierto con el plan y el método elegidos; el rechazo se lee adentro.
        onError: (error) => {
          setErrorCobro(error.message);
        },
      },
    );
  };

  const planesActivos = (planes.data ?? []).filter((plan) => plan.activo);
  const planElegido = planes.data?.find((plan) => plan.id === cobro?.planId) ?? null;
  const accionCobro = cobro ? accionMembresiaSocio(cobro.socio, ahora) : null;
  const avisoCobro = cobro ? avisoVencimiento(cobro.socio, ahora) : null;
  const periodoCobro =
    cobro && planElegido ? periodoProximo(cobro.socio, planElegido.periodoMeses, ahora) : null;
  const periodoTexto = periodoCobro
    ? `Del ${fechaEnPalabras(periodoCobro.inicio)} al ${fechaEnPalabras(periodoCobro.fin)}`
    : null;

  // El catálogo se pagina en el cliente: son decenas de planes, no miles. La página pedida se
  // recorta al rango vigente para que crear o filtrar no deje la tabla en una página vacía.
  const planesFiltrados = useMemo(
    () => filtrarPlanes(planes.data ?? [], busquedaPlanes),
    [planes.data, busquedaPlanes],
  );
  const paginasPlanes = Math.ceil(planesFiltrados.length / FILAS_POR_PAGINA_PLANES);
  const totalPaginasPlanes = Math.max(1, paginasPlanes);
  const paginaPlanesValida = Math.min(paginaPlanes, totalPaginasPlanes - 1);
  const planesPagina = planesFiltrados.slice(
    paginaPlanesValida * FILAS_POR_PAGINA_PLANES,
    (paginaPlanesValida + 1) * FILAS_POR_PAGINA_PLANES,
  );

  const filasPlanes: FilaTabla[] = planesPagina.map((plan) => ({
    id: plan.id,
    nombre: plan.nombre,
    detalle: `${formatearPrecio(plan.precio)} · ${periodoEnPalabras(plan.periodoMeses)}`,
    celdas: [
      <Text key="nombre" style={estilos.nombreFila}>
        {plan.nombre}
      </Text>,
      <Text key="precio" numberOfLines={1} style={estilos.precio}>
        {formatearPrecio(plan.precio)}
      </Text>,
      <Text key="periodo" numberOfLines={1} style={estilos.metaFila}>
        {periodoEnPalabras(plan.periodoMeses)}
      </Text>,
      <Text key="beneficios" numberOfLines={1} style={estilos.metaFila}>
        {plan.beneficios.length} beneficios
      </Text>,
      <Text
        key="estado"
        numberOfLines={1}
        style={plan.activo ? estilos.estadoActiva : estilos.estadoInactiva}
      >
        {plan.activo ? 'Activo' : 'Inactivo'}
      </Text>,
    ],
    acciones: [{ etiqueta: 'Editar', icono: 'editar', alPresionar: () => abrirEdicionPlan(plan) }],
  }));

  const filasSocios: FilaTabla[] = socios.socios.map((socio) => {
    const accionSocio = accionMembresiaSocio(socio, ahora);
    const avisoSocio = avisoVencimiento(socio, ahora);
    const detalleBase = socio.plan
      ? `${socio.plan} · hasta ${socio.vigenteHasta ?? '—'}`
      : 'Sin membresía';
    // Cola del nombre accesible de la celda de vencimiento: si el aviso no entra a lo ancho, se
    // sigue escuchando completo aunque la fecha se haya cortado.
    const colaAviso = avisoSocio ? ` · ${avisoSocio.texto}` : '';
    // El aviso va en una sola línea con su propia letra, al lado de la fecha, y no se encoge: la
    // que cede espacio es la fecha, que se corta con puntos suspensivos.
    const propsAviso = { numberOfLines: 1, style: estilos.avisoVencimiento };

    return {
      id: socio.userId,
      nombre: socio.nombre,
      detalle: avisoSocio ? `${detalleBase} · ${avisoSocio.texto}` : detalleBase,
      celdas: [
        <Text key="nombre" style={estilos.nombreFila}>
          {socio.nombre}
        </Text>,
        <Text key="plan" numberOfLines={1} style={estilos.metaFila}>
          {socio.plan ?? 'Sin membresía'}
        </Text>,
        /* La fecha cede espacio y el aviso se queda en su misma línea, sin encogerse: el aviso se
           lee entero y la fecha se corta con puntos suspensivos. El nombre accesible de la celda
           guarda las dos partes completas, así el aviso no se pierde si no entra a lo ancho. */
        <View
          accessibilityLabel={`Vence ${socio.vigenteHasta ?? '—'}${colaAviso}`}
          key="vence"
          style={estilos.celdaVence}
        >
          <Text numberOfLines={1} style={[estilos.metaFila, estilos.fechaVence]}>
            {socio.vigenteHasta ?? '—'}
          </Text>
          {avisoSocio ? <Text {...propsAviso}>{avisoSocio.texto}</Text> : null}
        </View>,
        <Text
          key="estado"
          numberOfLines={1}
          style={[
            estilos.estadoSocio,
            socio.estado === 'vigente' && estilos.estadoActiva,
            socio.estado === 'vencida' && estilos.estadoVencida,
          ]}
        >
          {socio.estado}
        </Text>,
      ],
      acciones: [
        {
          etiqueta: accionSocio.etiqueta,
          icono: accionSocio.tipo === 'activar' ? 'cobrar' : 'renovar',
          alPresionar: () => abrirCobro(socio),
        },
      ],
    };
  });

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

      {pestana === 'planes' ? (
        <>
          <View style={estilos.contenedorBusqueda}>
            <View style={estilos.campoBusqueda}>
              <Campo
                etiqueta="Buscar plan"
                onChangeText={(texto) => {
                  setBusquedaPlanes(texto);
                  setPaginaPlanes(0);
                }}
                placeholder="Nombre o código"
                value={busquedaPlanes}
              />
            </View>
            <Boton
              etiquetaAccesible="Crear un plan"
              alPresionar={abrirNuevoPlan}
              estilo={estilos.accionBusqueda}
              titulo="Nuevo plan"
            />
          </View>

          <View style={estilos.contenedorTabla}>
            <View style={estilos.filaSecundaria}>
              <Text style={estilos.subtitulo}>Planes</Text>
              <Text style={estilos.contador}>
                {planes.data ? `${planesFiltrados.length} de ${planes.data.length} planes` : ''}
              </Text>
            </View>

            {planes.isPending ? (
              // El alto es el `minHeight` de la fila de la tabla: la lista no crece al llegar.
              <Esqueleto altoFila={56} etiqueta="Cargando planes" filas={4} />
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

            {!planes.isPending && planes.error === null && planesFiltrados.length === 0 ? (
              <Text style={estilos.vacio}>
                {busquedaPlanes.trim() === ''
                  ? 'Todavía no hay planes. Creá el primero.'
                  : 'Ningún plan coincide con la búsqueda.'}
              </Text>
            ) : null}

            <MembresiasTabla
              alAnterior={() => setPaginaPlanes(Math.max(0, paginaPlanesValida - 1))}
              alSiguiente={() => setPaginaPlanes(paginaPlanesValida + 1)}
              columnas={COLUMNAS_PLANES}
              filas={filasPlanes}
              hayPaginaAnterior={paginaPlanesValida > 0}
              hayPaginaSiguiente={paginaPlanesValida < totalPaginasPlanes - 1}
              pagina={paginaPlanesValida}
            />
          </View>
        </>
      ) : null}

      {pestana === 'socios' ? (
        <>
          <View style={estilos.contenedorBusqueda}>
            <View style={estilos.campoBusqueda}>
              <View style={estilos.grupoBusqueda}>
                <Text style={estilos.etiquetaCampo}>Buscar socio</Text>
                {/* El buscador no usa `Campo` porque necesita `onSubmitEditing` para que Enter
                    busque, y el átomo compartido no reenvía esa prop. */}
                <TextInput
                  accessibilityLabel="Buscar socio"
                  autoCapitalize="none"
                  onChangeText={setBorradorSocios}
                  onSubmitEditing={aplicarBusquedaSocios}
                  placeholder="Nombre o correo"
                  placeholderTextColor={colors.textMuted}
                  returnKeyType="search"
                  style={estilos.entradaBusqueda}
                  value={borradorSocios}
                />
              </View>
            </View>
            <Boton
              alPresionar={aplicarBusquedaSocios}
              etiquetaAccesible="Buscar socios"
              estilo={estilos.accionBusqueda}
              titulo="Buscar"
              variante="secundario"
            />
          </View>

          <View style={estilos.contenedorTabla}>
            <View style={estilos.filaSecundaria}>
              <Text style={estilos.subtitulo}>Socios</Text>
              <Text style={estilos.contador}>
                {socios.cargando ? '' : `${socios.socios.length} en esta página`}
              </Text>
            </View>

            {socios.cargando ? (
              // Misma fila de 56 px que los planes de la otra pestaña.
              <Esqueleto altoFila={56} etiqueta="Cargando socios" filas={4} />
            ) : null}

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
              <Text style={estilos.vacio}>
                {busquedaSocios.trim() === ''
                  ? 'Todavía no hay socios registrados.'
                  : 'Ningún socio coincide con la búsqueda.'}
              </Text>
            ) : null}

            <MembresiasTabla
              alAnterior={() => setPaginaSocios(Math.max(0, paginaSocios - 1))}
              alSiguiente={() => setPaginaSocios(paginaSocios + 1)}
              columnas={COLUMNAS_SOCIOS}
              filas={filasSocios}
              hayPaginaAnterior={socios.hayPaginaAnterior}
              hayPaginaSiguiente={socios.hayPaginaSiguiente}
              pagina={socios.pagina}
            />
          </View>
        </>
      ) : null}

      {formularioPlan ? (
        <Modal animationType="fade" onRequestClose={cerrarPaneles} transparent visible>
          <View style={estilos.capaModal}>
            <Pressable
              accessibilityLabel="Cerrar el diálogo"
              accessibilityRole="button"
              onPress={cerrarPaneles}
              style={estilos.fondoModal}
            />
            <View accessibilityViewIsModal style={estilos.modal}>
              <ScrollView contentContainerStyle={estilos.modalCuerpo}>
                <View style={estilos.modalCabecera}>
                  <Text accessibilityRole="header" style={estilos.modalTitulo}>
                    {idPlan ? 'Editar plan' : 'Nuevo plan'}
                  </Text>
                  <Pressable
                    accessibilityLabel="Cerrar"
                    accessibilityRole="button"
                    onPress={cerrarPaneles}
                  >
                    <Text style={estilos.cerrarTexto}>×</Text>
                  </Pressable>
                </View>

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

                {errorPlan ? <Text style={estilos.errorGeneral}>{errorPlan}</Text> : null}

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
              </ScrollView>
            </View>
          </View>
        </Modal>
      ) : null}

      {cobro ? (
        <Modal animationType="fade" onRequestClose={cerrarPaneles} transparent visible>
          <View style={estilos.capaModal}>
            <Pressable
              accessibilityLabel="Cerrar el diálogo"
              accessibilityRole="button"
              onPress={cerrarPaneles}
              style={estilos.fondoModal}
            />
            <View accessibilityViewIsModal style={estilos.modal}>
              <ScrollView contentContainerStyle={estilos.modalCuerpo}>
                <View style={estilos.modalCabecera}>
                  <View style={estilos.modalCabeceraTexto}>
                    <Text accessibilityRole="header" style={estilos.modalTitulo}>
                      {accionCobro?.etiqueta ?? 'Membresía'}
                    </Text>
                    <Text style={estilos.metaFila}>{cobro.socio.nombre}</Text>
                    {avisoCobro ? (
                      <Text style={estilos.avisoVencimiento}>{avisoCobro.texto}</Text>
                    ) : null}
                  </View>
                  <Pressable
                    accessibilityLabel="Cerrar"
                    accessibilityRole="button"
                    onPress={cerrarPaneles}
                  >
                    <Text style={estilos.cerrarTexto}>×</Text>
                  </Pressable>
                </View>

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
                              <Text
                                style={[estilos.textoOpcion, activo && estilos.textoOpcionActiva]}
                              >
                                {plan.nombre}
                              </Text>
                              <Text style={estilos.metaFila}>{formatearPrecio(plan.precio)}</Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>

                    <View style={estilos.grupo}>
                      <Text style={estilos.etiquetaCampo}>Período que se cobra</Text>
                      {periodoCobro ? (
                        <View style={estilos.vistaPrevia}>
                          <Text style={estilos.vistaPreviaTitulo}>{periodoTexto}</Text>
                          <Text style={estilos.metaFila}>
                            {periodoCobro.dias} días cubiertos, contando el primero y el último.
                          </Text>
                          {periodoCobro.motivo === 'renovacion' ? (
                            <Text style={estilos.metaFila}>
                              Empieza el día siguiente al último día cubierto: no se pierde nada de
                              la membresía actual.
                            </Text>
                          ) : null}
                        </View>
                      ) : (
                        <Text style={estilos.metaFila}>
                          Elegí un plan para ver el período que se cobra.
                        </Text>
                      )}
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
                              <Text
                                style={[estilos.textoOpcion, activo && estilos.textoOpcionActiva]}
                              >
                                {metodo.etiqueta}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>

                    <Text style={estilos.total}>
                      Total a cobrar: {planElegido ? formatearPrecio(planElegido.precio) : '—'}
                    </Text>

                    <Text style={estilos.notaCobro}>
                      No se cobra nada hasta que confirmes el pago.
                    </Text>

                    {errorCobro ? <Text style={estilos.errorGeneral}>{errorCobro}</Text> : null}

                    <View style={estilos.acciones}>
                      <Boton
                        alPresionar={enviarCobro}
                        cargando={cobrar.isPending}
                        etiquetaAccesible="Registrar pago"
                        estilo={estilos.accionPrincipal}
                        titulo="Registrar pago"
                      />
                      <Boton alPresionar={cerrarPaneles} titulo="Cancelar" variante="secundario" />
                    </View>
                  </>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>
      ) : null}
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
  // El buscador y sus acciones viven en su propia tarjeta, arriba de la tabla y separados de
  // ella: son dos bloques con borde, no uno solo con el buscador adentro de la lista.
  contenedorBusqueda: {
    alignItems: 'flex-end',
    backgroundColor: colors.surfaceBar,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    padding: spacing.md,
  },
  campoBusqueda: {
    flex: 1,
    minWidth: 220,
  },
  grupoBusqueda: {
    gap: spacing.xs,
  },
  // Mismos tokens que el átomo `Campo`, que este buscador no usa por `onSubmitEditing`.
  entradaBusqueda: {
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
  accionBusqueda: {
    paddingHorizontal: spacing.lg,
  },
  contenedorTabla: {
    backgroundColor: colors.surfaceBar,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.md,
  },
  filaSecundaria: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  pestanas: {
    flexDirection: 'row',
    gap: spacing.sm,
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
  subtitulo: {
    ...typography.subtitle,
    color: colors.text,
  },
  contador: {
    ...typography.label,
    color: colors.textMuted,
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
    textAlign: 'right',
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
  celdaVence: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xxs,
    minWidth: 0,
    // Si el aviso no entra, se recorta contra la columna en vez de pintarse sobre la de al lado:
    // la fila conserva su ritmo y el nombre accesible de la celda conserva el texto completo.
    overflow: 'hidden',
  },
  // La fecha es la que cede espacio cuando la columna se angosta: se corta con puntos suspensivos
  // en su única línea en vez de empujar al aviso, que va justo al lado.
  fechaVence: {
    flexShrink: 1,
    minWidth: 0,
  },
  avisoVencimiento: {
    ...typography.label,
    color: colors.gold,
    flexShrink: 0,
    fontWeight: '600',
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
  // Vista previa del período: se lee como un recuadro, separada del monto que recién se cobra al
  // confirmar.
  vistaPrevia: {
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: spacing.xxs,
    padding: spacing.smPlus,
  },
  vistaPreviaTitulo: {
    ...typography.body,
    color: colors.text,
    fontWeight: '600',
  },
  notaCobro: {
    ...typography.label,
    color: colors.textMuted,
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
  capaModal: {
    alignItems: 'center',
    backgroundColor: colors.backdrop,
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  fondoModal: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  modal: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    maxHeight: '100%',
    maxWidth: 460,
    width: '100%',
  },
  modalCuerpo: {
    gap: spacing.md,
    padding: spacing.lg,
  },
  modalCabecera: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  modalCabeceraTexto: {
    flexShrink: 1,
    gap: spacing.xxs,
  },
  modalTitulo: {
    ...typography.subtitle,
    color: colors.text,
  },
  cerrarTexto: {
    color: colors.textMuted,
    fontSize: 22,
    lineHeight: 24,
  },
});
