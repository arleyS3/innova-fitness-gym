# Shell web del socio

La app del socio se ve igual en móvil que antes y suma un armazón propio en web. La decisión de
layout vive en un solo archivo, `src/app/(socio)/_layout.tsx`, y los valores en
`src/theme/breakpoints.ts`; ninguna pantalla define sus propios cortes.

## Contrato responsive

| Token                        | Valor | Uso                                                  |
| ---------------------------- | ----- | ---------------------------------------------------- |
| `ANCHO_CORTE_TABLETA`        | 768   | Aparece la navegación lateral y se oculta la tab bar |
| `ANCHO_CORTE_ESCRITORIO`     | 1200  | La barra lateral suma etiquetas                      |
| `ANCHO_BARRA_LATERAL_SOCIO`  | 248   | Barra lateral con etiquetas                          |
| `ANCHO_RAIL_SOCIO`           | 76    | Rail de íconos                                       |
| `ANCHO_CONTENIDO_TABLETA`    | 628   | 768 − rail 76 − márgenes 64                          |
| `ANCHO_CONTENIDO_ESCRITORIO` | 1128  | 1440 − barra 248 − márgenes 64                       |

`useDispositivoSocio()` traduce `useWindowDimensions` a `{ esWeb, esMovil, esTableta,
esEscritorio, ancho }`. En móvil nativo siempre es `esMovil`; los cortes sólo aplican a web.

| Rango         | Navegación                            | Contenido                  |
| ------------- | ------------------------------------- | -------------------------- |
| 0 – 767 px    | Tab bar inferior, igual que hoy       | Ancho completo (342 a 390) |
| 768 – 1199 px | Rail de íconos de 76 px, sin tab bar  | Hasta 628 px               |
| 1200 px o más | Barra lateral de 248 px con etiquetas | Hasta 1128 px              |

Las URLs no cambian: las pantallas se movieron a `src/app/(socio)` y el grupo no forma parte de la
ruta. `/`, `/clases`, `/progreso`, `/perfil`, `/reservas`, `/membresia`, `/asistencias`,
`/notificaciones` y `/acceso-qr` siguen siendo las mismas.

### Caja de contenido y columna de lectura

`useEstiloContenidoSocio()` devuelve desde 768 px una caja centrada de 628 / 1128 px con
`paddingHorizontal: spacing.lg` (24) **dentro** de la caja. La columna de lectura efectiva es
uniforme en todas las pantallas: **580 px en tableta y 1080 px en escritorio**. El relleno
horizontal de cada pantalla (`spacing.lg` en la mayoría) queda activo sólo en móvil; en web lo
aporta el hook para que el borde de texto coincida al navegar entre pantallas.

## Por qué copia el patrón de administración

`src/app/administracion/_layout.tsx` ya resuelve esta decisión en el repo: construye **una** pila,
la devuelve sola cuando no corresponde la barra y, si corresponde, la envuelve en una fila con la
barra lateral y un panel `flex: 1, minWidth: 0`. El armazón del socio repite esa estructura en vez
de inventar otra, así las dos superficies web comparten la misma forma de resolver el cambio de
layout y el equipo tiene un solo patrón que aprender. `BarraLateralSocio` también repite la receta
visual de `BarraLateralAdministracion`: filas presionables de 44 px, pastilla activa sobre
`surfaceRaised` y borde izquierdo de 2 px en `selection`.

Diferencias deliberadas con el panel:

- La barra del socio **sólo navega**. La marca, el pase QR, la campana y el avatar siguen en
  `EncabezadoConectado` / `EncabezadoPrincipal` de cada pantalla, tal como están hoy.
- Dos grupos con etiqueta, «Socio» y «Mi actividad», tomados del tablero
  `design/socio-web/01-shell-lateral.html`. En el rail las etiquetas se ocultan porque no entran
  en 76 px.
- `useRouter().navigate(...)` en lugar de `push(...)`: una navegación persistente no debe apilar
  una copia de la misma pantalla cada vez que se toca el enlace activo.
- **Perfil no es una fila de `GRUPOS`.** Su acceso vive en el pie (`CuentaSidebar`): el bloque de
  la cuenta —foto, nombre y plan— abre `/perfil` y el botón de salir, hermano y no anidado,
  cierra la sesión. Así el mismo destino no aparece dos veces en la misma columna.

## Íconos del rail

No se agregaron binarios nuevos. Las ocho filas reutilizan archivos que ya existen en `assets/`:

| Destino        | Ícono                                      |
| -------------- | ------------------------------------------ |
| Inicio         | `assets/icons/tab-inicio.png`              |
| Clases         | `assets/icons/tab-clases.png`              |
| Progreso       | `assets/icons/tab-progreso.png`            |
| Reservas       | `assets/icons/inicio/reserved-classes.png` |
| Membresía      | `assets/icons/perfil/credencial.png`       |
| Asistencias    | `assets/icons/inicio/attendance.png`       |
| Notificaciones | `assets/icons/inicio/notifications.png`    |
| Pase QR        | `assets/icons/inicio/qr.png`               |

Los tres primeros son los mismos PNG de la tab bar, así el ícono de una pestaña no cambia de
forma entre el móvil y el rail. `assets/icons/tab-perfil.png` queda en el paquete porque la tab
bar de móvil sigue usando esa pestaña; la barra web ya no lo dibuja. Los cinco restantes ya
estaban en `assets/` para esos destinos:
`attendance`, `notifications` y `qr` los usa el inicio y el encabezado, `credencial` la usa el
perfil para la membresía, y `reserved-classes` estaba en el paquete de íconos sin uso y pasa a
representar Reservas. Todos son glifos de un color con transparencia: se dibujan en una caja de
20 × 20 con `tintColor` (`textMuted` inactivo, `selection` activo) y no hizo falta ningún
monograma de respaldo.

## Cómo se conserva el móvil

- El armazón devuelve **la misma pila sin envolver** cuando `conShell` es falso. En móvil nativo
  `esMovil` siempre es verdadero, así que el árbol renderizado es el de antes.
- La pila del grupo repite las opciones del `Stack` raíz (`contentStyle`, `headerStyle`,
  `headerTintColor`) y los mismos `Stack.Screen` que estaban en `src/app/_layout.tsx` con sus
  títulos y `headerShown`. «Asistencias» no se declara y sigue heredando el header por defecto con
  el título que define la pantalla.
- `(socio)/(tabs)/_layout.tsx` conserva el elemento `Tabs` completo. Sólo cambia `tabBarStyle`
  cuando el shell está activo: la tab bar se oculta con `display: 'none'` y las pestañas siguen
  montadas. Por debajo de 768 px los valores —incluido `useSafeAreaInsets`— son los de siempre.
- La verificación visual a 390 × 844 no cambia de configuración: a ese ancho `conShell` es falso,
  el armazón devuelve la pila sin envolver y la tab bar conserva los mismos valores, así que los
  umbrales de `scripts/verificar-visual.mjs` quedan iguales.

## Verificación

```bash
pnpm tipos:verificar
pnpm analizar
pnpm formato:verificar
pnpm test
```

La revisión manual es a 390, 768 y 1440 px: sin scroll horizontal, con blancos de 44 px como
mínimo y con la tab bar presente sólo por debajo de 768 px.
