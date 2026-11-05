# Tokens visuales

Esta carpeta conserva nombres estructurales en inglés para que sean reconocibles en el ecosistema React Native. Importá los tokens desde `@/theme`.

- `colors.ts`: roles de color compartidos. Incluye la paleta de Figma, las veladuras de superficie, los brillos de acción y las veladuras de estado.
- `radii.ts`: radios de la interfaz (`xs` a `pill`).
- `spacing.ts`: escala de espaciado común.
- `typography.ts`: tamaños tipográficos comunes.
- `index.ts`: superficie pública del tema.

Los colores con opacidad también son tokens: `selectionVeil`, `surfaceBarDeep`, `successVeil`, `backdrop`, etc. Si un frame introduce una veladura nueva, se agrega acá con un nombre semántico en vez de repetir el `rgba()` en los componentes.

Los componentes consumen tokens en lugar de repetir valores globales. Los valores experimentales de una sola característica pueden permanecer locales hasta que se reutilicen o representen una decisión visual de producto.
