import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';

import {
  camaraRecordada,
  conDispositivo,
  detectarCamaras,
  fijarCamaraEnElNavegador,
  nombreDeCamara,
  ofreceSelector,
  olvidarCamara,
  recordarCamara,
  resolverCamara,
} from '../src/features/recepcion/domain/seleccionCamara.ts';

/**
 * El escaneo de ingreso elige solo la cámara que va a usar.
 *
 * En la web no existe «cámara trasera»: el navegador abre la que tiene por defecto, que en una
 * computadora es la integrada y en un mostrador con el teléfono enchufado por USB puede ser la
 * equivocada. La decisión de producto es preferir la del teléfono, volver a la de la computadora
 * cuando no hay ninguna así, recordar lo que eligió el operador y avisar con honestidad cuando no
 * hay cámara. En el teléfono nativo nada cambia: cámara trasera y ningún selector.
 *
 * La elección es un helper puro del dominio, así que la prueba lo ejecuta. El cableado de la
 * pantalla —lo que se dibuja en cada plataforma— se lee en la fuente, como el resto de las pruebas
 * de pantallas de este repo: la pantalla de escaneo monta la cámara, el enrutador y el lector, y no
 * se puede invocar como función. El resultado del escaneo —el aviso flotante, la pausa y la
 * composición compacta— viaja en la pantalla que ya cubre `recepcion-feedback.test.mjs`, y acá solo
 * se comprueba que elegir cámara no lo reemplaza.
 */
const RAIZ = new URL('../', import.meta.url);

/** Fuente de la pantalla del escaneo, con los espacios colapsados. */
const PANTALLA = leer('src/features/recepcion/screens/PantallaEscanearIngreso.tsx');

/** Archivo del helper que decide la cámara. */
const ARCHIVO_HELPER = 'src/features/recepcion/domain/seleccionCamara.ts';

/** `navigator` del proceso de pruebas, para devolverlo tal cual después de cada caso. */
const NAVEGADOR_ORIGINAL = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

/** Cámara integrada de una computadora, sin ningún indicio de teléfono. */
const INTEGRADA = { id: 'integrada', etiqueta: 'FaceTime HD Camera' };

/** Teléfono expuesto como cámara del sistema. */
const TELEFONO = { id: 'telefono', etiqueta: 'Pixel 8 Pro' };

/**
 * Lee un archivo del repo con los espacios colapsados, para comparar sin depender del formato.
 *
 * @param ruta - Ruta relativa a la raíz del repo.
 * @returns El contenido del archivo en una sola línea lógica.
 */
function leer(ruta) {
  return readFileSync(new URL(ruta, RAIZ), 'utf8').replace(/\s+/g, ' ');
}

/**
 * Sustituye el navegador por uno con una sola cámara y guarda su `getUserMedia` original.
 *
 * @returns La API de medios falsa y la función que tenía antes de cualquier parche.
 */
function navegadorConUnaCamara() {
  const original = (restricciones) => ({ restricciones });
  const media = { getUserMedia: original };

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { mediaDevices: media },
  });

  return { media, original };
}

afterEach(() => {
  if (NAVEGADOR_ORIGINAL) {
    Object.defineProperty(globalThis, 'navigator', NAVEGADOR_ORIGINAL);
  }

  olvidarCamara();
});

test('con una sola cámara se queda la del sistema y no hace falta selector', () => {
  olvidarCamara();

  const camaras = [{ id: 'integrada', etiqueta: 'Integrated Camera' }];

  assert.deepEqual(
    resolverCamara(camaras),
    { id: null, motivo: 'sistema' },
    'con una sola cámara no se fija ningún dispositivo: la abre el sistema',
  );
  assert.equal(
    ofreceSelector(camaras),
    false,
    'con una sola cámara el operador no tiene nada que elegir',
  );
});

test('con varias cámaras gana la del teléfono aunque la computadora tenga la suya', () => {
  olvidarCamara();

  const camaras = [
    { id: 'integrada', etiqueta: 'FaceTime HD Camera' },
    { id: 'telefono', etiqueta: 'Pixel 8 Pro' },
  ];

  assert.equal(ofreceSelector(camaras), true, 'con dos cámaras el operador sí elige');
  assert.deepEqual(
    resolverCamara(camaras),
    { id: 'telefono', motivo: 'telefono' },
    'la del teléfono gana aunque el navegador la enumere segunda',
  );
});

test('la etiqueta se compara sin mayúsculas, sin acentos y tolerando variantes', () => {
  const casos = [
    'ANDROID CAM',
    'DroidCam Source 3',
    'CamLink 4K',
    'Iriun Webcam',
    'USB2.0 HD UVC Webcam (1bcf:2c99)',
    'Cámara USB',
    'Phone Camera',
    'SM-G991B Galaxy',
  ];

  for (const etiqueta of casos) {
    assert.equal(
      resolverCamara([INTEGRADA, { id: 'externa', etiqueta }]).id,
      'externa',
      `«${etiqueta}» se reconoce como la cámara del teléfono`,
    );
  }

  assert.equal(
    resolverCamara([INTEGRADA, { id: 'generica', etiqueta: 'HD Webcam' }]).id,
    'generica',
    'una webcam externa sin marca también gana a la cámara integrada',
  );
  assert.equal(
    resolverCamara([INTEGRADA, { id: 'otra', etiqueta: 'Integrated Rear Camera' }]).id,
    null,
    'un nombre que no sugiere teléfono deja la cámara del sistema',
  );
});

test('la elección del operador se recuerda y se reutiliza', () => {
  const camaras = [INTEGRADA, TELEFONO];

  olvidarCamara();
  recordarCamara('integrada');

  assert.equal(camaraRecordada(), 'integrada', 'la elección queda guardada para la próxima visita');
  assert.deepEqual(
    resolverCamara(camaras),
    { id: 'integrada', motivo: 'preferida' },
    'la elección del operador manda sobre la del teléfono',
  );

  recordarCamara('telefono');

  assert.deepEqual(
    resolverCamara(camaras),
    { id: 'telefono', motivo: 'preferida' },
    'cambiar de cámara cambia la elección recordada',
  );

  recordarCamara('desenchufada');

  assert.deepEqual(
    resolverCamara(camaras),
    { id: 'telefono', motivo: 'telefono' },
    'una cámara recordada que ya no está no rompe la elección',
  );
});

test('una cámara preferida que no arranca cae a otra, nunca a la rota', () => {
  const camaras = [
    INTEGRADA,
    { id: 'telefono', etiqueta: 'Pixel 8 Pro' },
    { id: 'externa', etiqueta: 'Iriun Webcam' },
  ];

  olvidarCamara();
  recordarCamara('telefono');
  assert.deepEqual(resolverCamara(camaras), { id: 'telefono', motivo: 'preferida' });

  assert.deepEqual(
    resolverCamara(camaras, { descartadas: ['telefono'] }),
    { id: 'externa', motivo: 'telefono' },
    'si el teléfono no arranca se prueba la otra cámara externa',
  );

  assert.deepEqual(
    resolverCamara([INTEGRADA, camaras[1]], { descartadas: ['telefono'] }),
    { id: null, motivo: 'respaldo' },
    'si no queda ninguna con indicio se vuelve a la que el sistema abría',
  );

  recordarCamara('integrada');

  assert.deepEqual(
    resolverCamara(camaras, { descartadas: ['telefono'] }),
    { id: 'integrada', motivo: 'preferida' },
    'la última que funcionó vuelve a quedar como elección',
  );
});

test('sin ninguna cámara con indicio, el respaldo es la del sistema', () => {
  const camaras = [INTEGRADA, { id: 'otra', etiqueta: 'Integrated Camera' }];

  olvidarCamara();

  assert.deepEqual(resolverCamara(camaras), { id: null, motivo: 'sistema' });
  assert.deepEqual(
    resolverCamara(camaras, { descartadas: ['integrada'] }),
    { id: null, motivo: 'respaldo' },
    'descartar una cámara sin indicios deja la del sistema como respaldo',
  );
});

test('la elección se pide como dispositivo del navegador y no como lado de la cara', () => {
  const restricciones = conDispositivo(
    { audio: false, video: { facingMode: { ideal: 'environment' }, width: 640 } },
    'telefono',
  );

  assert.deepEqual(restricciones.audio, false, 'la petición sigue sin audio');
  assert.deepEqual(
    restricciones.video.deviceId,
    { exact: 'telefono' },
    'el navegador tiene que abrir ese dispositivo exacto',
  );
  assert.equal(
    'facingMode' in restricciones.video,
    false,
    'un dispositivo puntual no necesita que se le pida un lado de la cara',
  );
  assert.equal(restricciones.video.width, 640, 'las demás restricciones se conservan');

  const yaElegida = { video: { deviceId: { exact: 'otra' } } };

  assert.deepEqual(
    conDispositivo(yaElegida, 'telefono'),
    yaElegida,
    'no se pisa una petición que ya nombra su dispositivo',
  );
  assert.deepEqual(
    conDispositivo({ video: true }, 'telefono').video,
    { deviceId: { exact: 'telefono' } },
    '«cualquier cámara» también se acota al dispositivo elegido',
  );
});

test('la falta de cámara se detecta con un motivo distinto en cada caso', async () => {
  const enumera = (dispositivos) => ({
    getUserMedia() {},
    enumerateDevices: async () => dispositivos,
  });

  assert.deepEqual(
    await detectarCamaras({ esWeb: false, contextoSeguro: true, mediaDevices: enumera([]) }),
    { tipo: 'sin_camara', motivo: 'nativo' },
    'en el teléfono nativo la detección de la web no aplica',
  );
  assert.deepEqual(
    await detectarCamaras({ esWeb: true, contextoSeguro: false, mediaDevices: enumera([]) }),
    { tipo: 'sin_camara', motivo: 'sin_contexto_seguro' },
    'sin contexto seguro el navegador no presta la cámara',
  );
  assert.deepEqual(
    await detectarCamaras({ esWeb: true, contextoSeguro: true, mediaDevices: null }),
    { tipo: 'sin_camara', motivo: 'sin_api' },
    'un navegador sin mediaDevices no puede dar cámaras',
  );
  assert.deepEqual(
    await detectarCamaras({
      esWeb: true,
      contextoSeguro: true,
      mediaDevices: { getUserMedia() {}, enumerateDevices: () => Promise.reject(new Error('sin')) },
    }),
    { tipo: 'sin_camara', motivo: 'sin_lista' },
    'si la lista de dispositivos falla se dice, no se inventa una cámara',
  );
  assert.deepEqual(
    await detectarCamaras({ esWeb: true, contextoSeguro: true, mediaDevices: enumera([]) }),
    { tipo: 'sin_camara', motivo: 'sin_dispositivos' },
    'sin ningún «videoinput» no hay cámara',
  );
});

test('las cámaras salen de los «videoinput» que el navegador enumera', async () => {
  const estado = await detectarCamaras({
    esWeb: true,
    contextoSeguro: true,
    mediaDevices: {
      getUserMedia() {},
      enumerateDevices: async () => [
        { kind: 'audioinput', deviceId: 'micro', label: 'Micrófono' },
        { kind: 'videoinput', deviceId: 'integrada', label: 'FaceTime HD Camera' },
        { kind: 'videoinput', deviceId: '', label: '' },
      ],
    },
  });

  assert.equal(estado.tipo, 'camaras');
  assert.deepEqual(
    estado.camaras,
    [
      { id: 'integrada', etiqueta: 'FaceTime HD Camera' },
      { id: 'camara-2', etiqueta: '' },
    ],
    'solo entran las cámaras de video y una sin identificador recibe uno estable',
  );
  assert.equal(ofreceSelector(estado.camaras), true, 'dos cámaras piden selector');
  assert.equal(
    nombreDeCamara(estado.camaras[1], 1),
    'Cámara 2',
    'una cámara sin etiqueta se nombra por su lugar',
  );
  assert.equal(
    nombreDeCamara({ id: 'uvc', etiqueta: 'USB2.0 HD UVC Webcam (1bcf:2c99)' }),
    'USB2.0 HD UVC Webcam',
    'la etiqueta pierde el identificador del bus para caber en la píldora',
  );
});

test('soltar un parche devuelve siempre el `getUserMedia` original del navegador', () => {
  const { media, original } = navegadorConUnaCamara();
  const soltarIntegrada = fijarCamaraEnElNavegador('integrada');

  assert.notEqual(media.getUserMedia, original, 'con un dispositivo la petición queda acotada');
  assert.deepEqual(
    media.getUserMedia({ video: { facingMode: { ideal: 'environment' } } }).restricciones.video,
    { deviceId: { exact: 'integrada' } },
    'la petición acotada pide el dispositivo elegido',
  );

  const soltarTelefono = fijarCamaraEnElNavegador('telefono');

  soltarTelefono();

  assert.equal(
    media.getUserMedia,
    original,
    'soltar el segundo parche devuelve la función del navegador, no el parche de la cámara anterior',
  );

  soltarIntegrada();

  assert.equal(
    media.getUserMedia,
    original,
    'soltar el parche viejo después del nuevo tampoco deja un parche puesto',
  );

  const soltarPrimero = fijarCamaraEnElNavegador('integrada');
  const soltarSegundo = fijarCamaraEnElNavegador('telefono');

  soltarPrimero();

  assert.equal(
    media.getUserMedia,
    original,
    'aunque se suelte primero el viejo, el navegador vuelve a su forma original',
  );

  soltarSegundo();

  assert.equal(media.getUserMedia, original, 'el último parche también vuelve a la original');
  assert.deepEqual(
    media.getUserMedia.call(media, {}),
    { restricciones: {} },
    'la original vuelve a responder sin restricciones agregadas',
  );
});

test('sin dispositivo elegido el parche no toca el navegador', () => {
  const { media, original } = navegadorConUnaCamara();
  const soltar = fijarCamaraEnElNavegador(null);

  assert.equal(media.getUserMedia, original, 'con null el navegador sigue abriendo su cámara');

  soltar();

  assert.equal(media.getUserMedia, original, 'soltar un parche que no se instaló no cambia nada');
});

test('el teléfono sigue pidiendo la cámara trasera y no dibuja selector', () => {
  assert.ok(existsSync(new URL(ARCHIVO_HELPER, RAIZ)), 'la elección de cámara vive en el dominio');

  assert.match(PANTALLA, /facing="back"/, 'el teléfono sigue abriendo la cámara trasera');
  assert.match(
    PANTALLA,
    /const esWeb = Platform\.OS === 'web';/,
    'la pantalla separa la web del teléfono con `Platform`',
  );
  assert.match(
    PANTALLA,
    /if \(!esWeb \|\| !permiso\?\.granted\) return;/,
    'la detección de cámaras de la web no corre en el teléfono',
  );
  assert.match(
    PANTALLA,
    /\{esWeb && ofreceSelector\(camaras\) \? \(/,
    'el selector solo existe en la web y con más de una cámara',
  );

  const selector = PANTALLA.indexOf('{esWeb && ofreceSelector(camaras) ? (');
  const pildora = PANTALLA.indexOf('<FiltroTemporal');

  assert.ok(
    selector > -1 && pildora > selector,
    'las cámaras se eligen con las píldoras del sistema y solo dentro del selector web',
  );
});

test('la pantalla avisa que no hay cámara sin confundirlo con el permiso', () => {
  const inicioAviso = PANTALLA.indexOf('No hay cámara disponible');
  const inicioPermiso = PANTALLA.indexOf('Necesitamos la cámara');

  assert.ok(inicioAviso > -1, 'sin cámara la pantalla lo dice');
  assert.ok(
    inicioPermiso > inicioAviso,
    'el aviso de cámara ausente y el de permiso son dos estados distintos',
  );
  assert.doesNotMatch(
    PANTALLA.slice(inicioAviso, inicioPermiso),
    /Permitir cámara/,
    'sin cámara no se ofrece conceder un permiso: el problema no es de permisos',
  );

  for (const motivo of ['sin_contexto_seguro', 'sin_api', 'sin_lista', 'sin_dispositivos']) {
    assert.match(
      PANTALLA,
      new RegExp(`\\b${motivo}:`),
      `la pantalla explica el motivo «${motivo}»`,
    );
  }
});

test('el selector dice cuál está en uso y aplica la elección al navegador', () => {
  assert.match(
    PANTALLA,
    /import \{ FiltroTemporal \} from '@\/components\/atoms\/FiltroTemporal';/,
    'el selector reusa la píldora de selección del sistema',
  );
  assert.match(PANTALLA, /En uso:/, 'el selector muestra cuál está en uso');
  assert.match(
    PANTALLA,
    /from '\.\.\/domain\/seleccionCamara';/,
    'la pantalla delega la decisión en el helper',
  );
  assert.match(
    PANTALLA,
    /fijarCamaraEnElNavegador\(eleccion\.id\)/,
    'la cámara elegida se pide al navegador a través del helper',
  );
  assert.match(
    PANTALLA,
    /onCameraReady=\{alArrancarCamara\}/,
    'la pantalla se entera cuando una cámara arranca',
  );
  assert.match(
    PANTALLA,
    /onMountError=\{alFallarArranque\}/,
    'si la cámara elegida no arranca, la pantalla se entera',
  );
});

test('elegir cámara no reemplaza el aviso flotante ni la composición compacta', () => {
  assert.match(
    PANTALLA,
    /avisar\(resultado\.aviso\)/,
    'el resultado del escaneo sigue saliendo en el aviso flotante compartido',
  );
  assert.match(
    PANTALLA,
    /<ResultadoEscaneoIngreso [^>]*alEscanearOtro=\{reiniciar\}/,
    'el control de pausa sigue junto al marco de la cámara',
  );
  assert.match(
    PANTALLA,
    /compacto && estilos\.contenidoCompacto/,
    'el teléfono conserva su composición compacta',
  );
  assert.match(PANTALLA, /useWindowDimensions\(\)/, 'el corte de ancho sigue en la pantalla');
});

test('el lector de pases y el envío al servidor no cambian', () => {
  assert.match(
    PANTALLA,
    /barcodeScannerSettings=\{\{ barcodeTypes: \['qr'\] \}\}/,
    'el lector sigue leyendo solo QR',
  );
  assert.match(
    PANTALLA,
    /onBarcodeScanned=\{leyendo \? \(\{ data \}\) => alLeerCodigo\(data\) : undefined\}/,
    'la lectura sigue bloqueada después de cada pase',
  );
  assert.match(PANTALLA, /registrar\.mutate\(token, \{/, 'el envío al servidor sigue igual');
  assert.match(
    PANTALLA,
    /Concedé el permiso para leer el pase del socio\./,
    'el permiso que se puede conceder conserva su texto',
  );
  assert.match(
    PANTALLA,
    /Habilitá la cámara desde los ajustes del teléfono y volvé a intentar\./,
    'el permiso que no se puede volver a pedir conserva su texto',
  );
  assert.match(
    PANTALLA,
    /etiquetaAccesible="Conceder permiso de cámara"/,
    'el botón de permiso conserva su etiqueta accesible',
  );
  assert.match(
    PANTALLA,
    /El pase es de un solo uso y dura 5 minutos\./,
    'el pie del pase sigue en su lugar',
  );
});
