import assert from 'node:assert/strict';
import test from 'node:test';

import { leerCredenciales, prepararFirma } from '../scripts/firmar-apk-android.mjs';

/** Fragmento del `android/app/build.gradle` que genera `expo prebuild`. */
const GRADLE_GENERADO = `    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            // see https://reactnative.dev/docs/signed-apk-android.
            signingConfig signingConfigs.debug
            def enableShrinkResources = findProperty('android.enableShrinkResourcesInReleaseBuilds') ?: 'false'
            shrinkResources enableShrinkResources.toBoolean()
        }
    }
`;

test('prepararFirma agrega una firma de release que lee sus datos del entorno', () => {
  const bloqueSigningConfigs = prepararFirma(GRADLE_GENERADO).split('buildTypes {')[0];

  assert.match(bloqueSigningConfigs, /signingConfigs \{[\s\S]*release \{/);
  assert.match(bloqueSigningConfigs, /storeFile file\(System\.getenv\('ANDROID_KEYSTORE_PATH'\)\)/);
  assert.doesNotMatch(bloqueSigningConfigs, /signingConfig signingConfigs\.release/);
});

test('prepararFirma apunta el buildType release a la firma de release y deja debug intacto', () => {
  const bloqueBuildTypes = prepararFirma(GRADLE_GENERADO).split('buildTypes {')[1];

  assert.match(bloqueBuildTypes, /release \{[\s\S]*signingConfig signingConfigs\.release/);
  assert.match(bloqueBuildTypes, /debug \{[\s\S]*signingConfig signingConfigs\.debug/);
  assert.doesNotMatch(bloqueBuildTypes, /release \{[\s\S]*signingConfig signingConfigs\.debug/);
});

test('prepararFirma es idempotente sobre un build.gradle ya preparado', () => {
  const unaVez = prepararFirma(GRADLE_GENERADO);

  assert.equal(prepararFirma(unaVez), unaVez);
});

test('prepararFirma falla con un mensaje accionable cuando cambia la plantilla de Expo', () => {
  assert.throws(
    () =>
      prepararFirma('buildTypes {\n  release {\n    signingConfig signingConfigs.debug\n  }\n}\n'),
    /No se encontró el bloque de firma de release en android\/app\/build\.gradle[\s\S]*firmar-apk-android/,
  );
});

test('leerCredenciales nombra cada variable de entorno que falta', () => {
  assert.throws(
    () => leerCredenciales({ ANDROID_KEY_ALIAS: 'innova' }),
    (error) => {
      assert.match(error.message, /ANDROID_KEYSTORE_PATH/);
      assert.match(error.message, /ANDROID_KEYSTORE_PASSWORD/);
      assert.match(error.message, /ANDROID_KEY_PASSWORD/);
      assert.doesNotMatch(error.message, /ANDROID_KEY_ALIAS,/);
      return true;
    },
  );
});

test('leerCredenciales devuelve las credenciales cuando están todas presentes', () => {
  const credenciales = leerCredenciales({
    ANDROID_KEYSTORE_PATH: '/tmp/release.keystore',
    ANDROID_KEYSTORE_PASSWORD: 'secreto',
    ANDROID_KEY_ALIAS: 'innova',
    ANDROID_KEY_PASSWORD: 'otro-secreto',
  });

  assert.deepEqual(credenciales, {
    keystore: '/tmp/release.keystore',
    claveKeystore: 'secreto',
    alias: 'innova',
    claveAlias: 'otro-secreto',
  });
});
