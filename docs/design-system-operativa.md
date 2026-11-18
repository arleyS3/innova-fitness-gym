# Operación del Design System

## Objetivos

1. Mantener la interfaz de Innova Fitness coherente con la marca, el logo y el ambiente nocturno azul/violeta definidos en Figma.
2. Reutilizar estilos y componentes para reducir diferencias entre pantallas y evitar valores visuales duplicados.
3. Mantener legibles los textos y reconocibles los controles, estados y acciones en dispositivos móviles.
4. Hacer que los cambios de diseño puedan revisarse y rastrearse junto con los cambios de código.

El archivo de Figma, en la página **Design System**, es la referencia de diseño. El código en `src/theme/` y `src/components/` es la referencia de implementación. Si difieren, registrar la decisión en el PR y actualizar la fuente correspondiente.

## Coordinación con el equipo

La implementación sigue la distribución vertical de features acordada para el proyecto:

| Responsable  | Features relacionadas con el diseño        |
| ------------ | ------------------------------------------ |
| Arley        | Autenticación, Inicio y acceso QR          |
| Integrante 2 | Clases, Reservas y Asistencia              |
| Integrante 3 | Membresía, Pagos y Notificaciones          |
| Integrante 4 | Perfil, Configuración de cuenta y Progreso |

Cada responsable aplica los tokens y componentes compartidos en sus pantallas y solicita revisión cuando necesite una variante visual nueva. Las variantes comunes se revisan en Figma y en el PR para evitar que cada feature cree estilos incompatibles. Los nombres concretos de los integrantes pueden agregarse cuando el equipo complete su identificación en el repositorio.

## Requisitos y trazabilidad

| Requisito visual                             | Referencia de Figma                 | Implementación compartida                           |
| -------------------------------------------- | ----------------------------------- | --------------------------------------------------- |
| Colores semánticos y superficies oscuras     | Design System / Color & superficies | `src/theme/colors.ts`                               |
| Outfit y Plus Jakarta Sans                   | Design System / Sistema tipográfico | `src/theme/typography.ts`                           |
| Escala de espaciado                          | Design System / Fundamentos         | `src/theme/spacing.ts`                              |
| Acción principal, secundaria y deshabilitada | Design System / Botones             | `src/components/atoms/Boton.tsx`                    |
| Campo con etiqueta y error                   | Design System / Campo con etiqueta  | `src/components/molecules/CampoConEtiqueta.tsx`     |
| Filtro temporal de selección única           | Design System / Filtro temporal     | `src/components/atoms/FiltroTemporal.tsx`           |
| Navegación por periodos/fecha                | Design System / Selector de fechas  | `src/components/molecules/SelectorFecha.tsx`        |
| Información y acción de reserva de una clase | Design System / Tarjeta de clase    | `src/components/organisms/TarjetaClase.tsx`         |
| Icono de recurso con tamaño coherente        | Guía de iconografía                 | `src/components/atoms/IconoImagen.tsx`              |
| Navegación móvil de cuatro destinos          | Design System / Navegación inferior | Expo Router en `src/app/(socio)/(tabs)/_layout.tsx` |

Los componentes se incorporan a las pantallas conforme avanza cada feature; esta tabla no afirma que todas las pantallas de producto estén implementadas.

## Flujo de cambios de diseño

1. Identificar en Figma el frame, componente, variante y estado que se modificarán.
2. Registrar en una issue el objetivo, los criterios de aceptación y las pantallas afectadas.
3. Actualizar los tokens o componentes compartidos antes de duplicar estilos en una pantalla.
4. Abrir un PR que enlace la issue y el frame de Figma. Incluir capturas cuando el cambio altere la interfaz.
5. Revisar visualmente los estados normal, seleccionado, deshabilitado, carga y error que apliquen. Solicitar revisión de diseño y de implementación al equipo cuando haya disponibilidad.
6. Ejecutar `pnpm calidad`; integrar el cambio cuando las revisiones y verificaciones estén completas.
7. Si el cambio altera el sistema visual, actualizar `DESIGN.md` y esta trazabilidad en el mismo PR.

## Lista de revisión accesible

- Texto normal: contraste mínimo de referencia de 4.5:1; texto grande: 3:1.
- Iconos, límites o indicadores que sean necesarios para reconocer un control/estado: comprobar contraste de 3:1 con los colores adyacentes.
- Tamaño objetivo táctil mínimo: 44 × 44 px.
- Etiquetar los campos por fuera del placeholder y añadir mensajes concretos de error.
- No depender únicamente del color para comunicar selección, éxito, error o disponibilidad.
- Revisar aumento de texto, áreas seguras, contenido desplazable y nombres accesibles de iconos y controles.

## Registro de retroalimentación

Registrar las pruebas reales antes de declarar validado el diseño. No marcar esta sección como completada basándose únicamente en una revisión del código.

| Fecha     | Pantallas/flujo | Participantes o método | Hallazgo | Cambio o decisión |
| --------- | --------------- | ---------------------- | -------- | ----------------- |
| Pendiente | —               | —                      | —        | —                 |
