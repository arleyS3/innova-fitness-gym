# Innova Fitness — Design System

## Propósito

Este documento define reglas reutilizables para construir y mantener la interfaz móvil de Innova Fitness. Debe consultarse antes de crear o modificar componentes visuales. El archivo de diseño de Figma es la referencia visual principal: [Innova Fitness GYM en Figma](https://www.figma.com/design/jXgAvO8m5PXVKDm6MihA5d/Innova-Fitness-GYM).

Este documento describe fundamentos y componentes generales. Si una implementación nueva requiere una decisión que no está cubierta aquí, conservar los tokens existentes y documentar la nueva decisión antes de extender el sistema.

## Dirección visual

- Interfaz móvil de tema oscuro inspirada en la marca de Innova Fitness y en la iluminación azul y violeta del gimnasio.
- Usar fondos oscuros para mantener la identidad; separar el contenido con superficies y bordes, no con exceso de sombras o degradados.
- Reservar el violeta para acciones principales y el azul cobalto para selecciones y navegación activa.
- Usar el verde para estados positivos y acompañarlo siempre con texto o iconografía que explique el estado.
- Priorizar legibilidad, contraste, jerarquía visual y consistencia entre módulos.
- Mantener los colores de marca como acentos. Evitar aplicar simultáneamente muchos acentos en un mismo grupo de contenido.

## Tokens de color

Usar nombres semánticos en el código; evitar referirse a un color solamente por su valor hexadecimal.

| Token sugerido            | Valor     | Uso                                           |
| ------------------------- | --------- | --------------------------------------------- |
| `background.base`         | `#080A1A` | Fondo principal oscuro.                       |
| `surface.1`               | `#0B0D1D` | Superficie oscura de primer nivel.            |
| `surface.2`               | `#131836` | Tarjetas y contenedores.                      |
| `surface.3`               | `#181A2B` | Superficie elevada alternativa.               |
| `surface.4`               | `#1C1E2F` | Superficie destacada y contraste entre capas. |
| `border.subtle`           | `#27293A` | Contorno sutil sobre fondos oscuros.          |
| `action.primary`          | `#6D11AD` | Botón o acción principal.                     |
| `action.selected`         | `#1A3BFF` | Selección, filtro activo o navegación activa. |
| `feedback.success.deep`   | `#006A34` | Fondo o acento de estado positivo.            |
| `feedback.success`        | `#4DE082` | Indicador positivo principal.                 |
| `feedback.success.bright` | `#5DEF8E` | Acento positivo brillante.                    |
| `content.primary`         | `#FFFFFF` | Texto principal sobre superficies oscuras.    |
| `content.secondary`       | `#E0E1F8` | Texto secundario de alta legibilidad.         |
| `content.tertiary`        | `#C5C5DA` | Descripciones y contenido de apoyo.           |
| `content.muted`           | `#8E8FA3` | Metadatos y etiquetas de menor énfasis.       |
| `accent.support.blue`     | `#BCC2FF` | Acento auxiliar azul claro.                   |
| `accent.support.violet`   | `#E0B6FF` | Acento auxiliar violeta claro.                |

La paleta se basa en la guía visual de Figma. Las asociaciones de color dependen del contexto: no comunicar éxito, selección o error únicamente mediante color. Antes de declarar que una combinación cumple accesibilidad, medir su contraste real, especialmente sobre superficies con opacidad, imágenes o degradados.

## Tipografía

Usar las familias de Figma:

- **Outfit** para títulos, cifras destacadas y acciones.
- **Plus Jakarta Sans** para párrafos, etiquetas, descripciones y contenido de apoyo.

| Estilo    | Familia y peso            | Tamaño | Interlineado |
| --------- | ------------------------- | -----: | -----------: |
| Título    | Outfit SemiBold           |     28 |           34 |
| Subtítulo | Outfit SemiBold           |     18 |           24 |
| Botón     | Outfit SemiBold           |     14 |           18 |
| Cuerpo    | Plus Jakarta Sans Regular |     14 |           21 |
| Etiqueta  | Plus Jakarta Sans Medium  |     12 |           18 |

La escala es una referencia, no una restricción rígida. Figma contiene variaciones para cifras, contenido compacto y jerarquías específicas. Crear o reutilizar tokens tipográficos con nombres semánticos; no definir valores arbitrarios repetidos dentro de cada componente.

Cargar únicamente las variantes necesarias de las familias, incluyendo cuando se requiera Light, Regular, Medium, SemiBold y Bold de Outfit, y Regular, Medium, SemiBold y Bold de Plus Jakarta Sans. En React Native, asignar la familia cargada correspondiente a cada peso; no depender de que `fontWeight` sintetice un archivo de fuente que no se haya cargado.

## Espaciado, radios y distribución

Figma incluye valores de espaciado `2, 4, 6, 8, 10, 12, 15, 16, 18, 20, 24 y 48`. Para nuevas implementaciones, preferir la escala compartida `4, 8, 12, 16, 20, 24 y 48`; reservar `2, 6 y 10` para ajustes compactos. Mantener `15` y `18` solo cuando sea necesario para reproducir un componente existente y evitar crear más valores puntuales.

Radios disponibles en el sistema visual:

- `0`: esquinas cuadradas cuando el componente lo requiera.
- `4`, `8`, `12` y `16`: superficies y controles.
- `9999`: chips, píldoras e indicadores circulares.

Usar alineación consistente y espacio suficiente para separar grupos relacionados. Diseñar con Flexbox y dimensiones adaptables; no fijar anchos de dispositivo salvo que un recurso visual realmente lo exija. Respetar las áreas seguras y permitir que el contenido crezca o se desplace en dispositivos de menor tamaño.

## Componentes y estados

Construir los componentes compartidos a partir de la guía y la biblioteca existente de Figma. Entre los patrones ya establecidos se encuentran:

- Botones principales, secundarios y deshabilitados.
- Filtros con estados normal y seleccionado.
- Campos con etiqueta y contenido de entrada.
- Selectores de fecha.
- Tarjetas que combinan imagen, metadatos, información principal y acción.
- Navegación inferior con estado activo.

Cada control interactivo debe tener estados visibles y consistentes: normal, presionado, enfocado, deshabilitado, cargando y, cuando corresponda, error o éxito. Mantener las mismas reglas de color, forma, tipografía, altura y área táctil en todos los módulos. Priorizar instancias de componentes reutilizables; no copiar y modificar estilos localmente sin una razón documentada.

## Carga y skeletons

Usar skeletons cuando se espere contenido remoto y conservar la forma aproximada del contenido que ocupará el espacio. Esto reduce cambios bruscos de distribución durante la carga.

### Regla para el equipo

**Toda pantalla que cargue contenido remoto por primera vez debe mostrar un skeleton que replique la estructura final, no un spinner centrado ni una pantalla vacía.**

| Situación                                          | Patrón                                              |
| -------------------------------------------------- | --------------------------------------------------- |
| Carga inicial de contenido remoto                  | Skeleton que replica la estructura final            |
| Revalidación con contenido visible                 | Conservar el contenido y mostrar una señal discreta |
| Acción dentro de un botón                          | Indicador de progreso dentro del control            |
| Verificación de sesión sin estructura de contenido | Estado de carga de pantalla completa                |
| Error de carga                                     | Estado de error con acción de reintento             |

- Un skeleton no debe permanecer indefinidamente: si la carga falla, pasar al estado de error con acción de reintento.
- Usar `surface.2` como base y `surface.4` o `border.subtle` como brillo sutil.
- Respetar el radio, ancho, alto y separación del componente final.
- Mostrar skeletons para bloques de contenido; para una acción breve dentro de un botón, usar un indicador de progreso dentro del propio botón.
- Evitar mostrar un skeleton por una demora imperceptible: si el contenido aparece casi inmediatamente, mostrarlo directamente.
- Mantener el efecto de brillo discreto y corto; evitar destellos, resplandores violetas o animaciones que distraigan.
- En React Native, comunicar el estado de carga con `accessibilityState={{ busy: true }}` y `accessibilityLiveRegion="polite"`; ocultar los bloques decorativos con `accessible={false}` y usar un placeholder estático cuando el movimiento reducido esté habilitado.
- Los skeletons son una regla de implementación para la aplicación; se deben crear como componentes reutilizables y no como elementos decorativos específicos de un módulo.

## Estados vacíos, errores y confirmaciones

- Explicar en lenguaje directo qué ocurrió y qué puede hacer la persona.
- Usar icono y texto junto con el color del estado.
- Mantener la acción de recuperación cerca del mensaje cuando exista una acción disponible.
- Diferenciar estado vacío de estado de error; no presentar un error como si no hubiera datos.
- Confirmar las acciones importantes con un mensaje visible y coherente con el sistema visual.

## Iconografía, imágenes y marca

- Usar un conjunto de iconos consistente en estilo, grosor y tamaño.
- Mantener el logo en su proporción y versión aprobadas; no estirarlo ni recolorearlo sin una decisión de marca.
- Usar fotografías que correspondan al ambiente deportivo y a la identidad cromática. Aplicar recortes y superposiciones solo cuando mantengan legibles textos y controles.
- Añadir etiquetas accesibles a iconos que funcionen como controles; ocultar a lectores de pantalla los iconos puramente decorativos.

## Accesibilidad y usabilidad

- Usar WCAG 2.1 AA como referencia de contraste: mínimo 4.5:1 para texto normal y 3:1 para texto grande. Verificar cada combinación real de texto y fondo.
- No depender únicamente del color para expresar estados, selección o disponibilidad.
- Mantener objetivos táctiles cómodos; usar 44–48 unidades lógicas como referencia y evitar controles pequeños demasiado próximos.
- Permitir ampliación del texto cuando sea posible y comprobar que etiquetas, botones y mensajes no se recorten.
- Proporcionar nombres accesibles a controles, orden de lectura coherente y foco visible para navegación con teclado o tecnologías de asistencia.
- Respetar `reduce motion` y no usar animación como única forma de transmitir información.

Estas pautas son criterios de diseño. El uso de una paleta oscura no demuestra por sí mismo que la interfaz cumpla WCAG; se debe validar con mediciones y pruebas de uso.

## Movimiento e interacción

Usar transiciones breves y predecibles para confirmar una acción o mostrar un cambio de estado. Evitar animaciones ornamentales que retrasen tareas. Las transiciones deben mantener el contexto, permitir cancelar cuando corresponda y respetar la configuración de movimiento reducido del dispositivo.

## Implementación en React Native / Expo

- Centralizar los tokens en el tema compartido, por ejemplo `src/theme/colors.ts`, `typography.ts`, `spacing.ts` y `radii.ts`.
- Reutilizar los tokens desde componentes y módulos; no introducir valores hexadecimales o tamaños aislados en estilos de producción.
- Cargar Outfit y Plus Jakarta Sans en el inicio de la aplicación antes de presentar la interfaz para evitar cambios de tipografía durante el arranque.
- Mantener los componentes visuales genéricos en la capa compartida y las variantes propias de una función cerca del módulo que las utiliza.
- Evitar duplicar lógica visual. Si se repite una combinación de estructura, estilo o estado, evaluar si debe convertirse en un componente o token compartido.
- Probar tamaños compactos, ampliación del texto, áreas seguras, estados de carga, error y movimiento reducido.

## Mantenimiento

Cuando Figma cambie, actualizar primero los tokens y componentes que correspondan, después revisar las implementaciones relacionadas y finalmente actualizar este documento. Toda nueva excepción debe incluir una razón clara y evitar convertirse en un valor global sin revisión.
