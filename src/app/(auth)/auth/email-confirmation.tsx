import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme';
import { obtenerClienteSupabase } from '@/services/supabaseClient';
import { SupabaseAutenticacionRepository } from '@/features/autenticacion/data/SupabaseAutenticacionRepository';
import { claveConsultaUsuarioActual } from '@/features/autenticacion/hooks/useUsuarioActual';

function primerParametro(valor: string | string[] | undefined): string | undefined {
  return Array.isArray(valor) ? valor[0] : valor;
}

/** Finaliza en la app el intercambio PKCE del enlace de confirmación de correo. */
export default function ConfirmacionCorreo() {
  const parametros = useLocalSearchParams<{
    code?: string | string[];
    flow_id?: string | string[];
    error?: string | string[];
  }>();
  const codigo = primerParametro(parametros.code);
  const flowId = primerParametro(parametros.flow_id);
  const errorDeSupabase = primerParametro(parametros.error);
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
      .confirmarCorreoConCodigo(codigo, flowId)
      .then((usuario) => {
        cache.setQueryData(claveConsultaUsuarioActual, usuario);
        router.replace('/(socio)/(tabs)');
      })
      .catch(() => setFalloIntercambio(true));
  }, [cache, codigo, errorDeSupabase, flowId, router]);

  return (
    <SafeAreaView style={estilos.fondo}>
      <View style={estilos.contenido}>
        {fallo ? (
          <>
            <Text style={estilos.titulo}>No pudimos confirmar tu correo</Text>
            <Text style={estilos.mensaje}>
              El enlace no es válido o venció. Revisá el correo e intentá de nuevo.
            </Text>
            <Link href="/iniciar-sesion" asChild>
              <Pressable accessibilityRole="link">
                <Text style={estilos.enlace}>Volver a iniciar sesión</Text>
              </Pressable>
            </Link>
          </>
        ) : (
          <>
            <ActivityIndicator color={colors.selection} size="large" />
            <Text accessibilityLiveRegion="polite" style={estilos.mensaje}>
              Verificando tu correo…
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
    color: colors.text,
    fontSize: 22,
    fontWeight: '600',
    marginBottom: spacing.smPlus,
    textAlign: 'center',
  },
  mensaje: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  enlace: {
    color: colors.selection,
    fontSize: 15,
    fontWeight: '600',
    marginTop: spacing.lg,
  },
});
