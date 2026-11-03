// Prepara la firma de release del APK sobre el proyecto nativo que genera
// `expo prebuild`. La carpeta `android/` no se versiona, así que este paso se
// ejecuta en la integración continua antes de `./gradlew assembleRelease`.
//
// Las credenciales se leen del entorno dentro de Gradle: no se escriben en
// ningún archivo generado, y `--no-daemon` garantiza que el proceso de Gradle
// hereda el entorno de la ejecución actual.

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RUTA_BUILD_GRADLE = 'android/app/build.gradle';

const VARIABLES = {
  keystore: 'ANDROID_KEYSTORE_PATH',
  claveKeystore: 'ANDROID_KEYSTORE_PASSWORD',
  alias: 'ANDROID_KEY_ALIAS',
  claveAlias: 'ANDROID_KEY_PASSWORD',
};

const ANCLA_BUILD_TYPES = 'buildTypes {';
const ANCLA_SIGNING_CONFIGS = '    signingConfigs {\n        debug {';
const ANCLA_BUILD_RELEASE = '\n        release {\n';
const ANCLA_FIRMA = 'signingConfig signingConfigs.';
const ANCLA_FIRMA_DEBUG = `${ANCLA_FIRMA}debug`;
const MARCA_FIRMA_RELEASE = `System.getenv('ANDROID_KEYSTORE_PATH')`;

const BLOQUE_FIRMA_RELEASE = `    signingConfigs {
        release {
            storeFile file(System.getenv('ANDROID_KEYSTORE_PATH'))
            storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
            keyAlias System.getenv('ANDROID_KEY_ALIAS')
            keyPassword System.getenv('ANDROID_KEY_PASSWORD')
        }
`;

const MENSAJE_PLANTILLA_INESPERADA =
  `No se encontró el bloque de firma de release en ${RUTA_BUILD_GRADLE}. ` +
  'La plantilla nativa de Expo cambió: revisá scripts/firmar-apk-android.mjs ' +
  'y ajustá los anclajes antes de publicar un APK de release.';

/**
 * Lee las credenciales de firma del entorno y falla nombrando cada una que falte.
 *
 * @param {NodeJS.ProcessEnv} entorno Entorno del proceso.
 * @returns {{keystore: string, claveKeystore: string, alias: string, claveAlias: string}} Credenciales.
 */
export function leerCredenciales(entorno = process.env) {
  const faltantes = Object.values(VARIABLES).filter((nombre) => !entorno[nombre]);

  if (faltantes.length > 0) {
    throw new Error(
      `Faltan variables de entorno para firmar el APK de release: ${faltantes.join(', ')}. ` +
        'Cargá el keystore y sus claves como secretos del repositorio (ver docs/release-android.md).',
    );
  }

  return {
    keystore: entorno[VARIABLES.keystore],
    claveKeystore: entorno[VARIABLES.claveKeystore],
    alias: entorno[VARIABLES.alias],
    claveAlias: entorno[VARIABLES.claveAlias],
  };
}

/**
 * Agrega la firma de release al `build.gradle` generado y apunta el buildType
 * `release` a ella. Es idempotente y falla si la plantilla no es la esperada.
 *
 * @param {string} contenido Contenido actual de `android/app/build.gradle`.
 * @returns {string} Contenido con la firma de release.
 */
export function prepararFirma(contenido) {
  const inicioBuildTypes = contenido.indexOf(ANCLA_BUILD_TYPES);

  if (inicioBuildTypes === -1) {
    throw new Error(MENSAJE_PLANTILLA_INESPERADA);
  }

  const antesDeBuildTypes = contenido.slice(0, inicioBuildTypes);
  const desdeBuildTypes = contenido.slice(inicioBuildTypes);
  const inicioRelease = desdeBuildTypes.indexOf(ANCLA_BUILD_RELEASE);
  const inicioFirma = desdeBuildTypes.indexOf(ANCLA_FIRMA, inicioRelease);

  if (inicioRelease === -1 || inicioFirma === -1) {
    throw new Error(MENSAJE_PLANTILLA_INESPERADA);
  }

  const firmaRelease = `${ANCLA_FIRMA}release`;
  const firmaActual = desdeBuildTypes.slice(inicioFirma, inicioFirma + ANCLA_FIRMA_DEBUG.length);
  const tieneFirmaRelease = antesDeBuildTypes.includes(MARCA_FIRMA_RELEASE);

  if (tieneFirmaRelease && desdeBuildTypes.startsWith(firmaRelease, inicioFirma)) {
    return contenido;
  }

  const signingConfigs = tieneFirmaRelease
    ? antesDeBuildTypes
    : antesDeBuildTypes.replace(ANCLA_SIGNING_CONFIGS, `${BLOQUE_FIRMA_RELEASE}        debug {`);

  if (!tieneFirmaRelease && signingConfigs === antesDeBuildTypes) {
    throw new Error(MENSAJE_PLANTILLA_INESPERADA);
  }

  return (
    signingConfigs +
    desdeBuildTypes.slice(0, inicioFirma) +
    firmaRelease +
    desdeBuildTypes.slice(inicioFirma + firmaActual.length)
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  leerCredenciales();

  const ruta = path.resolve(process.argv[2] ?? RUTA_BUILD_GRADLE);
  const contenido = readFileSync(ruta, 'utf8');
  const preparado = prepararFirma(contenido);

  if (preparado === contenido && !contenido.includes('signingConfig signingConfigs.release')) {
    throw new Error(MENSAJE_PLANTILLA_INESPERADA);
  }

  writeFileSync(ruta, preparado);
  console.log(`Firma de release preparada en ${path.relative(process.cwd(), ruta)}.`);
}
