# Supabase authentication

This guide describes the client-side authentication flow currently implemented in Innova Fitness Gym. Registration and password recovery remain placeholder screens.

## Local application configuration

Create a local `.env.local` file in the project root; `.env*` files are ignored by Git. Replace these placeholders with the values from the intended Supabase project:

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Restart Expo after changing environment variables. `EXPO_PUBLIC_` values are embedded in the client bundle, so use only the project's public anon key. Never put a Supabase `service_role` key, OAuth client secret, or personal access token in the app or any `EXPO_PUBLIC_` variable.

The application reads these variables in `src/services/supabaseClient.ts`. Supabase sessions persist through AsyncStorage, refresh automatically, and use the PKCE flow.

## Email and password sign-in

The sign-in screen validates a non-empty password and a well-formed email before invoking `signInWithPassword`. Email whitespace is trimmed. The root route checks the persisted Supabase session and routes authenticated users to the tabs; otherwise it opens the sign-in screen. TanStack Query owns the session query and sign-in mutation.

Authentication errors are presented as a generic Spanish message so provider details are not exposed in the UI. The client-side session check is only for navigation; authorization and data access must still be enforced by Supabase policies and the backend.

## Google OAuth setup

Google credentials are configured in the Supabase Dashboard, not in this repository:

1. Enable Google under **Authentication → Providers** and add the OAuth client ID and secret.
2. In the Google Cloud OAuth client, add the Supabase Auth callback URL shown by the Supabase Dashboard (typically `https://<project-ref>.supabase.co/auth/v1/callback`) as an authorized redirect URI.
3. In Supabase **Authentication → URL Configuration**, allow the app redirect URI produced by `Linking.createURL('auth/callback')`. The native scheme is `innovafitnessgym`, as configured in `app.json`. Use the exact URI produced by the build/runtime you are testing; Expo Go may use a different development URL.
4. Rebuild a native app after changing its scheme. For web, test only on a secure origin supported by Expo WebBrowser.

The app requests Google OAuth with browser redirection disabled, opens the provider URL with `WebBrowser.openAuthSessionAsync`, and exchanges the returned PKCE code with `exchangeCodeForSession`. A canceled browser session returns to the sign-in screen without an error message.

## Verification

Run the local validation tests and project checks:

```bash
node --test tests/*.test.mjs
pnpm run calidad
pnpm exec expo export --platform android
```

The automated tests cover credential validation and the email/password repository contract. A real Google or email sign-in still requires valid project configuration and provider credentials; do not claim live authentication is verified when those values are absent.

## References

- [Supabase Expo React Native social auth](https://supabase.com/docs/guides/auth/quickstarts/with-expo-react-native-social-auth)
- [Supabase native mobile deep linking](https://supabase.com/docs/guides/auth/native-mobile-deep-linking)
- [Supabase PKCE flow](https://supabase.com/docs/guides/auth/sessions/pkce-flow)
- [Expo WebBrowser](https://docs.expo.dev/versions/latest/sdk/webbrowser/)
