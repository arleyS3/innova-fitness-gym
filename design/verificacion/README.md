# Verificación visual contra Figma

Compara una pantalla renderizada con su frame de Figma y falla si la diferencia
supera el umbral configurado. No usa emulador: el navegador renderiza los mismos
componentes a través de `react-native-web`.

## Cómo funciona

1. **Bundle client-only.** `esbuild` compila `visual/main.tsx` a `.visual/app.js`.
   Sin SSR y sin Expo Router, así que el reloj que fija la captura es el único
   que manda. `react-native` se sustituye por `react-native-web` y los paquetes
   nativos toman sus variantes `.web.*`.
2. **Servidor estático.** Node sirve `.visual` en el puerto 8099.
3. **Alto del harness.** `#root > * { height: 100% }` estira el árbol de
   `react-native-web`: sin eso, una pantalla con barra inferior absoluta se ancla
   al alto del contenido y la captura no representa un dispositivo real.
4. **Captura.** Playwright abre Chromium a 390×844 con escala 2 (780×1688, la
   misma resolución del frame) y congela el reloj con `clock.setFixedTime`.
5. **Comparación.** ImageMagick recorta ambas imágenes al área comparable, mide
   `RMSE` y genera `diferencia.png` y `montaje.png` (Figma | app).
6. **Código de salida.** `0` dentro del umbral, `1` fuera.

## Comando

```bash
node scripts/verificar-visual.mjs progreso
```

Requiere ImageMagick (`compare`, `convert`) y Chromium de Playwright
(`npx playwright install chromium`).

## Las tres cosas que hay que congelar

Una captura cambia entre corridas si no se controlan estas tres fuentes:

| Fuente  | Cómo se cierra                                                                                                                           |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Fuentes | Los `.ttf` del tema se copian y se declaran con `@font-face` usando los nombres del tema; se espera `document.fonts.status === 'loaded'` |
| Datos   | El fixture se siembra en la caché de react-query: la pantalla no consulta Supabase                                                       |
| Tiempo  | `page.clock.setFixedTime` con `relojFijo` de `visual.config.json`                                                                        |

## Qué significa el umbral

El umbral es un **guardián de regresión**, no una medida de fidelidad al diseño.
Se calibra contra el estado actual de la pantalla: mientras la diferencia medida
sea menor o igual, el gate pasa; si alguien mueve el layout, sube y falla.

La paridad con Figma se sigue mirando en `montaje.png`, que queda como artefacto
de cada corrida. Hoy `progreso` mide **~17 %** porque mantiene desvíos conocidos
(eje del gráfico derivado de los datos reales,
íconos dibujados con formas del tema y el pill de tendencia redondeado a un decimal).

`clases` mide **~22 %**. El frame `28:843` está escalado 1,526× respecto de su
componente: sus márgenes de 64,5 px y sus etiquetas de 7,6 px no se copian
literales, así que la pantalla usa los tokens del design system (márgenes 24,
etiqueta 12) y conserva composición, colores y jerarquía. El resto del desvío son
la foto de perfil ausente y los cupos, que muestran el máximo configurado porque
RLS no expone las reservas de otras personas.

`cancelar-reserva` mide **~13 %**. El frame es un diálogo a pantalla completa sin
encabezado; la app respeta el padding superior de 96 px y los botones de 48 px.

`reserva-confirmada` mide **~14 %**. Su desvío conocido es el nombre de la clase:
el frame lo superpone con la píldora `CONFIRMADA` y la app lo deja envolver en dos
líneas, porque los nombres reales son más largos.

`clase-detalle` mide **~11 %**: es el frame más fiel porque está a escala real
(390 × 844). Su barra de reserva es fija y el hero arranca 47 px debajo del
encabezado, igual que el frame.

`inicio` mide **~15 %**. Sus desvíos conocidos son la foto de perfil (el fixture no
tiene avatar y muestra iniciales), el resplandor ambiental de las tarjetas (Figma
usa `blur` y React Native no lo soporta: se omite) y el ancho fijo de los íconos
del encabezado.

## Agregar una pantalla

1. Crear `visual/<pantalla>.tsx` con su fixture en `src/features/<feature>/visual/`.
   `visual/main.tsx` elige la pantalla con `?pantalla=<nombre>` (por omisión, `progreso`).
2. Copiar el export del frame con el MCP de Figma a `design/verificacion/<pantalla>/figma.png`.
3. Agregar la entrada en `visual.config.json` con recortes, reloj y umbral.

## Límites

- El navegador valida layout, color, tipografía y textos; **no** valida el render
  nativo. `ActivityIndicator`, sombras y `elevation` se pintan distinto en web.
- Es una comparación de píxeles: no lee el DOM ni los estilos, así que dice _qué_
  cambió, no _por qué_.
