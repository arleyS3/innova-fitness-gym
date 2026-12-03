import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';

import { claveConsultaUsuarioActual } from '@/features/autenticacion/hooks/useUsuarioActual';
import { SupabaseAutenticacionRepository } from '@/features/autenticacion/data/SupabaseAutenticacionRepository';
import { obtenerClienteSupabase } from '@/services/supabaseClient';
import { colors, spacing, typography } from '@/theme';

/** Toma el primer valor cuando Expo Router entrega un parámetro repetido. */
function primerParametro(valor: string | string[] | undefined): string | undefined {
  return Array.isArray(valor) ? valor[0] : valor;
}

/**
 * Retorno del inicio de sesión con Google en web.
 *
 * Supabase devuelve el código PKCE en la URL de esta ruta. Se canjea una sola vez, se guarda el
 * usuario en la caché de consultas y se entra al inicio del socio. Es el mismo patrón de
 * `auth/email-confirmation`, que ya resuelve el intercambio en el navegador.
 *
 * @returns La pantalla de espera o el aviso de fallo del ingreso.
 */
export default function RetornoGoogle() {
  const parametros = useLocalSearchParams<{
    code?: string | string[];
    error?: string | string[];
    error_description?: string | string[];
  }>();
  const codigo = primerParametro(parametros.code);
  const errorDeSupabase = primerParametro(parametros.error);
  const descripcionDelError = primerParametro(parametros.error_description);
  const codigoIniciado = useRef<string | null>(null);
  const [falloIntercambio, setFalloIntercambio] = useState(false);
  const fallo = Boolean(errorDeSupabase || !codigo || falloIntercambio);
  const cache = useQueryClient();
  const router = useRouter();

  useEffect(() => {
    if (errorDeSupabase || !codigo) return;
    if (codigoIniciado.current === codigo) return;
    codigoIniciado.current = codigo;

    void new SupabaseAutenticacionRepository(obtenerClienteSupabase())
      .completarInicioSesionConCodigo(codigo)
      .then((usuario) => {
        cache.setQueryData(claveConsultaUsuarioActual, usuario);
        router.replace('/(socio)/(tabs)');
      })
      .catch(() => setFalloIntercambio(true));
  }, [cache, codigo, errorDeSupabase, router]);

  return (
    <SafeAreaView style={estilos.fondo}>
      <View style={estilos.contenido}>
        {fallo ? (
          <>
            <Text accessibilityRole="header" style={estilos.titulo}>
              No pudimos completar el ingreso con Google
            </Text>
            <Text style={estilos.mensaje}>
              {descripcionDelError ??
                'La autorización venció o se canceló. Volvé a intentarlo desde el acceso.'}
            </Text>
            <Link href="/iniciar-sesion" asChild>
              <Pressable accessibilityRole="link" style={estilos.accion}>
                <Text style={estilos.enlace}>Volver a iniciar sesión</Text>
              </Pressable>
            </Link>
          </>
        ) : (
          <>
            <ActivityIndicator color={colors.selection} size="large" />
            <Text accessibilityLiveRegion="polite" style={estilos.mensaje}>
              Conectando con tu cuenta de Google…
            </Text>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  fondo: {
    backgroundColor: colors.background,
    flex: 1,
  },
  contenido: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  titulo: {
    ...typography.subtitle,
    color: colors.text,
    marginBottom: spacing.smPlus,
    textAlign: 'center',
  },
  mensaje: {
    ...typography.body,
    color: colors.textMuted,
    marginTop: spacing.md,
    maxWidth: 420,
    textAlign: 'center',
  },
  accion: {
    marginTop: spacing.lg,
    minHeight: 44,
    justifyContent: 'center',
  },
  enlace: {
    ...typography.button,
    color: colors.supportBlue,
  },
});
