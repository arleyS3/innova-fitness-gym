# Compilar y publicar el APK de Android

La app es un proyecto Expo (React Native) con _project config_: la carpeta `android/` no se versiona y la CI la genera con `expo prebuild` antes de compilar con Gradle. Este documento explica qué produce la integración continua y qué hay que configurar para publicar un APK de release.

## Qué produce la integración continua

| Evento                                       | Workflow          | Resultado                                                                     |
| -------------------------------------------- | ----------------- | ----------------------------------------------------------------------------- |
| Push de un tag `v*`                          | `apk-release.yml` | APK firmado con la clave de release, verificado y adjunto a un GitHub Release |
| Ejecución manual (`gh workflow run apk.yml`) | `apk.yml`         | APK de prueba firmado con la clave de depuración, como artefacto (14 días)    |

Ningún cambio dispara compilaciones por sí solo: el release se genera únicamente con un tag versionado y el APK de prueba se pide a mano cuando hace falta. Un APK de prueba sirve para instalar en un dispositivo, pero su firma es la de depuración y no sirve para publicar ni para actualizar una instalación firmada con la clave de release.

Para pedir uno desde una rama o un tag:

```bash
gh workflow run apk.yml --ref <rama>
```

## Requisitos del proyecto

- `expo.android.package` en `app.json` (`com.innovafitnessgym.app`). Es la identidad de la app en Android y no se puede cambiar después de publicar en Play Store.
- Las versiones de `expo.version` y del tag tienen que coincidir: un tag `v1.2.0` exige `"version": "1.2.0"` en `app.json`.

## Variables del repositorio

El APK incluye la configuración pública de Supabase en tiempo de compilación; sin ella `src/services/supabaseClient.ts` lanza un error al arrancar. Se cargan como **variables** del repositorio (no como secretos) porque son valores públicos que viajan dentro del APK:

```bash
gh variable set EXPO_PUBLIC_SUPABASE_URL
gh variable set EXPO_PUBLIC_SUPABASE_ANON_KEY
```

Si faltan, el workflow falla indicando cuál falta.

## Secretos de firma

La clave de release se genera una sola vez y se guarda en un gestor de contraseñas. **Si se pierde, la app publicada ya no se puede actualizar**: Play Store exige que todas las versiones estén firmadas con la misma clave.

```bash
keytool -genkeypair -v -storetype PKCS12 \
  -keystore release.keystore -alias innova \
  -keyalg RSA -keysize 2048 -validity 10000
```

Guardá el archivo y sus claves. Después cargá los secretos:

| Secreto                     | Contenido                                                       |
| --------------------------- | --------------------------------------------------------------- |
| `ANDROID_KEYSTORE_BASE64`   | El keystore codificado en base64: `base64 -w0 release.keystore` |
| `ANDROID_KEYSTORE_PASSWORD` | La contraseña del keystore                                      |
| `ANDROID_KEY_ALIAS`         | El alias de la clave (`innova` en el ejemplo)                   |
| `ANDROID_KEY_PASSWORD`      | La contraseña de la clave                                       |
| `ANDROID_CERT_SHA256`       | La huella SHA-256 del certificado                               |

Para obtener la huella:

```bash
keytool -list -v -keystore release.keystore -alias innova | grep SHA256
```

Y para cargar los secretos:

```bash
gh secret set ANDROID_KEYSTORE_BASE64 < release.keystore.b64
gh secret set ANDROID_KEYSTORE_PASSWORD
gh secret set ANDROID_KEY_ALIAS
gh secret set ANDROID_KEY_PASSWORD
gh secret set ANDROID_CERT_SHA256
```

Sin estos secretos el workflow de release falla a propósito: no publica un APK firmado con la clave de depuración como si fuera release. Antes de adjuntar el archivo, la CI verifica la firma contra `ANDROID_CERT_SHA256` con `apksigner`.

## Publicar una versión

1. Actualizá `expo.version` en `app.json` y mergeá el cambio en `main`.
2. Creá y empujá el tag con la misma versión:

   ```bash
   git tag v1.2.0
   git push origin v1.2.0
   ```

3. El workflow valida que el tag esté en `main`, compila, verifica la firma y crea la release con el APK y su `SHA256SUMS`.

El `versionCode` de Android no se edita a mano: la CI lo toma del número de ejecución del workflow, así que cada release sube el número automáticamente.

## Compilar el APK localmente

Necesitás Node.js 22, pnpm 11.9.0, JDK 17 y el SDK de Android:

```bash
pnpm install --frozen-lockfile
npx expo prebuild --platform android --no-install
cd android
./gradlew :app:assembleRelease --no-daemon \
  -PreactNativeArchitectures=arm64-v8a
```

El APK queda en `android/app/build/outputs/apk/release/app-release.apk` y, sin secretos de firma, usa la clave de depuración. Sin `-PreactNativeArchitectures` se compilan las cuatro arquitecturas de C++ y el tiempo se multiplica por cuatro.

`expo prebuild` reescribe la carpeta `android/` completa y también ajusta los scripts `android` e `ios` de `package.json`: no commitees ninguno de esos cambios.

## Límites conocidos

- El APK se compila solo para `arm64-v8a`, que cubre los celulares Android actuales. Las otras arquitecturas de C++ multiplican por cuatro el tiempo de compilación (más de una hora en un runner de GitHub) y solo hacen falta para emuladores x86 o equipos muy viejos de 32 bits.
- La primera compilación de una rama es la más lenta porque no hay caché de Gradle; las siguientes reutilizan los artefactos.
- Todavía no se genera el `.aab` que pide Play Store; cuando haga falta se agrega `bundleRelease` al workflow de release, que sí compila todas las arquitecturas mediante los _splits_.
- Las builds de release usan R8 por defecto desde SDK 58. Si una librería falla solo en release, sus reglas de ProGuard necesitan un _config plugin_, porque `android/app/proguard-rules.pro` se regenera en cada compilación.
- La firma de release la inyecta `scripts/firmar-apk-android.mjs` sobre el `build.gradle` generado. Si Expo cambia esa plantilla, el script falla con un mensaje que indica qué revisar en lugar de compilar sin firma.
- Si el equipo prefiere no mantener toolchain nativo en GitHub Actions, la alternativa es EAS Build de Expo, que gestiona la firma y el `versionCode` en la nube y requiere una cuenta de Expo y un token `EXPO_TOKEN`.
