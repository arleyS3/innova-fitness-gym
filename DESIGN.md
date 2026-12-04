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

La guía visual de Figma presenta **15 valores cromáticos de referencia**, organizados por función de interfaz. Usar nombres semánticos en el código para expresar el propósito del color, en lugar de describirlo solo por su valor hexadecimal.

| Token semántico          | Valor     | Uso indicado por el sistema visual   |
| ------------------------ | --------- | ------------------------------------ |
| `action.primary`         | `#6D11AD` | Acción principal.                    |
| `action.selected`        | `#1A3BFF` | Selección y navegación activa.       |
| `feedback.success`       | `#4DE082` | Indicador de éxito.                  |
| `background.base`        | `#080A1A` | Fondo base del tema oscuro.          |
| `content.primary`        | `#E0E1F8` | Texto principal.                     |
| `surface.1`              | `#0B0D1D` | Superficie 01.                       |
| `surface.2`              | `#131836` | Superficie 02.                       |
| `surface.3`              | `#1C1E2F` | Superficie 03.                       |
| `surface.4`              | `#181A2B` | Superficie 04.                       |
| `content.secondary`      | `#C5C5DA` | Texto secundario.                    |
| `content.muted`          | `#8E8FA3` | Neutro y contenido de menor énfasis. |
| `accent.support.blue`    | `#BCC2FF` | Apoyo azul.                          |
| `accent.support.violet`  | `#E0B6FF` | Apoyo violeta.                       |
| `feedback.success.deep`  | `#006A34` | Éxito profundo.                      |
| `feedback.success.light` | `#5DEF8E` | Éxito claro.                         |

El frame de Perfil (`28:1131`) usa dos veladuras de superficie: `surfaceGlass` (superficie 03 al 70 %) en las píldoras y `surfaceBar` (superficie 02 al 75 %) en las filas de opciones, además de `successChip` (éxito profundo al 60 %) en la insignia de estado. Son los mismos colores de la paleta con opacidad, no valores nuevos.

Figma también utiliza `#27293A` en divisores. El token `divider` del repo usa ese valor y queda separado de los 15 colores de la paleta. El relleno global `#FFFFFF` de Figma se representa con el token `surfaceLight`, reservado para superficies claras como la tarjeta del pase QR. Reservarlo para separadores decorativos; si un borde es necesario para reconocer un control o estado, usar una señal con contraste suficiente o acompañarlo con otra señal visual. La paleta no define un color semántico de error: `#FF6B6B` es una extensión del repo para mensajes de error sobre superficies oscuras. No usarlo como token oficial de Figma.

La intención de los colores depende del contexto. No comunicar éxito, selección, error ni disponibilidad solo con color. El azul `#1A3BFF` no debe usarse como texto pequeño o único indicador sobre fondos oscuros; para estados activos, incluir una señal adicional y texto legible. Medir el contraste de cada combinación final, también sobre superficies con opacidad, imágenes o degradados.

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

La página de Design System de Figma muestra estos valores de referencia de espaciado: `4, 8, 12, 16, 24 y 32 px`. El tema del repo conserva además `48 px` como extensión para separaciones amplias.

- Márgenes móviles: `24 px`.
- Padding de tarjetas: `16 o 24 px`.
- Grid: `8 columnas`, con un gap de `16 px`.
- Radio de tarjetas: entre `12 y 20 px`.

Usar estos valores como referencia del sistema visual. Para reproducir un componente existente, conservar sus dimensiones observadas y evitar agregar valores globales sin una razón documentada.

Diseñar con Flexbox y dimensiones adaptables. Evitar anchos de dispositivo fijos salvo que un recurso visual lo requiera, respetar las áreas seguras y permitir que el contenido crezca o se desplace en pantallas compactas.

## Componentes y estados

La biblioteca de Figma establece estos patrones:

- **Botones:** principal, secundario y deshabilitado. El átomo `Boton` acepta un icono opcional que dibuja a la izquierda del texto con el trazo de 18 px y 1.8 de `BotonIcono` y el color del texto de la variante; las acciones destructivas o ambiguas usan texto **con** icono, nunca el icono solo.
- **Campos de formulario:** etiqueta visible, estado predeterminado y estado de error con un mensaje concreto.
- **Filtros temporales:** estados normal y seleccionado; permitir una sola selección por grupo.
- **Select:** estados predeterminado y deshabilitado.
- **Checkbox:** estados sin marcar y marcado.
- **Selector de fechas:** reutilizar el componente de la biblioteca cuando el flujo permita filtrar por fecha. Cuando lo que se pide es el valor (no filtrar), se usa `CampoFecha`: un `<input type="date">` o `type="time">` del navegador en la web, y el formato local escrito a mano en el móvil. Su aspecto sale de la hoja inyectada (`src/theme/focoWeb.ts`, clase `campo-nativo`), no de estilos inline: la caja la dibuja el contenedor, con la superficie, el borde y el radio de los demás campos, y el foco reusa el anillo del sistema. Los segmentos del valor y el botón que abre el calendario sí se pintan con los tokens; el panel desplegable del calendario y el de las horas los dibuja el navegador y **no** son estilizables: sólo se documenta que existen.
- **Tarjeta de clase:** agrupar nombre y nivel, fecha y horario, cupos disponibles y acción de reserva. No ocultar datos esenciales detrás de iconos.
- **Acción de fila:** `BotonIcono` (`src/components/atoms/BotonIcono.tsx`) dibuja una acción repetida de lista o tabla como icono de 44 × 44 y, en web, nombra la acción y su objeto en un tooltip de una línea («Borrar el pesaje del 08/01») al pasar el cursor o al enfocar con el teclado; la etiqueta accesible usa esas mismas palabras. En móvil no hay cursor: las palabras viven en la etiqueta accesible.
- **Acciones con icono:** el icono es la forma preferida para las acciones compactas y de fila, también las destructivas: repetir la palabra en cada fila agrega ruido y quita ancho a los datos. Toda acción que queda sólo en icono lleva un tooltip que nombra la acción y su objeto («Borrar el pesaje del 08/01») y un nombre accesible con esas mismas palabras; un icono sin tooltip es un defecto, no una decisión de estilo. Una acción destructiva, aunque sea icono, conserva su confirmación textual antes de ejecutarse: el tooltip explica, la confirmación dice la consecuencia. El tooltip es una ayuda de la web (cursor y foco del teclado); en táctil las palabras van en el nombre accesible.
- **Diálogos:** `ModalDialogo` (`src/components/organisms/ModalDialogo.tsx`) reemplaza los `Alert` del sistema para confirmaciones y avisos. Usa `Modal` de React Native con fondo `rgba(8, 10, 26, 0.72)`, tarjeta `surfaceRaised` de radio 20 y padding 24, título Outfit SemiBold 20, mensaje Plus Jakarta Sans 14 y acciones con el átomo `Boton` (principal y secundario, 52 px de alto). El tono (`neutral`, `exito`, `error`) sólo cambia el halo del ícono; nunca comunica estado sin texto. `useMensajeModal` + `AvisoModal` cubren el aviso de una sola acción.
- **Avisos flotantes:** `AvisoFlotante` (`src/components/organisms/AvisoFlotante.tsx`) confirma el resultado de una acción que ya terminó. Exporta `ProveedorAvisos` (la cola de avisos), `useAvisos()` (la función `avisar({ tono, mensaje, detalle? })`) y `AvisosFlotantes` (la capa dibujada). El proveedor se monta una sola vez en `src/providers/AppProviders.tsx`, así el aviso sobrevive a la navegación entre pantallas del panel en vez de remontarse en cada una. Los avisos se apilan arriba a la derecha, encima del contenido y con `pointerEvents="box-none"`: no mueven el layout ni bloquean la interfaz. Se guardan hasta 3 y el cuarto descarta el más viejo. La tarjeta usa `surfaceRaised`, radio `lg` y borde `divider`; el tono (`exito`, `error`, `info`) sólo cambia el ícono y su halo (`successBright`/`successVeil`, `danger`/`dangerVeil`, `supportBlue`/`selectionLine`) y siempre hay texto con el resultado. Se cierra solo a los 4 s (6 s en error) y también con el botón de cerrar de 44 × 44. **Regla de las pantallas:** el error de validación de un campo se queda inline, donde está hoy; al aviso flotante sólo pasan el resultado de la acción y el error de la mutación.
- **Navegación inferior:** cuatro destinos estables (Inicio, Clases, Progreso y Perfil), con el estado activo reconocible.

En el repo, las piezas compartidas se ubican en `src/components/atoms/`, `src/components/molecules/` y `src/components/organisms/`. El botón, el campo con etiqueta, el filtro temporal, el selector de fecha y la tarjeta de clase son patrones reutilizables; Expo Router implementa la navegación inferior.

Figma recomienda un objetivo táctil mínimo de `44 × 44 px`. Mantener reglas consistentes de color, forma, tipografía y estado. Para otros controles, muestra estados claros: normal, presionado/activo, enfocado/error y deshabilitado. Cuando una decisión visual no esté especificada, documentar la extensión antes de replicarla en otros módulos.

## Organización atómica

El sistema se organiza en tres capas compartidas más los componentes propios de cada
característica. La regla es simple: **si la misma estructura visual aparece en dos
características, se promueve a la capa compartida**; si sólo existe en una, se queda
en `features/<feature>/components/`.

| Capa       | Ubicación                   | Qué vive ahí                                                | Ejemplos                                                     |
| ---------- | --------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------ |
| Átomos     | `src/components/atoms/`     | Piezas sin lógica de negocio, con variantes y estados       | `Boton`, `Etiqueta`, `CajaIcono`, `FiltroTemporal`           |
| Moléculas  | `src/components/molecules/` | Combinaciones de átomos con una responsabilidad de interfaz | `CampoConEtiqueta`, `CampoFecha`, `SelectorFecha`            |
| Organismos | `src/components/organisms/` | Bloques de pantalla reutilizables entre rutas               | `EncabezadoPrincipal`, `EncabezadoConectado`, `ModalDialogo` |
| Feature    | `features/*/components/`    | Componentes con datos y reglas de esa característica        | `TarjetaSesionClase`, `TarjetaReserva`, `PillTendencia`      |

### Inventario de piezas compartidas

- **Átomos**: `Boton` (primario/secundario, carga y deshabilitado), `BotonIcono` (acción de fila con icono y tooltip en web), `Etiqueta` (píldoras de estado y metadatos con cinco tonos), `CajaIcono` (ícono en caja redondeada), `FiltroTemporal` (píldora seleccionable de una sola opción).
- **Moléculas**: `CampoConEtiqueta` (campo con etiqueta visible y error), `CampoFecha` (la única forma de pedir una fecha o una hora: `tipo="fecha"` por defecto y `tipo="hora"` para pedir `HH:MM`; en la web el navegador abre su calendario con `type="date"` o su lista de horas con `type="time"` porque ahí elegir con el mouse es mejor que tipearlo, y su aspecto vive en la hoja que se inyecta en `src/theme/focoWeb.ts`; en el móvil nativo, donde esos selectores no existen, el campo escribe `DD/MM/AAAA` o `HH:MM` con el separador puesto solo y devuelve el valor al formulario), `SelectorFecha` (navega el periodo visible del calendario —anterior, siguiente—; no pide una fecha).
- **Organismos**: `EncabezadoPrincipal` (tope de las pestañas), `EncabezadoConectado` (el mismo tope con sesión, avatar y novedades resueltos), `ModalDialogo` (avisos y confirmaciones), `AvisoFlotante` (aviso flotante de resultados: proveedor, hook y capa apilada arriba a la derecha).

### Cuándo crear y cuándo no

- Un componente se promueve cuando **el mismo patrón visual** ya existe en dos características distintas; no por parecido superficial.
- Los componentes de una feature pueden ser grandes: `TarjetaReserva` y `TarjetaSesionClase` mezclan portada, metadatos y acciones porque representan una tarjeta completa del producto.
- No se agregan carpetas ni capas vacías: primero aparece la necesidad, después la carpeta.
- Los componentes compartidos **no** consultan datos ni conocen Supabase; reciben props y emiten callbacks. La conexión con datos vive en `hooks/` o en un organismo conectado como `EncabezadoConectado`.
- Un componente sin consumidores se elimina en el mismo cambio que lo deja sin uso.

### Deuda identificada

- **Encabezados de pantalla**: seis rutas dibujan su propio tope con volver, título y acción opcional (`PantallaDetalleSesion`, `PantallaReservaConfirmada`, `PantallaReservas`, `PantallaAccesoQR`, `PantallaRegistro`, `PantallaRecuperarContrasena`). Deben converger en un `EncabezadoPantalla` con variantes de superficie.
- **Píldoras (resuelto)**: las diez píldoras dibujadas a mano ya usan `Etiqueta`. El átomo acepta `estilo`, `estiloTexto`, `tamanoIcono`, `colorFondo`, `colorTexto` y `transformarTexto` para reproducir cada variante del frame sin mover un píxel; el esqueleto (forma, fila, ícono, tono por defecto) queda compartido.
- **Filas de dato**: el patrón ícono + etiqueta + valor se repite en detalle de clase, reserva y confirmación; el siguiente paso es una molécula `FilaInfo`.
- **Tarjetas grandes**: `TarjetaReserva` (767 líneas) y `TarjetaSesionClase` (386) concentran portada, insignias, acciones y estilos; conviene partirlas en subcomponentes cuando vuelvan a cambiar.

## Carga y skeletons

La página de Design System de Figma **no muestra un componente visual de skeleton**. Las reglas de esta sección son una convención de implementación del repo; no describirlas como un patrón diseñado en Figma. Al conectar cada pantalla a datos reales, definir y revisar la forma del skeleton junto con los demás estados de esa pantalla.

- Para la carga inicial, conservar la estructura aproximada del contenido final.
- Para revalidar datos visibles, conservar el contenido y mostrar una señal discreta.
- Para una acción breve, usar un indicador de progreso dentro del botón.
- Si la carga falla, mostrar un estado de error con una acción de reintento.
- Usar superficies del tema, respetar el radio y las dimensiones del componente final, y evitar brillos que distraigan.
- En React Native, comunicar la carga con `accessibilityState={{ busy: true }}` y `accessibilityLiveRegion="polite"`; ocultar bloques decorativos con `accessible={false}` y preferir un placeholder estático con movimiento reducido.

## Estados vacíos, errores y confirmaciones

- Explicar en lenguaje directo qué ocurrió y qué puede hacer la persona.
- Usar icono y texto junto con el color del estado.
- Mantener la acción de recuperación cerca del mensaje cuando exista una acción disponible.
- Diferenciar estado vacío de estado de error; no presentar un error como si no hubiera datos.
- Confirmar las acciones importantes con un mensaje visible y coherente con el sistema visual.
- La confirmación de una acción que ya terminó usa el aviso flotante (`useAvisos`): texto directo con el resultado y su objeto («Clase «Spinning» creada», «Sesión cancelada», «Rol «Recepción» eliminado») y, en error, qué falló y qué puede hacer la persona. El aviso se anuncia con `accessibilityLiveRegion="polite"` —`accessibilityRole="alert"` cuando es error—, se cierra solo o a mano y no bloquea la interfaz. La confirmación previa de una acción destructiva sigue siendo un diálogo (`ModalDialogo`), no un aviso: el aviso informa el resultado, no pide permiso.
- El error de validación de un campo no sube al aviso flotante: sigue inline, junto al campo que lo provoca y con el texto que explica cómo corregirlo.

## Iconografía, imágenes y marca

- Figma define iconografía lineal de `24 × 24 px`, con trazo consistente y etiqueta textual cuando corresponda.
- Las acciones por fila que estaban sólo en texto («Cobrar», «Renovar», «Editar», «Abrir cupos») usan `BotonIcono`: el dibujo va en `24 × 24` con trazo `1.8` y `textSecondary`, sin agregar dependencias de iconos. Cada acción tiene su propio trazo (`cobrar`, `renovar`, `cupos` se suman a `editar`, `cerrar` y `mas`), así que dos acciones no comparten dibujo.
- En web el icono se acompaña de un tooltip de una línea que nombra la acción y su objeto («Cobrar membresía a Lucía Ramírez», «Borrar el pesaje del 08/01»); aparece al pasar el cursor y también al enfocar con el teclado para que no sea exclusivo del mouse, y el nombre accesible repite ese texto: el globo es ayuda del cursor y el nombre accesible es para lectores de pantalla. Un icono sin tooltip es un defecto. El tooltip se dibuja al costado izquierdo del botón, centrado a su altura, con una superficie del tema: no empuja la fila y no captura el puntero. Va al costado y no arriba porque las filas hacen scroll vertical: un globo por encima se recorta contra el borde superior de la lista cuando la fila queda pegada a él, mientras que un globo lateral no lo toca.
- En móvil el tooltip no se renderiza: las mismas palabras quedan en `accessibilityLabel` y el objetivo táctil de `44 × 44` no cambia.
- Las acciones destructivas o ambiguas también se dibujan como icono: el icono se prefiere para la acción de fila y el texto que sostiene la decisión no desaparece, cambia de lugar. El tooltip nombra la acción y su objeto y el nombre accesible repite esas palabras; un icono sin tooltip es un defecto. Antes de ejecutar un borrado, la confirmación sigue siendo textual y dice la consecuencia («Cancelar» / «Borrar»): el tooltip explica, la confirmación decide. Las acciones de un diálogo siguen siendo texto («Confirmar», «Volver», «Cancelar», «Eliminar», «Activar»/«Desactivar»), porque no son acciones compactas de fila.
- En la navegación inferior, el estado seleccionado usa `#1A3BFF` y el inactivo `#8E8FA3`.
- Mantener el logo en su proporción y versión aprobadas; no estirarlo ni recolorearlo sin una decisión de marca.
- Usar fotografías acordes con el ambiente deportivo y la identidad cromática. Aplicar recortes y superposiciones solo cuando mantengan legibles textos y controles.
- Añadir etiquetas accesibles a iconos que funcionen como controles y ocultar los puramente decorativos a lectores de pantalla.

## Accesibilidad y usabilidad

La guía de Figma pide comprobar el contraste, mantener objetivos táctiles de al menos `44 × 44 px`, no depender solo del placeholder para identificar campos y no comunicar estados únicamente con color.

Como referencia adicional, aplicar WCAG 2.1 AA: contraste mínimo `4.5:1` para texto normal y `3:1` para texto grande. Verificar cada combinación real de texto y fondo. Estas pautas son criterios de revisión; incluirlas en el documento no demuestra por sí solo que todas las pantallas cumplan.

- Permitir ampliación del texto cuando sea posible y comprobar que etiquetas, botones y mensajes no se recorten.
- Proporcionar nombres accesibles a los controles, orden de lectura coherente y foco visible para navegación con teclado o tecnologías de asistencia.
- Respetar `reduce motion` y no usar animación como única forma de transmitir información.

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
