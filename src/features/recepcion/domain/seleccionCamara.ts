/**
 * Elección de la cámara del escaneo de ingreso.
 *
 * En la web no existe «cámara trasera»: el navegador abre la que tenga por defecto. En un
 * mostrador con un teléfono expuesto como cámara del sistema, esa cámara aparece como un
 * `videoinput` más y hay que pedirla por `deviceId`, que es selección de dispositivo y no un
 * transporte nuevo. Este módulo concentra esa decisión: qué cámara conviene, cuál eligió el
 * operador, qué hacer cuando la elegida no arranca y qué decir cuando no hay ninguna. La pantalla
 * queda como dibujo, y las APIs de la web —`navigator.mediaDevices`— se consultan acá con guardas
 * para que el teléfono nativo no las toque nunca.
 */

/** Cámara de video que el navegador expone como `videoinput`. */
export type CamaraDisponible = {
  /** `deviceId` con el que se pide el dispositivo. */
  id: string;
  /** Etiqueta visible del dispositivo; puede venir vacía hasta que hay permiso de cámara. */
  etiqueta: string;
};

/** Por qué se usa la cámara elegida. */
export type MotivoDeCamara = 'sistema' | 'preferida' | 'telefono' | 'respaldo';

/** Cámara que la pantalla va a pedir. */
export type EleccionCamara = {
  /** `deviceId` a pedir; `null` deja que el sistema elija. */
  id: string | null;
  motivo: MotivoDeCamara;
};

/** Por qué la web no puede ofrecer ninguna cámara. */
export type MotivoSinCamara =
  'nativo' | 'sin_contexto_seguro' | 'sin_api' | 'sin_lista' | 'sin_dispositivos';

/** Motivo de la falta de cámara que solo puede ocurrir en la web. */
export type MotivoSinCamaraWeb = Exclude<MotivoSinCamara, 'nativo'>;

/** Resultado de mirar la web en busca de cámaras. */
export type EstadoCamaras =
  | { tipo: 'camaras'; camaras: CamaraDisponible[] }
  | { tipo: 'sin_camara'; motivo: MotivoSinCamara };

/** Entorno del navegador que la detección necesita; se inyecta en las pruebas. */
export type EntornoDeCamaras = {
  /** Si la página corre en un navegador; en el teléfono nativo es `false`. */
  esWeb: boolean;
  /** Si la página se sirve en un contexto seguro (`https` o `localhost`). */
  contextoSeguro: boolean;
  /** API de medios del navegador, o `null` cuando no existe. */
  mediaDevices: MediaDevicesDeWeb | null;
};

/** Petición de cámara del navegador, con las restricciones mínimas que este módulo necesita. */
export type RestriccionesDeCamara = {
  audio?: unknown;
  video?: unknown;
  [clave: string]: unknown;
};

/** Petición de cámara de la API de medios. */
type PeticionDeCamara = (restricciones?: RestriccionesDeCamara) => Promise<unknown>;

/** Dispositivo de entrada tal como lo devuelve `enumerateDevices()`. */
type DispositivoDeEntrada = { kind?: string; deviceId?: string; label?: string };

/** Parte de la API de medios de la web que este módulo usa. */
type MediaDevicesDeWeb = {
  getUserMedia?: PeticionDeCamara;
  enumerateDevices?: () => Promise<readonly DispositivoDeEntrada[]>;
};

/**
 * Indicios de que la cámara es la de un teléfono o una capturadora externa.
 *
 * Las etiquetas de los dispositivos las escribe el sistema operativo y no hay un vocabulario
 * cerrado: un teléfono aparece con su marca o con el nombre de la app que lo expone, y una
 * capturadora USB con el nombre de su chip. Se comparan en minúsculas y sin acentos.
 */
const INDICIOS_DE_TELEFONO = [
  /android/,
  /phone/,
  /pixel/,
  /galaxy/,
  /xiaomi/,
  /moto/,
  /droidcam/,
  /iriun/,
  /\busb\b/,
  /\buvc\b/,
  /cam\s*link/,
];

/**
 * Indicios más débiles de una cámara que no es la integrada.
 *
 * «Webcam» suele acompañar a la cámara de la computadora, así que gana a un nombre sin indicios
 * pero pierde contra cualquier indicio de teléfono.
 */
const INDICIOS_DE_CAMARA_EXTERNA = [/webcam/];

/** Identificador de dispositivo que informa el navegador, si llega con forma `(1bcf:2c99)`. */
const IDENTIFICADOR_DEL_BUS = /\s*\([0-9a-z]{4}:[0-9a-z]{4}\)\s*$/i;

/**
 * Parche de `getUserMedia` que está puesto, con la función original del navegador.
 *
 * Se guarda la original de verdad y no la que había al instalar: si se instalan dos parches sin
 * soltar el primero —cambiar de cámara dos veces seguidas—, soltar el último tiene que devolver el
 * navegador a su forma original y no dejar puesto el parche de la cámara anterior.
 */
let parcheDeCamara: {
  media: MediaDevicesDeWeb;
  original: PeticionDeCamara;
  parche: PeticionDeCamara;
} | null = null;

/** Cámara que eligió el operador, recordada durante la sesión de la app. */
let camaraDelOperador: string | null = null;

/**
 * Normaliza una etiqueta de dispositivo para compararla.
 *
 * @param etiqueta - Etiqueta tal como la informa el sistema operativo.
 * @returns La etiqueta en minúsculas, sin acentos y con espacios simples.
 */
export function normalizarEtiqueta(etiqueta: string): string {
  return etiqueta
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Puntúa cuánto sugiere una etiqueta que la cámara es la del teléfono.
 *
 * @param etiqueta - Etiqueta del dispositivo.
 * @returns `2` si nombra un teléfono o una capturadora, `1` si solo dice «webcam», `0` si no dice nada.
 */
function puntajeDeEtiqueta(etiqueta: string): number {
  const normalizada = normalizarEtiqueta(etiqueta);

  if (INDICIOS_DE_TELEFONO.some((indicio) => indicio.test(normalizada))) {
    return 2;
  }

  if (INDICIOS_DE_CAMARA_EXTERNA.some((indicio) => indicio.test(normalizada))) {
    return 1;
  }

  return 0;
}

/**
 * Indica si una etiqueta parece la cámara de un teléfono expuesta a la computadora.
 *
 * @param etiqueta - Etiqueta del dispositivo.
 * @returns `true` si la etiqueta nombra un teléfono, una capturadora USB o una webcam externa.
 */
export function pareceCamaraDeTelefono(etiqueta: string): boolean {
  return puntajeDeEtiqueta(etiqueta) > 0;
}

/**
 * Indica si hay algo que elegir.
 *
 * @param camaras - Cámaras disponibles.
 * @returns `true` cuando hay más de una cámara y el operador puede cambiar.
 */
export function ofreceSelector(camaras: readonly CamaraDisponible[]): boolean {
  return camaras.length > 1;
}

/**
 * Guarda la cámara que eligió el operador para reutilizarla en la próxima visita a la pantalla.
 *
 * @param id - `deviceId` elegido, o `null` para volver a la cámara del sistema.
 */
export function recordarCamara(id: string | null | undefined): void {
  camaraDelOperador = typeof id === 'string' && id.length > 0 ? id : null;
}

/**
 * Devuelve la cámara recordada, si el operador ya eligió una.
 *
 * @returns El `deviceId` recordado, o `null` cuando nunca se eligió.
 */
export function camaraRecordada(): string | null {
  return camaraDelOperador;
}

/** Olvida la elección guardada; lo usan las pruebas para partir de cero. */
export function olvidarCamara(): void {
  camaraDelOperador = null;
}

/**
 * Decide qué cámara pedir.
 *
 * Con una sola cámara no se fija nada: la abre el sistema, como antes. Con varias, manda la
 * elección del operador mientras siga conectada; si no eligió, gana la etiqueta que sugiere un
 * teléfono, y si ninguna sugiere nada se mantiene la cámara del sistema, que es la de la
 * computadora. Las cámaras que ya fallaron al arrancar no se vuelven a intentar.
 *
 * @param camaras - Cámaras disponibles.
 * @param opciones - Elección explícita y cámaras ya descartadas; por defecto, la elección recordada.
 * @param opciones.preferida - `deviceId` que el operador eligió, o `null` para no preferir ninguno.
 * @param opciones.descartadas - Cámaras que ya fallaron al arrancar y no se reintentan.
 * @returns La cámara a pedir y el motivo de la decisión.
 */
export function resolverCamara(
  camaras: readonly CamaraDisponible[],
  opciones: { preferida?: string | null; descartadas?: readonly string[] } = {},
): EleccionCamara {
  if (camaras.length <= 1) {
    return { id: null, motivo: 'sistema' };
  }

  const descartadas = new Set(opciones.descartadas ?? []);
  const disponibles = camaras.filter((camara) => !descartadas.has(camara.id));
  const preferida = opciones.preferida === undefined ? camaraDelOperador : opciones.preferida;

  if (preferida !== null && disponibles.some((camara) => camara.id === preferida)) {
    return { id: preferida, motivo: 'preferida' };
  }

  const conIndicio = disponibles
    .map((camara, indice) => ({ camara, indice, puntaje: puntajeDeEtiqueta(camara.etiqueta) }))
    .filter((candidata) => candidata.puntaje > 0)
    .sort((una, otra) => otra.puntaje - una.puntaje || una.indice - otra.indice)[0];

  if (conIndicio) {
    return { id: conIndicio.camara.id, motivo: 'telefono' };
  }

  return { id: null, motivo: descartadas.size > 0 ? 'respaldo' : 'sistema' };
}

/**
 * Nombra una cámara para el selector.
 *
 * @param camara - Cámara a nombrar.
 * @param indice - Lugar de la cámara en la lista, para las que llegan sin etiqueta.
 * @returns La etiqueta sin el identificador del bus, o «Cámara N» si no hay etiqueta.
 */
export function nombreDeCamara(camara: CamaraDisponible, indice = 0): string {
  const limpia = camara.etiqueta.replace(/\s+/g, ' ').trim();

  if (limpia.length === 0) {
    return `Cámara ${indice + 1}`;
  }

  return limpia.replace(IDENTIFICADOR_DEL_BUS, '');
}

/**
 * Lee la API de medios del navegador.
 *
 * @returns La API, o `null` en el teléfono nativo y en los navegadores que no la exponen.
 */
function apiDeCamaras(): MediaDevicesDeWeb | null {
  if (typeof navigator === 'undefined') {
    return null;
  }

  const media = (navigator as { mediaDevices?: MediaDevicesDeWeb }).mediaDevices;

  return media ?? null;
}

/**
 * Describe el navegador en el que corre la pantalla.
 *
 * @returns Si es la web, si el contexto es seguro y la API de medios disponible.
 */
export function entornoDeCamaras(): EntornoDeCamaras {
  const esWeb = typeof document !== 'undefined';
  const contextoSeguro = typeof window !== 'undefined' && window.isSecureContext === true;

  return { esWeb, contextoSeguro, mediaDevices: esWeb ? apiDeCamaras() : null };
}

/**
 * Mira qué cámaras ofrece el navegador, sin pedir ninguna.
 *
 * Cada motivo es distinto porque la salida del operador también lo es: no es lo mismo abrir el
 * panel por `http` que tener la computadora sin cámara enchufada.
 *
 * @param entorno - Entorno a inspeccionar; por defecto, el del navegador actual.
 * @returns Las cámaras enumeradas o el motivo por el que no hay ninguna.
 */
export async function detectarCamaras(
  entorno: EntornoDeCamaras = entornoDeCamaras(),
): Promise<EstadoCamaras> {
  if (!entorno.esWeb) {
    return { tipo: 'sin_camara', motivo: 'nativo' };
  }

  if (!entorno.contextoSeguro) {
    return { tipo: 'sin_camara', motivo: 'sin_contexto_seguro' };
  }

  const media = entorno.mediaDevices;

  if (!media || typeof media.getUserMedia !== 'function') {
    return { tipo: 'sin_camara', motivo: 'sin_api' };
  }

  if (typeof media.enumerateDevices !== 'function') {
    return { tipo: 'sin_camara', motivo: 'sin_api' };
  }

  let dispositivos: readonly DispositivoDeEntrada[];

  try {
    dispositivos = await media.enumerateDevices();
  } catch {
    return { tipo: 'sin_camara', motivo: 'sin_lista' };
  }

  const camaras = dispositivos
    .filter((dispositivo) => dispositivo.kind === 'videoinput')
    .map((dispositivo, indice) => ({
      id:
        typeof dispositivo.deviceId === 'string' && dispositivo.deviceId.length > 0
          ? dispositivo.deviceId
          : `camara-${indice + 1}`,
      etiqueta: dispositivo.label ?? '',
    }));

  if (camaras.length === 0) {
    return { tipo: 'sin_camara', motivo: 'sin_dispositivos' };
  }

  return { tipo: 'camaras', camaras };
}

/**
 * Acota una petición de cámara al dispositivo elegido.
 *
 * `expo-camera` no expone el `deviceId` en la web y pide la cámara por lado de la cara, así que la
 * elección se aplica donde el navegador la entiende: en las restricciones de la petición. Un
 * dispositivo puntual no necesita el lado de la cara, así que esa restricción se retira para no
 * chocar con ella.
 *
 * @param restricciones - Restricciones originales de la petición.
 * @param id - `deviceId` que se quiere abrir.
 * @returns Las restricciones con el dispositivo fijo, o las mismas si ya nombraban uno.
 */
export function conDispositivo(
  restricciones: RestriccionesDeCamara | undefined,
  id: string,
): RestriccionesDeCamara {
  const base = restricciones ?? {};
  const video = base.video;

  if (video === null || video === undefined || typeof video !== 'object') {
    return { ...base, video: { deviceId: { exact: id } } };
  }

  if ('deviceId' in video) {
    return base;
  }

  const { facingMode: _lado, ...resto } = video as Record<string, unknown>;

  return { ...base, video: { ...resto, deviceId: { exact: id } } };
}

/**
 * Pide al navegador el dispositivo elegido mientras la pantalla esté abierta.
 *
 * La restricción se instala sobre `getUserMedia` porque `expo-camera` no acepta un `deviceId` en
 * la web: así la cámara que arranca es la elegida sin tocar el lector de pases. Con `null` no se
 * toca nada y el navegador sigue abriendo su cámara por defecto. Soltar devuelve el navegador a su
 * forma original, incluso si se instaló otro parche encima sin soltar el anterior.
 *
 * @param id - `deviceId` a abrir, o `null` para no fijar ninguno.
 * @returns La función que devuelve `getUserMedia` a su forma original.
 */
export function fijarCamaraEnElNavegador(id: string | null): () => void {
  const media = apiDeCamaras();
  const anterior = media?.getUserMedia;

  if (!media || typeof anterior !== 'function' || !id) {
    return () => {};
  }

  const original = parcheDeCamara?.media === media ? parcheDeCamara.original : anterior;
  const conCamaraFija: PeticionDeCamara = (restricciones) =>
    anterior.call(media, conDispositivo(restricciones, id));

  media.getUserMedia = conCamaraFija;
  parcheDeCamara = { media, original, parche: conCamaraFija };

  return () => {
    media.getUserMedia = original;

    if (parcheDeCamara?.parche === conCamaraFija) {
      parcheDeCamara = null;
    }
  };
}
