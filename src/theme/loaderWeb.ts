import { colors } from './colors';

/** Marca del estilo ya inyectado, para no duplicarlo. */
const ID = 'innova-lobulos-espera';

/**
 * Atributo que react-native-web escribe en la vista del indicador.
 *
 * La pantalla de espera marca esa vista con `dataSet={{ indicadorCarga: 'true' }}`; las reglas de
 * acá la alcanzan por ese atributo, así que el nombre tiene que ser el mismo en los dos archivos.
 */
const INDICADOR = "[data-indicador-carga='true']";

/**
 * Indicador de espera de tres lóbulos con los tokens del sistema.
 *
 * Vive acá y no en `+html.tsx` por la misma razón que el estilo del scroll y el del foco: el
 * proyecto exporta como SPA, así que ese archivo nunca llega al navegador. Se inyecta una vez al
 * arrancar y dibuja la animación que react-native no puede expresar con estilos: los lóbulos son
 * tres degradados radiales sobre las losetas de fondo, y el ciclo mueve las losetas para que la
 * figura parezca girar. En nativo la misma forma la dibuja el componente con vistas animadas.
 *
 * La loseta mide 50.5% de ancho por 220% de alto: apenas más de media caja para que las tres no
 * dejen costura, y más alta que la caja para que el tamaño del lóbulo salga del ancho. Con una
 * loseta tan alta, las posiciones `top` y `bottom` dejan el lóbulo casi fuera del anillo redondo
 * —la espera se vería vacía a mitad de camino—, así que el recorrido se acota a 25%/75% del alto:
 * los lóbulos entran y salen del anillo sin desaparecer. El acento sale de `colors.accent` y la
 * pista atenuada la dibuja el componente con `colors.surfaceRaised`: los dos colores que el
 * indicador original fijaba a mano, un azul de acento y un gris de pista.
 */
const CSS = `
${INDICADOR} {
  animation: l9 2s infinite linear;
  background-image:
    radial-gradient(circle closest-side, ${colors.accent} 79.5%, transparent 80%),
    radial-gradient(circle closest-side, ${colors.accent} 79.5%, transparent 80%),
    radial-gradient(circle closest-side, ${colors.accent} 79.5%, transparent 80%);
  background-position: -100% 25%, 0% 75%, 100% 25%;
  background-repeat: no-repeat;
  background-size: 50.5% 220%;
}

@keyframes l9 {
  to {
    background-position: -100% 75%, 0% 25%, 100% 75%;
  }
}

/*
 * Con menos movimiento el giro se detiene, pero la espera no puede quedar vacía: los tres lóbulos
 * se quedan quietos y a la vista sobre la pista, que es lo que sostiene el estado ocupado que ya
 * anuncian el rol de progreso y la marca de ocupado.
 */
@media (prefers-reduced-motion: reduce) {
  ${INDICADOR} {
    animation: none;
    background-position: -100% 25%, 0% 50%, 100% 75%;
  }
}
`;

/** Inyecta el estilo una sola vez; no hace nada fuera del navegador. */
export function aplicarEstiloDeLoader(): void {
  if (typeof document === 'undefined' || document.getElementById(ID)) {
    return;
  }

  const estilo = document.createElement('style');
  estilo.id = ID;
  estilo.textContent = CSS;
  document.head.appendChild(estilo);
}
