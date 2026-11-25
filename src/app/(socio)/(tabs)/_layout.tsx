import { Image, StyleSheet, View, type ColorValue, type ImageSourcePropType } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ANCHO_CORTE_TABLETA, colors, spacing, useDispositivoSocio } from '@/theme';

type IconoPestanaProps = {
  color: ColorValue;
  enfocado: boolean;
  fuente: ImageSourcePropType;
  alto: number;
  ancho: number;
};

function IconoPestana({ color, enfocado, fuente, alto, ancho }: IconoPestanaProps) {
  return (
    <View style={estilos.contenedorIcono}>
      {enfocado ? (
        <Image
          accessible={false}
          resizeMode="stretch"
          source={require('../../../../assets/icons/navigation/tab-selection-mask.png')}
          style={estilos.selectorActivo}
        />
      ) : null}
      <Image
        resizeMode="contain"
        source={fuente}
        style={[estilos.icono, { height: alto, tintColor: color, width: ancho }]}
      />
    </View>
  );
}

export default function NavegacionPrincipal() {
  const insets = useSafeAreaInsets();
  const { esWeb, ancho } = useDispositivoSocio();
  // Desde el corte de tableta la web navega con la barra lateral del socio: la tab bar se
  // oculta, pero las pestañas siguen montadas, así las URLs y el estado no cambian.
  const conShell = esWeb && ancho >= ANCHO_CORTE_TABLETA;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: {
          fontFamily: 'Outfit_600SemiBold',
          fontSize: 10,
          letterSpacing: 0.25,
          lineHeight: 14,
          marginTop: 2,
        },
        tabBarItemStyle: {
          alignItems: 'center',
          justifyContent: 'center',
          marginHorizontal: spacing.xs,
        },
        tabBarStyle: conShell
          ? estilos.barraOculta
          : {
              backgroundColor: colors.background,
              borderTopWidth: 0,
              elevation: 0,
              height: 64 + insets.bottom,
              paddingBottom: insets.bottom,
              paddingHorizontal: spacing.sm,
              paddingTop: 0,
              shadowColor: 'transparent',
            },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Inicio',
          tabBarIcon: ({ color, focused }) => (
            <IconoPestana
              alto={15}
              ancho={13.33}
              color={color}
              enfocado={focused}
              fuente={require('../../../../assets/icons/tab-inicio.png')}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="clases"
        options={{
          title: 'Clases',
          tabBarIcon: ({ color, focused }) => (
            <IconoPestana
              alto={18.15}
              ancho={18.15}
              color={color}
              enfocado={focused}
              fuente={require('../../../../assets/icons/tab-clases.png')}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="progreso"
        options={{
          title: 'Progreso',
          tabBarIcon: ({ color, focused }) => (
            <IconoPestana
              alto={11}
              ancho={18.33}
              color={color}
              enfocado={focused}
              fuente={require('../../../../assets/icons/tab-progreso.png')}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color, focused }) => (
            <IconoPestana
              alto={14.67}
              ancho={14.67}
              color={color}
              enfocado={focused}
              fuente={require('../../../../assets/icons/tab-perfil.png')}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const estilos = StyleSheet.create({
  barraOculta: {
    display: 'none',
  },
  contenedorIcono: {
    alignItems: 'center',
    height: 36,
    justifyContent: 'center',
    position: 'relative',
    width: 40,
  },
  selectorActivo: {
    elevation: 8,
    height: 36,
    left: 0,
    position: 'absolute',
    shadowColor: colors.selection,
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 10,
    tintColor: colors.selection,
    top: 0,
    width: 40,
  },
  icono: {
    height: 18,
    width: 18,
  },
});
