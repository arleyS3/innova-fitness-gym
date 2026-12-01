import { colors } from './colors';

/** Marca del estilo ya inyectado, para no duplicarlo. */
const ID = 'innova-foco-campos';

/**
 * Anillo de foco de los campos, con los tokens del sistema.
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
