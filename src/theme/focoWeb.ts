import { colors } from './colors';
import { typography } from './typography';

/** Marca del estilo ya inyectado, para no duplicarlo. */
const ID = 'innova-foco-campos';

/**
 * Anillo de foco de los campos y aspecto de los controles nativos de fecha y hora, con los tokens
 * del sistema.
 *
 * Vive acá y no en `+html.tsx` por la misma razón que el estilo del scroll: el proyecto exporta
 * como SPA, así que ese archivo nunca llega al navegador. Se inyecta una vez al arrancar y
 * reemplaza —no anula— el foco: apaga el outline que el navegador dibuja pegado a la caja del
 * `<input>` y lo redibuja con el azul de acento, separado del campo y con un halo suave.
 *
 * Cuando el borde visible lo dibuja un contenedor, el input interno es transparente y sin borde:
 * ahí el anillo va sobre el contenedor marcado con `data-campo-foco` para que siga su radio.
 * El foco nunca pinta el borde del campo: ese canal comunica el estado de error.
 *
 * El cuerpo desplazable de un diálogo es un puerto de scroll —recorta lo que se sale de su caja—
 * y el relleno del diálogo vive en su contenido, no en el puerto. Ahí el anillo de afuera se corta
 * arriba y abajo apenas el formulario se desplaza, así que el campo marcado con
 * `data-foco-en-scroll-modal` dibuja el anillo hacia adentro. Sólo cambia adentro de ese cuerpo:
 * el resto de los campos de la aplicación conserva el anillo separado del campo.
 *
 * El cursor de inserción se pinta aparte: con `color-scheme: dark` el navegador usa el color del
 * texto de cada campo, y los que no lo declaran heredan uno oscuro sobre fondo oscuro —el cursor
 * se escribe pero no se ve—. La regla sólo fija `caret-color` con el token de texto del sistema;
 * no toca `color`, porque hay campos que a propósito usan otro (deshabilitado, atenuado, error).
 * Tampoco excluye `:disabled`: un campo deshabilitado no recibe foco ni dibuja cursor, y
 * `caret-color` no participa del color del texto, así que no hay legibilidad que forzar.
 */
const CSS = `
input,
textarea {
  caret-color: ${colors.text};
}

input:focus,
textarea:focus {
  outline: none;
}

input:focus-visible,
textarea:focus-visible {
  outline: 2px solid ${colors.accent};
  outline-offset: 2px;
  box-shadow: 0 0 0 4px ${colors.selectionGlow};
}

[data-campo-foco="true"]:focus-within {
  outline: 2px solid ${colors.accent};
  outline-offset: 2px;
  box-shadow: 0 0 0 4px ${colors.selectionGlow};
}

[data-campo-foco="true"] input:focus,
[data-campo-foco="true"] textarea:focus {
  box-shadow: none;
  outline: none;
}

/*
 * El foco adentro del cuerpo desplazable de un diálogo.
 *
 * El puerto del ScrollView recorta por diseño; el anillo de 2 px con 2 px de separación se pinta
 * por fuera de la caja del campo y ahí queda cortado arriba y abajo. Adentro de un cuerpo marcado
 * con data-foco-en-scroll-modal no se inventa un anillo nuevo: se reusa el del sistema y se corre
 * hacia adentro con outline-offset negativo, y el halo pasa a ser una sombra interna. Así el foco
 * no depende del espacio de afuera y el scroll no lo puede recortar. El campo conserva relleno,
 * radio, borde y el borde de error; fuera de estos cuerpos el foco sigue exactamente igual.
 */
[data-foco-en-scroll-modal="true"] input:focus-visible,
[data-foco-en-scroll-modal="true"] textarea:focus-visible {
  outline-offset: -2px;
  box-shadow: inset 0 0 0 4px ${colors.selectionGlow};
}

[data-foco-en-scroll-modal="true"] [data-campo-foco="true"]:focus-within {
  outline-offset: -2px;
  box-shadow: inset 0 0 0 4px ${colors.selectionGlow};
}

[data-foco-en-scroll-modal="true"] [data-campo-foco="true"] input:focus,
[data-foco-en-scroll-modal="true"] [data-campo-foco="true"] textarea:focus {
  box-shadow: none;
  outline: none;
}

/*
 * El control nativo de fecha y de hora.
 *
 * CampoFecha dibuja la caja en su contenedor —superficie, borde, radio y medidas de Campo— y deja
 * adentro un input transparente y sin borde, con la clase campo-nativo: así el campo se ve igual
 * que cualquier otro del sistema. Lo que el navegador pinta *dentro* de ese control se pinta acá.
 *
 * El panel desplegable del calendario y el de las horas los dibuja el navegador fuera del
 * documento, con su propia tipografía y sus propios colores: no son estilizables y no se intenta
 * estilizarlos. Lo único que decide que ese panel salga oscuro es color-scheme: dark en el campo.
 */
.campo-nativo {
  background: transparent;
  border: 0;
  box-sizing: border-box;
  color: ${colors.text};
  color-scheme: dark;
  font-family: ${typography.body.fontFamily};
  font-size: ${typography.body.fontSize}px;
  line-height: ${typography.body.lineHeight}px;
  margin: 0;
  padding: 0;
  width: 100%;
}

input[type='date'],
input[type='time'] {
  min-height: 22px;
}

/*
 * El botón que abre el calendario o la lista de horas es un ícono que dibuja el navegador. Con
 * color-scheme: dark —que ya declara .campo-nativo— el navegador entrega ese indicador claro, así
 * que acá no se invierte: un filter: invert(1) lo devolvería negro sobre esta superficie oscura y
 * lo haría desaparecer. Basta con dejarlo translúcido para que acompañe al texto en vez de competir
 * con él; al pasar el cursor se vuelve opaco.
 */
input[type='date']::-webkit-calendar-picker-indicator,
input[type='time']::-webkit-calendar-picker-indicator {
  cursor: pointer;
  opacity: 0.75;
}

input[type='date']::-webkit-calendar-picker-indicator:hover,
input[type='time']::-webkit-calendar-picker-indicator:hover {
  opacity: 1;
}

/*
 * Los segmentos del valor (dd/mm/aaaa y hh:mm) son los que se leen y se editan: heredan el color de
 * texto del tema, porque el gris claro del navegador se pierde sobre esta superficie.
 */
input[type='date']::-webkit-datetime-edit,
input[type='time']::-webkit-datetime-edit,
input[type='date']::-webkit-datetime-edit-fields-wrapper,
input[type='time']::-webkit-datetime-edit-fields-wrapper,
input[type='date']::-webkit-datetime-edit-text,
input[type='time']::-webkit-datetime-edit-text,
input[type='date']::-webkit-datetime-edit-day-field,
input[type='date']::-webkit-datetime-edit-month-field,
input[type='date']::-webkit-datetime-edit-year-field,
input[type='time']::-webkit-datetime-edit-hour-field,
input[type='time']::-webkit-datetime-edit-minute-field {
  color: ${colors.text};
}
`;

/** Inyecta el estilo una sola vez; no hace nada fuera del navegador. */
export function aplicarEstiloDeFoco(): void {
  if (typeof document === 'undefined' || document.getElementById(ID)) {
    return;
  }

  const estilo = document.createElement('style');
  estilo.id = ID;
  estilo.textContent = CSS;
  document.head.appendChild(estilo);
}

declare module 'react-native' {
  /**
   * Atributos `data-*` que react-native-web reenvía al DOM.
   *
   * Los tipos de react-native no declaran `dataSet`, pero el runtime de web sí lo traduce y lo
   * escribe en el elemento. Se declara acá para marcar los contenedores de campo sin escapes de
   * tipo en cada pantalla.
   */
  interface ViewProps {
    dataSet?: Record<string, string>;
  }
}
