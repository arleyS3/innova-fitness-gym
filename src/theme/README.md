# Tokens visuales

Esta carpeta conserva nombres estructurales en inglés para que sean reconocibles en el ecosistema React Native. Importá los tokens desde `@/theme`.

- `breakpoints.ts`: contrato responsive del socio. Cortes en 768 y 1200 px, anchos de la navegación lateral (248 / 76 px), anchos de contenido (628 / 1128 px) y los hooks que traducen el ancho de la ventana a las banderas del dispositivo y al contenedor centrado del contenido.
- `colors.ts`: roles de color compartidos. Incluye la paleta de Figma, las veladuras de superficie, los brillos de acción y las veladuras de estado.
- `radii.ts`: radios de la interfaz (`xs` a `pill`).
- `spacing.ts`: escala de espaciado común, con `xxs` (2) como extensión documentada para el mínimo entre etiqueta y valor.
- `typography.ts`: tamaños tipográficos comunes.
- `index.ts`: superficie pública del tema.

Los colores con opacidad también son tokens: `selectionVeil`, `surfaceBarDeep`, `successVeil`, `backdrop`, etc. Si un frame introduce una veladura nueva, se agrega acá con un nombre semántico en vez de repetir el `rgba()` en los componentes.

Los componentes consumen tokens en lugar de repetir valores globales. Los valores experimentales de una sola característica pueden permanecer locales hasta que se reutilicen o representen una decisión visual de producto.

## Breakpoints del socio

`breakpoints.ts` es el único lugar donde se decide el armazón web de la app del socio. No hay
estilos responsive ad hoc por pantalla: las pantallas leen `useDispositivoSocio()` y el armazón
`src/app/(socio)/_layout.tsx` decide si envuelve la pila o la devuelve intacta.

| Token                        | Valor | Uso                                                     |
| ---------------------------- | ----- | ------------------------------------------------------- |
| `ANCHO_CORTE_TABLETA`        | 768   | Desde acá hay navegación lateral y se oculta la tab bar |
| `ANCHO_CORTE_ESCRITORIO`     | 1200  | Desde acá la barra lateral suma etiquetas               |
| `ANCHO_BARRA_LATERAL_SOCIO`  | 248   | Barra lateral con etiquetas en escritorio               |
| `ANCHO_RAIL_SOCIO`           | 76    | Rail de íconos entre 768 y 1199 px                      |
| `ANCHO_CONTENIDO_TABLETA`    | 628   | 768 menos rail (76) y márgenes (64)                     |
| `ANCHO_CONTENIDO_ESCRITORIO` | 1128  | 1440 menos barra lateral (248) y márgenes (64)          |

`useDispositivoSocio()` devuelve `{ esWeb, esMovil, esTableta, esEscritorio, ancho }`. En móvil
nativo siempre es `esMovil`: los cortes sólo aplican a web, así el render nativo no depende del
tamaño de la ventana. En web, `< 768` es móvil, `768–1199` es tableta y `>= 1200` es escritorio.

Los anchos de contenido son topes de lectura para las pantallas, no del armazón: el panel ocupa
el resto del viewport y cada pantalla centra su contenido con el tope que le corresponde.

`useEstiloContenidoSocio()` devuelve ese tope ya resuelto: `null` en móvil, y en tableta y
escritorio `{ width: '100%', maxWidth: ANCHO_CONTENIDO_TABLETA | ANCHO_CONTENIDO_ESCRITORIO,
alignSelf: 'center', paddingHorizontal: spacing.lg }`. Las pantallas lo aplican en el
`contentContainerStyle` de su lista o en el `View` que envuelve su contenido, sin repetir
`maxWidth`, `alignSelf`, `width` ni el relleno horizontal en cada archivo. La caja mide 628 / 1128
px y su relleno interior de 24 px deja una columna de lectura efectiva de 580 / 1080 px, igual en
todas las pantallas del socio. Las pantallas que todavía aplican su propio relleno horizontal lo
conservan para móvil: en tableta y escritorio la caja lo reemplaza, así que el relleno neto dentro
de la caja es siempre `spacing.lg`.
