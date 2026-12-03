import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Etiqueta } from '@/components/atoms/Etiqueta';
import { TRAZOS, type IconoAccion } from '@/components/atoms/BotonIcono';
import { colors, radii, spacing, typography } from '@/theme';

import type { PersonaEquipo } from '../data/equipoRepositorio';
import {
  ROL_SOCIO,
  nombreDeRol,
  resumenFichaCoach,
  rolesVisibles,
  type RolAsignable,
} from '../domain/equipo';

/** Ancho a partir del cual la tabla muestra todas sus columnas. */
const ANCHO_TABLA_COMPLETA = 720;

/** Columna de la tabla de equipo. */
export type ColumnaEquipo = {
  /** Título que encabeza la columna. */
  titulo: string;
  /** Reparto del ancho disponible. */
  peso: number;
  /** Indica si la columna pasa debajo del nombre en pantallas angostas. */
  ocultaEnAngosto?: boolean;
};

/** Acción de una fila, dentro de su menú de tres puntos. */
export type AccionFila = {
  /** Texto visible de la acción. */
  etiqueta: string;
  /** Icono que acompaña al texto. */
  icono: IconoAccion;
  /** Qué hace la acción al elegirla. */
  alPresionar: () => void;
};

/** Persona, roles y ficha de coach: las columnas que el sistema realmente tiene. */
const COLUMNAS: ColumnaEquipo[] = [
  { titulo: 'Persona', peso: 3 },
  { titulo: 'Roles', peso: 2, ocultaEnAngosto: true },
  { titulo: 'Ficha de coach', peso: 2, ocultaEnAngosto: true },
];

type Props = {
  /** Personas del equipo, ya filtradas por la búsqueda de la pantalla. */
  personas: PersonaEquipo[];
  /** Catálogo de roles, para traducir identificadores a nombres visibles. */
  roles: RolAsignable[];
  /** Acciones que ofrece el menú de una fila. */
  acciones: (persona: PersonaEquipo) => AccionFila[];
};

/**
 * Tabla del equipo con las acciones de cada fila detrás de sus tres puntos.
 *
 * Comparte la geometría de las tablas del panel —encabezado alineado con las celdas, filas de
 * 64 px y la columna de acciones de 56 px— para que Equipo y Membresías se lean igual. En
 * pantallas angostas los roles y la ficha pasan debajo del nombre —y la ficha solo se dibuja
 * cuando la persona tiene una—: el nombre, el correo y las acciones nunca quedan fuera de vista.
 *
 * El menú de acciones se despliega anclado al botón de esa fila, no como diálogo ni como hoja:
 * elegir una acción lo cierra antes de abrir el modal que corresponda, así nunca quedan dos
 * capas peleando por el foco.
 *
 * @param props - Opciones de la tabla.
 * @param props.personas - Personas del equipo ya filtradas.
 * @param props.roles - Catálogo de roles para los nombres de las insignias.
 * @param props.acciones - Acciones del menú de una fila.
 * @returns La tabla con sus filas y sus menús de acciones.
 */
export function EquipoTabla({ personas, roles, acciones }: Props) {
  const { width } = useWindowDimensions();
  const completa = width >= ANCHO_TABLA_COMPLETA;
  const [menu, setMenu] = useState<string | null>(null);

  const visibles = COLUMNAS.filter((columna) => completa || !columna.ocultaEnAngosto);

  const alternarMenu = (userId: string) => {
    setMenu((actual) => (actual === userId ? null : userId));
  };

  const cerrarMenu = () => {
    setMenu(null);
  };

  const elegir = (accion: AccionFila) => {
    cerrarMenu();
    accion.alPresionar();
  };

  const insignias = (persona: PersonaEquipo) => {
    // El socio conserva su marcador aunque también sea del equipo; quien solo es socio no llega
    // a esta tabla porque la pantalla filtra esas filas.
    const mostrados = rolesVisibles(persona.roles);

    if (mostrados.length === 0) {
      return <Text style={estilos.sinDato}>Sin roles</Text>;
    }

    return (
      <View style={estilos.insignias}>
        {mostrados.map((rol) => (
          <Etiqueta
            estilo={estilos.insignia}
            estiloTexto={estilos.insigniaTexto}
            key={rol}
            titulo={nombreDeRol(roles, rol)}
            tono={rol === ROL_SOCIO ? 'sala' : 'neutral'}
            transformarTexto="ninguna"
          />
        ))}
      </View>
    );
  };

  /**
   * Dibuja la ficha de coach de una persona.
   *
   * @param persona - Persona del equipo.
   * @param dibujarVacio - Si dibuja el marcador «—» cuando la persona no tiene ficha. La columna
   *   propia de ficha lo necesita para no dejar la celda muda; debajo del nombre, en cambio, sólo
   *   agrega una raya sin significado y por eso no se dibuja.
   * @returns La ficha, el marcador vacío o nada.
   */
  const ficha = (persona: PersonaEquipo, dibujarVacio: boolean) => {
    const resumen = resumenFichaCoach(persona);

    if (!resumen) {
      return dibujarVacio ? <Text style={estilos.sinDato}>—</Text> : null;
    }

    const estado = resumen.dictaClases ? 'Dicta clases' : 'No dicta clases';
    const detalle = resumen.falta ? `${estado} · falta ${resumen.falta}` : estado;

    return (
      <View style={estilos.ficha}>
        <Text style={estilos.celdaFuerte}>{resumen.especialidad ?? 'Ficha incompleta'}</Text>
        <Text style={estilos.celdaDetalle}>{detalle}</Text>
      </View>
    );
  };

  return (
    <View style={estilos.tabla}>
      <View style={estilos.encabezado}>
        {visibles.map((columna) => (
          <Text
            accessibilityRole="header"
            key={columna.titulo}
            style={[estilos.tituloColumna, { flex: columna.peso }]}
          >
            {columna.titulo}
          </Text>
        ))}
        {/*
          La columna de acciones mide 56 px y «ACCIONES» ocupa 69 px con la tipografía de etiqueta:
          en una línea no cabe, y el texto de la web parte la palabra al medio («ACCION / ES»). La
          ranura no dibuja la palabra —como la de Membresías— y conserva su nombre accesible, así
          sigue siendo el encabezado de la columna en cualquier ancho.
        */}
        <Text
          accessibilityLabel="Acciones"
          accessibilityRole="header"
          numberOfLines={1}
          style={[estilos.tituloColumna, estilos.columnaAcciones]}
        />
      </View>

      {menu === null ? null : (
        <Pressable
          accessibilityLabel="Cerrar las acciones"
          accessibilityRole="button"
          onPress={cerrarMenu}
          style={estilos.capaMenu}
        />
      )}

      {personas.map((persona) => {
        const abierto = menu === persona.userId;
        const [personaColumna, ...resto] = visibles;

        return (
          <View key={persona.userId} style={[estilos.fila, abierto && estilos.filaConMenu]}>
            <View style={[estilos.celda, { flex: personaColumna.peso }]}>
              <Text style={estilos.nombre}>{persona.nombre}</Text>
              <Text style={estilos.correo}>{persona.email}</Text>
              {completa ? null : (
                <>
                  {insignias(persona)}
                  {ficha(persona, false)}
                </>
              )}
            </View>

            {resto.map((columna) => (
              <View key={columna.titulo} style={[estilos.celda, { flex: columna.peso }]}>
                {columna.titulo === 'Roles' ? insignias(persona) : ficha(persona, true)}
              </View>
            ))}

            <View style={estilos.columnaAcciones}>
              <Pressable
                accessibilityHint="Abre las acciones de la fila"
                accessibilityLabel={`Acciones de ${persona.nombre}`}
                accessibilityRole="button"
                accessibilityState={{ expanded: abierto }}
                onPress={() => alternarMenu(persona.userId)}
                style={({ pressed }) => [estilos.puntos, pressed && estilos.puntosPresionados]}
              >
                <View style={estilos.punto} />
                <View style={estilos.punto} />
                <View style={estilos.punto} />
              </Pressable>

              {abierto ? (
                <View style={estilos.menu}>
                  {acciones(persona).map((accion) => (
                    <Pressable
                      accessibilityLabel={`${accion.etiqueta} de ${persona.nombre}`}
                      accessibilityRole="button"
                      key={accion.etiqueta}
                      onPress={() => elegir(accion)}
                      style={({ pressed }) => [
                        estilos.menuAccion,
                        pressed && estilos.menuAccionPresionada,
                      ]}
                    >
                      <Svg height={18} viewBox="0 0 24 24" width={18}>
                        <Path
                          d={TRAZOS[accion.icono]}
                          fill="none"
                          stroke={colors.textSecondary}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.8}
                        />
                      </Svg>
                      <Text style={estilos.menuTexto}>{accion.etiqueta}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  tabla: { gap: spacing.xxs },
  encabezado: {
    alignItems: 'center',
    borderBottomColor: colors.divider,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 36,
    paddingHorizontal: spacing.xs,
  },
  tituloColumna: {
    ...typography.label,
    color: colors.textMuted,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  fila: {
    alignItems: 'center',
    borderBottomColor: colors.divider,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 64,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.smPlus,
  },
  filaConMenu: { zIndex: 2 },
  celda: { gap: spacing.xxs, justifyContent: 'center', minWidth: 0 },
  nombre: { ...typography.body, color: colors.text },
  correo: { ...typography.label, color: colors.textMuted },
  celdaFuerte: { ...typography.body, color: colors.textSecondary },
  celdaDetalle: { ...typography.label, color: colors.textMuted },
  sinDato: { ...typography.label, color: colors.textMuted },
  insignias: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, paddingTop: spacing.xxs },
  insignia: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  insigniaTexto: { fontSize: 10 },
  ficha: { gap: spacing.xxs, paddingTop: spacing.xs },
  columnaAcciones: { alignItems: 'flex-end', flexShrink: 0, width: 56 },
  puntos: {
    alignItems: 'center',
    borderRadius: radii.sm,
    flexDirection: 'column',
    gap: 3,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  puntosPresionados: { backgroundColor: colors.surfaceElevated },
  punto: { backgroundColor: colors.textSecondary, borderRadius: radii.pill, height: 4, width: 4 },
  capaMenu: { bottom: 0, left: 0, position: 'absolute', right: 0, top: 0, zIndex: 1 },
  menu: {
    position: 'absolute',
    right: 0,
    top: 44,
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: spacing.xxs,
    minWidth: 200,
    padding: spacing.xs,
    zIndex: 3,
  },
  menuAccion: {
    alignItems: 'center',
    borderRadius: radii.sm,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
  },
  menuAccionPresionada: { backgroundColor: colors.surfaceElevated },
  menuTexto: { ...typography.body, color: colors.text },
});
