# Autenticación con Supabase

Esta guía describe el flujo de autenticación del cliente implementado en Innova Fitness Gym. El registro por correo está implementado; la recuperación de contraseña sigue siendo un placeholder.

## Configuración local de la aplicación

Creá un archivo local `.env.local` en la raíz del proyecto; los archivos `.env*` están ignorados por Git. Reemplazá estos valores de ejemplo por los del proyecto de Supabase que vayas a usar:

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Reiniciá Expo después de cambiar las variables de entorno. Los valores `EXPO_PUBLIC_` se incluyen en el bundle del cliente, así que usá únicamente la clave pública `anon` del proyecto. Nunca incluyas una clave `service_role` de Supabase, un secreto OAuth ni un personal access token en la aplicación o en variables `EXPO_PUBLIC_`.

La aplicación lee estas variables en `src/services/supabaseClient.ts`. Las sesiones de Supabase se conservan con AsyncStorage, se actualizan automáticamente y usan el flujo PKCE.

## Inicio de sesión con correo y contraseña

La pantalla valida que la contraseña no esté vacía y que el correo tenga un formato válido antes de llamar a `signInWithPassword`. Se quitan los espacios al inicio y al final del correo. La ruta raíz consulta la sesión persistida de Supabase y dirige a las personas autenticadas a las pestañas; de lo contrario, muestra la pantalla de inicio de sesión. TanStack Query administra la consulta de sesión y la mutación de inicio de sesión.

Los errores de autenticación se muestran con un mensaje genérico en español para no exponer detalles del proveedor. La consulta de sesión del cliente solo sirve para la navegación: la autorización y el acceso a los datos también deben estar protegidos por las políticas de Supabase y el backend.

## Confirmación del registro por correo

El registro pasa `Linking.createURL('auth/email-confirmation')` a Supabase como `emailRedirectTo`. La ruta `src/app/(auth)/auth/email-confirmation.tsx` recibe el código PKCE del enlace, lo canjea por una sesión y abre las pestañas autenticadas.

En Supabase Dashboard, agregá estas entradas en **Authentication → URL Configuration → Redirect URLs**:

| Entorno                          | Redirect URL permitida                       |
| -------------------------------- | -------------------------------------------- |
| Build de desarrollo o producción | `innovafitnessgym://auth/email-confirmation` |
| Expo Go (solo desarrollo)        | `exp://**/--/auth/email-confirmation`        |

`Linking.createURL` genera la URL estable con el esquema `innovafitnessgym` en un build y una URL dinámica `exp://<IP>:<puerto>/--/auth/email-confirmation` en Expo Go. El patrón `**` cubre el host y puerto variables; limitá esa entrada a desarrollo. Para producción, usá el esquema de un build instalado, no una URL de Expo Go.

El código especifica `emailRedirectTo`, así que este registro usa la allowlist y no depende del **Site URL**. Dejá allí el origen de tu web si tenés uno; si la app móvil es el único cliente, podés usar el deep link estable como fallback. No configures el Site URL con la URL dinámica de Expo Go.

Conservá en la plantilla de confirmación el enlace `{{ .ConfirmationURL }}` para que Supabase valide el correo y después redirija a la app con el código PKCE. Si la plantilla se personalizó para construir el enlace con una URL fija, verificá que siga usando el endpoint de confirmación de Supabase y respete el `redirectTo`.

## Configuración de Google OAuth

Las credenciales de Google se configuran en el Supabase Dashboard, no en este repositorio:

1. Habilitá Google en **Authentication → Providers** y cargá el OAuth client ID y el client secret.
2. En el OAuth client de Google Cloud, agregá como URI de redirección autorizada la URL de callback de Supabase Auth que muestra el Dashboard (por lo general, `https://<project-ref>.supabase.co/auth/v1/callback`).
3. En **Authentication → URL Configuration** de Supabase, permití la URI de redirección de la app que devuelve `Linking.createURL('auth/callback')`. El esquema nativo es `innovafitnessgym`, según `app.json`. Usá la URI exacta del build o entorno que estés probando; Expo Go puede usar una URL de desarrollo distinta.
4. Volvé a compilar la app nativa después de cambiar su esquema. Para web, probá únicamente desde un origen seguro compatible con Expo WebBrowser.

La app solicita OAuth de Google sin redirección automática del navegador, abre la URL del proveedor con `WebBrowser.openAuthSessionAsync` e intercambia el código PKCE recibido mediante `exchangeCodeForSession`. Si se cancela la sesión del navegador, la app vuelve al inicio de sesión sin mostrar un error.

## Verificación

Ejecutá las pruebas locales y los controles del proyecto:

```bash
node --experimental-strip-types --test tests/*.test.mjs
pnpm run calidad
pnpm exec expo export --platform android
```

Las pruebas automatizadas cubren la validación de credenciales y el contrato del repositorio para correo y contraseña. Para probar un inicio de sesión real con Google o correo hacen falta la configuración válida del proyecto y las credenciales del proveedor; no se debe afirmar que la autenticación en vivo está verificada si esos valores no están disponibles.

Para la configuración local del CLI y las migraciones de base de datos, consultá [Desarrollo local y migraciones con Supabase](./supabase-migrations.md).

## Referencias

- [Autenticación social de Supabase con Expo y React Native](https://supabase.com/docs/guides/auth/quickstarts/with-expo-react-native-social-auth)
- [URLs de redirección de Supabase Auth](https://supabase.com/docs/guides/auth/redirect-urls)
- [Plantillas de correo de Supabase Auth](https://supabase.com/docs/guides/auth/auth-email-templates)
- [Enlaces profundos nativos de Supabase Auth](https://supabase.com/docs/guides/auth/native-mobile-deep-linking)
- [Expo Linking](https://docs.expo.dev/versions/latest/sdk/linking/)
- [Flujo PKCE de Supabase](https://supabase.com/docs/guides/auth/sessions/pkce-flow)
- [Expo WebBrowser](https://docs.expo.dev/versions/latest/sdk/webbrowser/)
