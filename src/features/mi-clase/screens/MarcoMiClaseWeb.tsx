import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';

import { BarraLateralAdministracion } from '@/features/administracion/components/BarraLateralAdministracion';
import { useCapacidadesPropias } from '@/features/administracion/hooks/useCapacidadesPropias';
import { colors } from '@/theme';

import { admitePanel, enlacesDelMarco, usaBarraLateral } from '../domain/marcoMiClase';
import { PantallaMiClase } from './PantallaMiClase';

/** Propiedades del marco. */
type PropiedadesMarcoMiClase = {
  /** Roles de la cuenta, para saber si corresponde ofrecer «Mi clase». */
  roles: readonly string[];
};

/**
 * Armazón de «Mi clase» en web: la misma barra lateral del panel de administración.
 *
 * Repite la composición del panel —barra a la izquierda, pantalla a la derecha— con el corte de
 * escritorio. La navegación sale del modelo de roles y capacidades: los módulos aparecen sólo si
 * la guarda del panel admite a la cuenta y sus capacidades los habilitan, y «Mi clase» se suma si
 * la cuenta tiene el rol `coach`. Dibujar la barra no concede ningún permiso. En pantallas
 * angostas y en móvil el coach conserva su pantalla tal como estaba, con la salida en su propia
 * cabecera.
 *
 * @param props - Props del marco.
 * @param props.roles - Roles de la cuenta autenticada.
 * @returns La pantalla del coach con o sin la barra lateral.
 */
export function MarcoMiClaseWeb({ roles }: PropiedadesMarcoMiClase) {
  const { width } = useWindowDimensions();
  const { capacidades } = useCapacidadesPropias();
  const conBarra = usaBarraLateral(Platform.OS, width);

  if (!conBarra) {
    return <PantallaMiClase />;
  }

  const enlaces = enlacesDelMarco(capacidades, roles);

  return (
    <View style={estilos.armazon}>
      <BarraLateralAdministracion
        enlaces={enlaces}
        grupo={admitePanel(roles) ? 'Administración' : 'Coach'}
      />
      <View style={estilos.panel}>
        <PantallaMiClase salirEnCabecera={false} />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  armazon: {
    backgroundColor: colors.background,
    flex: 1,
    flexDirection: 'row',
  },
  panel: {
    flex: 1,
    minWidth: 0,
  },
});
