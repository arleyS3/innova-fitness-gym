# Panel de administración

El panel vive dentro del mismo proyecto Expo y se abre en el navegador (`pnpm start --web`).
Comparte cliente de Supabase, tema y componentes con la app del socio; no es un proyecto
aparte.

En web el panel es el armazón de todo el personal: cada cuenta ve solo los módulos que sus
capacidades abren, y la base vuelve a comprobar el permiso en cada operación.

## Quién entra

La ruta inicial manda al panel a las cuentas con rol `admin` o `staff`. Un `coach` entra a
`/mi-clase` y un socio a sus pestañas; en móvil la cuenta de recepción sigue entrando a
`/recepcion`: el panel no reemplaza la app del socio.

La guarda del panel admite `admin` y `staff`; cualquier otra cuenta ve «Acceso restringido» y
vuelve al inicio. Esa guarda decide qué se muestra, no qué se permite: ocultar una pantalla no
es la frontera de seguridad, porque el servidor vuelve a comprobar el permiso en cada operación
que lo exige.

| Rol     | Módulos en la barra lateral                          |
| ------- | ---------------------------------------------------- |
| `admin` | Membresías, Clases, Agenda, Equipo, Roles y permisos |
| `staff` | Membresías, Clases, Agenda                           |
| `coach` | Ninguno: en web entra a `/mi-clase`                  |
| `socio` | No usa el panel: vive en la app del socio            |

La barra lateral solo ofrece módulos que ya tienen pantalla. `Hoy`, `Socios` y `Reportes`
existen en el modelo de módulos, pero todavía no tienen ruta, así que no se muestran aunque una
capacidad los encienda. La vista previa de **Roles y permisos** sí los lista todos, para que se
entienda qué abriría cada capacidad.

## Capacidades

Los permisos son capacidades guardadas en la base, no nombres de rol:

| Pieza                             | Para qué sirve                                                    |
| --------------------------------- | ----------------------------------------------------------------- |
| `public.capacidades`              | Catálogo de las trece capacidades, con su área y si son fijas.    |
| `public.rol_capacidad`            | Qué capacidades tiene cada rol; la fila es la unidad de permiso.  |
| `public.tiene_permiso(capacidad)` | Responde si alguno de los roles de la cuenta tiene esa capacidad. |
| `public.es_rol_sistema(rol)`      | Marca `admin` y `socio`, que existen por código y no se editan.   |
| `public.permisos_historial`       | Cada alta y baja de permiso con su actor y su momento.            |

Las trece capacidades se agrupan en cinco áreas:

| Área      | Identificador        | Qué habilita (nombre visible y detalle en el panel)             | Fija | Solo administración |
| --------- | -------------------- | --------------------------------------------------------------- | ---- | ------------------- |
| Mostrador | `cobrar_membresia`   | Cobrar una membresía — registra el pago y extiende la cobertura | No   | No                  |
| Mostrador | `abrir_cupos`        | Abrir cupos extra — suma lugares a una sesión llena             | No   | No                  |
| Mostrador | `registrar_ingreso`  | Registrar ingreso al gimnasio — escanea el pase                 | No   | No                  |
| Agenda    | `programar_sesiones` | Programar sesiones — crea o repite sesiones del catálogo        | No   | No                  |
| Agenda    | `cancelar_sesion`    | Cancelar una sesión — avisa a los socios inscritos              | No   | No                  |
| Agenda    | `cancelar_reserva`   | Cancelar la reserva de un socio — libera el cupo                | No   | No                  |
| Agenda    | `marcar_asistencia`  | Marcar asistencia — confirma quién llegó a la sesión            | No   | No                  |
| Reportes  | `ver_ingresos`       | Ver ingresos del mes — cobros, ticket promedio y por plan       | No   | No                  |
| Reportes  | `exportar_reportes`  | Exportar reportes — descarga el detalle de cobros               | No   | No                  |
| Catálogo  | `ver_catalogo`       | Ver clases y planes — consulta sin poder editar                 | Sí   | No                  |
| Catálogo  | `editar_catalogo`    | Editar clases, planes y precios — cambia lo que se cobra        | Sí   | Sí                  |
| Equipo    | `gestionar_equipo`   | Gestionar equipo — crea cuentas y asigna roles                  | Sí   | Sí                  |
| Equipo    | `gestionar_permisos` | Gestionar roles y permisos — cambia qué puede cada rol          | Sí   | Sí                  |

**Fija** y **solo administración** son cosas distintas y la diferencia importa al crear un rol.
Una capacidad fija no se enciende ni se apaga desde el panel: se cambia con una migración y su
interruptor aparece bloqueado. Una capacidad exclusiva de administración, además, no se puede
otorgar a ningún otro rol: la base rechaza el intento. `ver_catalogo` es fija pero no exclusiva,
así que se puede copiar a un rol nuevo; `editar_catalogo`, `gestionar_equipo` y
`gestionar_permisos` son fijas y exclusivas, y por eso un rol creado copiando administración no
recibe precios, equipo ni permisos.

### Semilla

| Rol     | Capacidades                                                                    |
| ------- | ------------------------------------------------------------------------------ |
| `admin` | Las trece.                                                                     |
| `staff` | `cobrar_membresia`, `registrar_ingreso`, `programar_sesiones`, `ver_catalogo`. |
| `coach` | Ninguna: no usa el panel, trabaja en `/mi-clase`.                              |
| `socio` | Ninguna: no usa el panel.                                                      |

La semilla es el punto de partida, no la verdad vigente: lo que manda es `rol_capacidad`, y el
panel cambia esa tabla con interruptores.

El coach llegó a tener `cancelar_sesion` y `marcar_asistencia`, y se le quitaron con la migración
`20261125060100_coach_sin_capacidades_de_agenda.sql`: las dos solo abrían módulos del panel, que
no es su superficie. Su escáner de `/mi-clase` no depende de ninguna capacidad, porque
`registrar_asistencia_por_pase` se ata a quien dicta la sesión.

## Lo que cambió para recepción

- Recepción **lista socios y cobra membresías** con `cobrar_membresia`.
- Recepción **programa y edita sesiones** con `programar_sesiones`. Cancelar una sesión y
  cancelar la reserva de un socio son capacidades aparte: la semilla da `cancelar_sesion` a
  administración y `cancelar_reserva` también solo a administración.
- Precios, catálogo y equipo siguen en administración: escribir `clases` o `planes_membresia`
  exige `editar_catalogo`, y ver el equipo o los permisos exige `gestionar_equipo` o
  `gestionar_permisos`.
- Cancelar la reserva de otra persona ya **no exige ser su dueño**: exige `cancelar_reserva`.
  Sin esa capacidad, el servidor responde «Reserva no disponible», igual que si la reserva no
  existiera.

Las guardas del catálogo, la agenda, los socios, el ingreso, el equipo, los roles y la
cancelación de reserva ajena ya preguntan por capacidad. El cobro de membresía sigue exigiendo
ser personal (`es_personal_autorizado()`) y la asistencia sigue atada a quien dicta la sesión.

## Inicio de sesión en web

El acceso de escritorio usa una composición en dos columnas con el mismo formulario de la app
—validación, Google y recuperación de contraseña— resuelta en `iniciar-sesion.web.tsx`. La
pantalla móvil no se modifica.

Después de entrar, la ruta inicial decide el destino:

| Plataforma | Cuenta            | Destino                  |
| ---------- | ----------------- | ------------------------ |
| Web        | `admin` o `staff` | `/administracion/clases` |
| Web        | `coach`           | `/mi-clase`              |
| Web        | socio             | Pestañas del socio       |
| Móvil      | `admin` o `staff` | `/recepcion` (escaneo)   |
| Móvil      | `coach`           | `/mi-clase`              |
| Móvil      | socio             | Pestañas del socio       |

## Rutas

| Ruta                         | Pantalla                             |
| ---------------------------- | ------------------------------------ |
| `/administracion/clases`     | Catálogo de clases                   |
| `/administracion/agenda`     | Sesiones programadas y repetición    |
| `/administracion/membresias` | Planes, socios y cobro de membresías |
| `/administracion/equipo`     | Personas del gimnasio y sus roles    |
| `/administracion/permisos`   | Roles y matriz de capacidades        |

La ruta anterior `/administracion/coaches` sigue en el código, pero la barra lateral ya no la
ofrece: el equipo se administra en `/administracion/equipo`.

## Clases

- La tabla muestra clase, intensidad, calorías y estado (`Activa` o `Borrador`), y la edición se
  abre sobre la fila elegida, sin diálogos extra.
- Arriba, una banda resume cuántas clases hay en el catálogo, cuántas son borradores y cuántas
  tienen portada.
- El **código no se escribe**: se deriva del nombre. Se quitan los acentos, se pasa a mayúsculas
  y los separadores se vuelven guiones (`Cross funcional` → `CROSS-FUNCIONAL`). Al editar se
  conserva el código que la clase ya tenía.
- Las **calorías salen de la intensidad**: `baja` 250, `media` 350, `alta` 450. El formulario
  muestra el valor calculado y no pide escribirlo.
- La validación local replica las restricciones de la base: nombre de 3 a 80 caracteres,
  descripción hasta 240, intensidad `baja`, `media` o `alta`, calorías entre 50 y 2000. Si un
  nombre no alcanza para un código válido de 3 caracteres, el error aparece junto al nombre.
- La **portada** se sube desde el formulario al bucket público `portadas-clases` y se guarda en
  `clases.imagen_url`. La app de socio la usa en la tarjeta y en el detalle; si la clase no tiene
  portada, cae a la foto incluida en la app. La política del bucket todavía pide administración,
  así que recepción no sube portadas.

## Agenda

- Lista las próximas sesiones agrupadas por día, con hora, clase, sala, instructor y cupo.
- Cada sesión se puede **editar** (cupo, sala e instructor) o **cancelar**. Cancelar borra la
  sesión y exige `cancelar_sesion`: con la semilla, administración puede y recepción no. El coach
  tampoco puede cancelar una sesión, porque no le queda ninguna capacidad de panel; su pantalla
  es `/mi-clase`, y administración puede concederle la capacidad a recepción desde Roles y
  permisos.
  Se bloquea si la sesión ya tiene reservas: primero hay que avisar a los socios.
- «Nueva sesión» pide clase, instructor, sala, fecha, hora, duración y cupo.
- La **repetición** genera una sesión por cada día elegido entre la fecha inicial y el corte,
  ambas inclusive, con un tope de 60 sesiones. Sin días elegidos se crea una sola.
- Antes de confirmar, el formulario **muestra la vista previa**: cuántas sesiones se van a crear
  y las cuatro primeras fechas. Si la serie es más larga, indica cuántas quedan hasta el corte.
- El instructor debe tener ficha de coach: el selector se llena con `listar_coaches()`, que exige
  `gestionar_equipo`. Con la semilla actual eso significa que solo administración ve la lista
  completa, aunque recepción tenga `programar_sesiones`.
- La hora se interpreta en la zona del navegador y se guarda en UTC. Con el equipo trabajando en
  Lima no hay corrimiento, pero conviene tenerlo presente si alguien administra desde otra zona.

## Membresías

### Planes

Precio en soles con hasta dos decimales, período de 1 a 36 meses y beneficios escritos uno por
línea (hasta 10, de 120 caracteres cada uno). La moneda la fija el servidor en `PEN`.

El **código del plan se genera desde el nombre**: se quitan los acentos, se pasa a mayúsculas y
los separadores se vuelven guiones (`Plan Pro Mensual` → `PLAN-PRO-MENSUAL`). No se escribe a
mano, así el catálogo queda consistente entre planes.

Escribir el catálogo de planes exige `editar_catalogo`; leerlo está abierto.

### Socios

La lista sale de `public.listar_socios_membresia()`, una función del servidor que exige
`cobrar_membresia` y devuelve solo lo necesario: nombre visible, plan, estado y último día
cubierto.

Los socios que nunca tuvieron una membresía aparecen como `sin membresía`, así se les puede
cobrar la primera. El personal (cualquier cuenta con fila en `roles_personal`) queda fuera del
listado.

### Cobro

El cobro usa `public.registrar_membresia_y_pago(...)`, que en una sola transacción:

1. Verifica que el monto cubra el precio total del plan.
2. Calcula el inicio desde el último día cubierto, o desde hoy si no tiene membresía.
3. Inserta la membresía y el pago, con la referencia y el método elegidos.
4. Toma un bloqueo por socio para que dos cobros simultáneos no se solapen.

Métodos aceptados por la base: `efectivo`, `transferencia`, `tarjeta`, `otro`.

El panel no escribe montos a mano: el total sale del plan elegido, así no hay forma de cobrar
menos que el precio sin que el servidor lo rechace.

## Equipo

El equipo son personas con roles, no un catálogo de coaches.

- La lista sale de `public.listar_personas()` y deja afuera a los socios: una cuenta por persona,
  sus roles como chips y, si corresponde, la especialidad de su ficha.
- Al elegir una persona, sus roles se encienden y apagan con un clic: `public.asignar_rol()` y
  `public.quitar_rol()` guardan el cambio en el momento.
- La **ficha de coach** es un anexo del rol: aparece solo cuando la persona tiene `coach` y
  guarda especialidad, teléfono y si sigue dictando clases. Quitar el rol no borra la ficha: los
  datos de la persona viven en su cuenta y los edita ella desde la app, así que
  `public.coaches` sobrevive a la baja del rol.
- **Crear una cuenta del equipo se hace desde **Equipo › + Nueva cuenta**: el formulario pide nombre, correo (armado desde el nombre), contraseña temporal generada y roles, y la Edge Function `crear-cuenta` hace cuenta, perfil, roles y ficha en una operación. Está probado en local con `scripts/smoke-alta-cuenta.mjs` (11 comprobaciones) y **desplegado al proyecto hospedado el 25 de noviembre de 2026 por MCP** (versión 1, `verify_jwt` activo). Las migraciones de capacidades, roles y equipo también están aplicadas allí; el respaldo previo quedó en las tablas `respaldo_panel_roles`, `respaldo_panel_coaches`, `respaldo_panel_clases` y `respaldo_panel_planes`, que se pueden borrar cuando la verificación cierre.
  todavía no forma parte del panel, así que el módulo no tiene botón de alta. Las cuentas se
  crean en Supabase → **Authentication** → **Users** y después se les asignan roles acá. La
  matriz describe `gestionar_equipo` como «crea cuentas y asigna roles» porque eso es lo que la
  capacidad habilitará; hoy solo la segunda parte está disponible.

## Roles y permisos

- Los roles van en una columna con la cantidad de personas de cada uno y una marca: `Sistema` o
  `Editable`. Al elegir uno, su matriz de capacidades aparece al lado, agrupada por área.
- Cada capacidad tiene un interruptor. Las fijas se muestran con la marca `Fijo` y no se pueden
  mover; en un rol de sistema tampoco se mueve ningún interruptor.
- **«+ Nuevo rol»** abre un modal donde solo se escribe el nombre y se elige de qué rol copiar
  las capacidades, o «Ninguno». El identificador se deriva del nombre (minúsculas y guiones
  bajos); no se escribe. Un rol sin capacidades no habilita ninguna pantalla y la base no deja
  asignarlo.
- Copiar de **Administración** no funciona: sus capacidades exclusivas no se pueden otorgar a
  otro rol, la base rechaza la copia y el alta se deshace con el mensaje del servidor.
- **Renombrar** cambia solo el nombre visible; el identificador no cambia y las cuentas siguen
  donde están.
- **Eliminar** no pide confirmación y solo está habilitado para roles editables sin personas
  asignadas.
- Al pie de la matriz, **«Con estas capacidades ve»** muestra los módulos que abriría ese rol:
  encendidos los que habilitan sus capacidades, atenuados los que no.

## Probar el panel

```bash
pnpm start --web
```

Usá `innova.admin.demo@gmail.com` / `Innova2026!` y abrí `/administracion/clases`. Para probar
con recepción, `innova.personal.demo@gmail.com` / `Innova2026!`. Las cuentas están descritas en
[docs/personal-y-roles.md](./personal-y-roles.md) y el recorrido completo, prueba por prueba,
en [Panel de gestión: pruebas manuales](./panel-gestion-pruebas.md).

## Límites actuales

- La repetición no excluye feriados: si el gimnasio cierra un día, hay que cancelar esa sesión a mano.
- No hay alta de cuentas desde el panel: crear una cuenta necesita una Edge Function desplegada.
- `Hoy`, `Socios` y `Reportes` no tienen pantalla todavía. `abrir_cupos`, `ver_ingresos` y
  `exportar_reportes` se pueden encender en la matriz, pero aún no cambian nada visible.
- Recepción no puede elegir instructor en la agenda porque el selector depende de
  `listar_coaches()`, que exige `gestionar_equipo`.
- El rol `admin` es de sistema: sus capacidades se ven en la matriz pero no se editan desde el panel.
- La barra lateral replica la semilla de capacidades en el cliente y no se redibuja al apagar un
  interruptor: la vista previa de Roles y permisos y las guardas de la base sí responden a la matriz.
- La ficha del coach se edita desde el panel, pero la contraseña y el correo se administran en Supabase.
- No hay edición de datos del socio desde el panel: nombres y contactos viven en su perfil.

## Escalabilidad de listas

Medido en el proyecto hospedado el 25 de noviembre de 2026: 3 socios, 5 clases, 24 sesiones,
29 reservas, 19 asistencias, 2 membresías, 4 cuentas de equipo. Nada está cerca de cien, pero
lo que crece con el gimnasio no es el catálogo.

| Lista                                          | Crecimiento esperado | Patrón                                                                                                                                                                           |
| ---------------------------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Socios                                         | cientos o miles      | **Paginación en base** de 50 en 50 (`listar_socios_membresia(p_desde, p_limite, p_busqueda)`) con `contar_socios_membresia()` para el total, y lista virtualizada en la pantalla |
| Reservas, asistencias, accesos, notificaciones | cientos por mes      | mismo patrón cuando tengan pantalla: página en base y virtualización                                                                                                             |
| Clases, planes, sesiones próximas              | decenas              | tabla simple, sin paginar                                                                                                                                                        |
| Equipo y roles                                 | decenas              | lista simple, sin paginar                                                                                                                                                        |

Membresías ya usa esa paginación: buscador por nombre o correo, 50 socios por página y botón
«Cargar más» cuando quedan. La lista muestra el total paginado (`3 socios`) sin traer las filas
restantes, y el código del plan dejó de mostrarse al administrador. Los indicadores giratorios se reemplazaron por el átomo `Esqueleto`, que dibuja
la forma de la lista y respeta la preferencia de menos movimiento. El scroll usa los tokens del
sistema: pulgar `surfaceOverlay`, pista transparente y radio de píldora, más `color-scheme: dark`
para que el navegador dibuje sus propios widgets en oscuro.

El estilo se inyecta en runtime desde `src/theme/scrollWeb.ts`. **No va en `app/+html.tsx`**: ese
archivo solo se usa con render estático y el proyecto exporta como SPA (`web.output: "single"`),
así que sus reglas nunca llegaban al navegador.

## Reportes

`/administracion/reportes` muestra el mes elegido con cobros, monto, ticket promedio y socios
vigentes, más el desglose por plan. La cuenta la hace el servidor con `resumen_ingresos()` e
`ingresos_por_plan()`, que exigen `ver_ingresos`: recepción cobra pero no lee reportes.

> **Esquema separado en el estado de los pagos.** Las migraciones del repo definen
> `pagos.estado` con `confirmado`, mientras que el proyecto hospedado tiene `completado` para el
> mismo caso. El resumen acepta las dos formas para no mostrar cero con cobros reales. Conviene
> unificar el vocabulario en una migración aparte, con datos revisados antes de tocarlos.

## Guardas de acceso por URL

La barra lateral solo ofrece los módulos que el rol habilita, y la ruta también está protegida:
entrar por URL a un módulo que el rol no tiene redirige a la primera pantalla permitida. Un
socio que escribe `/administracion/clases` vuelve a su inicio; recepción que escribe
`/administracion/equipo`, `/administracion/permisos` o `/administracion/reportes` vuelve a
Membresías. El servidor sigue siendo la frontera: las pantallas bloqueadas ni siquiera llegan a
consultar datos que no le corresponden.

| Cuenta         | Puede abrir                            |
| -------------- | -------------------------------------- |
| Socio          | su app; el panel la devuelve al inicio |
| Recepción      | Membresías, Clases, Agenda             |
| Coach          | su clase (`/mi-clase`)                 |
| Administración | los seis módulos del panel             |

## Uso del sistema de diseño

Reglas que el panel respeta y que conviene revisar antes de agregar una pantalla:

- **Color**: siempre desde `@/theme`. Un literal (`#FFFFFF`, `rgba(...)`) en una pantalla es una
  desviación: el texto sobre selección usa `colors.text`, no blanco puro. Excepción: los
  degradados del hero de membresía y las veladuras sobre foto, que ya existen como tokens
  (`surfaceGlass`, `selectionVeil`, `actionGlow`).
- **Tipografía**: los roles de la escala (`typography.title/subtitle/body/label/button`) en lugar
  de números. Los tamaños compactos (10, 11) y las cifras grandes (24) son variantes admitidas
  por `design/system.md` para metadatos y números, no un descuido.
- **Espaciado y radios**: siempre tokens de `spacing` y `radii`. El micro-espacio entre una
  etiqueta y su valor tiene su propio token, `spacing.xxs` (2 px), documentado como extensión
  del sistema; no se usa para separar bloques.
- **Comentarios**: bloque `/** */` en toda exportación (componentes, hooks, claves de consulta y
  funciones de dominio), con `@param` por campo cuando recibe un objeto. Los comentarios dentro
  del cuerpo explican el _por qué_ de una decisión, no lo que el código ya dice.
