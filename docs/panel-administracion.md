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

| Rol     | Módulos en la barra lateral                                                   |
| ------- | ----------------------------------------------------------------------------- |
| `admin` | Hoy, Ingreso, Membresías, Clases, Agenda, Equipo, Roles y permisos y Reportes |
| `staff` | Hoy, Ingreso, Membresías, Clases y Agenda                                     |
| `coach` | Ninguno: en web entra a `/mi-clase`                                           |
| `socio` | No usa el panel: vive en la app del socio                                     |

La barra lateral solo ofrece los módulos que tienen pantalla y una capacidad que los abra: `hoy`,
`ingreso`, `membresias`, `clases`, `agenda`, `equipo`, `permisos` y `reportes`. El módulo
`socios` ya no existe en el modelo: la pestaña de socios de Membresías es la única pantalla de
socios. La vista
previa de **Roles y permisos** los lista todos, para que se entienda qué abriría cada capacidad.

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

| Plataforma | Cuenta            | Destino                |
| ---------- | ----------------- | ---------------------- |
| Web        | `admin` o `staff` | `/administracion/hoy`  |
| Web        | `coach`           | `/mi-clase`            |
| Web        | socio             | Pestañas del socio     |
| Móvil      | `admin` o `staff` | `/recepcion` (escaneo) |
| Móvil      | `coach`           | `/mi-clase`            |
| Móvil      | socio             | Pestañas del socio     |

### La espera del arranque

Una sola definición dibuja la espera: `src/components/organisms/PantallaCargando.tsx`. Se ve en la
primera pintura, mientras cargan las fuentes, y en la ruta inicial mientras se resuelven la sesión
y los roles. `PantallaCargando` es la forma por defecto —el texto visible es «Cargando»— y
`PantallaEspera` acepta un `mensaje` para las rutas que necesitan decir qué esperan; el nombre
accesible, el rol de progreso, la marca de ocupado y el anuncio amable no cambian en ninguno de los
dos casos.

El indicador dejó de ser un anillo estático: son tres lóbulos de acento (`colors.accent`) sobre la
pista atenuada (`colors.surfaceRaised`). En web la animación la corre una hoja inyectada al arrancar
desde `src/theme/loaderWeb.ts` —tampoco va en `app/+html.tsx`, por la misma razón que el scroll y el
foco—, que alcanza la vista por el atributo `data-indicador-carga`. La geometría es la de un
indicador de tres losetas de fondo (`background-size: 50.5% 220%`) ubicadas en `-100%`, `0%` y
`100%`, con `animation: l9 2s infinite linear`; el recorrido se acota al 25%/75% del alto para que
ningún lóbulo se pierda en el borde del anillo. En nativo no hay CSS: la misma figura se dibuja con
tres vistas y gira una vuelta cada 2 s con el driver nativo.

Con `prefers-reduced-motion: reduce` el giro se detiene y los lóbulos quedan quietos sobre la pista:
la espera se sigue viendo ocupada. En nativo la decisión la toma
`AccessibilityInfo.isReduceMotionEnabled()`, con el mismo resultado.

El retorno del ingreso con Google (`src/app/(auth)/auth/callback.tsx`) todavía dibuja su propio
indicador en línea con «Conectando con tu cuenta de Google…»; es el único lugar que no pasó por
`PantallaEspera`.

## Rutas

| Ruta                           | Pantalla                                  |
| ------------------------------ | ----------------------------------------- |
| `/administracion/hoy`          | Mesa de trabajo: cola del día y clases    |
| `/administracion/ingreso`      | Escaneo del pase en el mostrador          |
| `/administracion/clases`       | Catálogo de clases                        |
| `/administracion/agenda`       | Sesiones programadas y repetición         |
| `/administracion/agenda-nueva` | Alta de una sesión o de una serie semanal |
| `/administracion/membresias`   | Planes, socios y cobro de membresías      |
| `/administracion/equipo`       | Personas del gimnasio y sus roles         |
| `/administracion/permisos`     | Roles y matriz de capacidades             |
| `/administracion/reportes`     | Ingresos del mes y exportación            |

La ruta anterior `/administracion/coaches` sigue en el código, pero la barra lateral ya no la
ofrece: el equipo se administra en `/administracion/equipo`.

## Mi clase

`/mi-clase` es la pantalla del coach y ahora comparte el armazón del panel. En web ancha —desde el
mismo corte de 900 px— se dibuja la barra lateral de administración a la izquierda y la pantalla
del coach a la derecha; por debajo de ese ancho y en móvil se conserva la pantalla con su propia
cabecera, que es donde sigue viviendo el botón de salir.

- La fila **Mi clase** navega a `/mi-clase` y queda marcada en esa ruta. Usa el trazo de Agenda
  (calendario con reloj) porque el catálogo de iconos está tipado contra los módulos del panel y
  «Mi clase» no es uno de ellos.
- La navegación no inventa permisos y no cambia la política de rutas: los módulos del panel
  aparecen sólo si la cuenta pasa la misma guarda que `/administracion/*` —`admin` o `staff`— y
  sus capacidades los habilitan. Conceder una capacidad a un `coach` no lo mete al panel: su
  barra de «Mi clase» sigue mostrando únicamente «Mi clase». Una cuenta con `admin` o `staff` **y**
  `coach` ve los módulos que sus capacidades ya habilitan —en el orden del panel— y suma «Mi
  clase» al final. Sin el rol `coach` no hay fila «Mi clase» y la guarda de la ruta redirige a la
  cuenta a su inicio.
- El pie es el mismo `PieDeCuenta` de la barra del panel: nombre, correo y salida. En web ancha la
  pantalla del coach deja de repetir el botón de salir en su cabecera.
- El coach **no gana capacidades**: no se agrega ninguna migración ni se redefine la matriz. La
  guarda de rol decide qué se muestra y las funciones de la base siguen siendo las que autorizan
  la asistencia.

`tests/mi-clase-sidebar.test.mjs` cubre el coach solo, un coach con una capacidad del panel
concedida, las cuentas `admin+coach` y `staff+coach`, la cuenta sin rol `coach`, el corte de ancho
web y la barra del panel sin props.

## Hoy

`/administracion/hoy` es la mesa de trabajo del día y el destino del personal después de entrar.
Todo se mide en el calendario de `America/Lima`, así que «hoy» no depende de la zona del equipo.

- La **banda de cifras** resume el día: cuántas clases hay (y cuántas están por empezar), cuántas
  están en curso, cuántas membresías piden mostrador y cuántas vencen en los próximos siete días.
- **«Cola de hoy»** lista las membresías vencidas, con la acción `Cobrar`, y las que vencen dentro
  de los siete días, con `Renovar`. Cada fila lleva el nombre, el plan y el motivo («venció hace 3
  días», «vence en 2 días»), y su botón abre Membresías. Lo vencido va primero, de lo más reciente a
  lo más antiguo, y después lo que vence antes.
- **«Clases de hoy»** lista las sesiones del día con hora, clase, sala (o «Sin sala») y cupo; la que
  ya terminó muestra «Terminada» y la que está ocurriendo, «En curso». El pie enlaza a la Agenda.
- La pantalla **no agrega lecturas nuevas**: usa la agenda del panel desde el comienzo del día de
  Lima y la lista de socios del mostrador (`listar_socios_membresia()`), y calcula el resto con las
  reglas del dominio. Los inscritos por sesión no se muestran porque el panel todavía no los lee.
- Si la cuenta no tiene `cobrar_membresia`, la cola no se puede leer: el bloque de la cola avisa por
  qué está vacío y las clases del día se siguen mostrando.
- Con `registrar_ingreso`, arriba de la mesa va la acción **«Registrar ingreso»** con el botón
  **Escanear pase**, que abre `/administracion/ingreso`. Sin esa capacidad la acción no se dibuja y
  el resto de la mesa queda igual. La acción no reemplaza nada: la cola y las clases de hoy siguen
  en sus bloques.

## Escaneo de ingreso

El escaneo del mostrador es el de recepción, no una copia: `/administracion/ingreso` y
`/recepcion/ingreso` dibujan el mismo `PantallaEscanearIngreso`, que envía el token del pase al
servidor y deja el registro en `accesos_gimnasio`. El panel solo agrega la entrada.

- El módulo `ingreso` se declara en el modelo con una sola capacidad, `registrar_ingreso`, así que
  aparece en la navegación para recepción y para administración, y no para el coach. Nadie escribe
  el enlace a mano: la barra lateral, las pestañas angostas y la guarda del armazón salen del mismo
  modelo. En la barra de «Mi clase» aparece con las mismas reglas que el resto de los módulos del
  panel: sólo si la cuenta pasa la guarda del panel y tiene la capacidad.
- La ruta del panel está detrás de la guarda normal de módulos, igual que el resto: quien no tenga
  `registrar_ingreso` ve «Acceso restringido» y vuelve a su primera pantalla.
- El servidor no cambió: registrar un acceso sigue exigiendo `registrar_ingreso`, y la pantalla no
  decide si el pase vale. La cámara es la misma de recepción, con su elección: el panel no agrega
  cámara ni lector.

### Elección de la cámara

En la web no hay cámara trasera: el navegador abre la que tiene por defecto. La pantalla elige
sola, con las reglas de `seleccionCamara`.

- Con una sola cámara no se fija ninguna: la abre el sistema, igual que antes, y no hay selector.
- Con varias, gana la cámara cuya etiqueta sugiere el teléfono o la capturadora externa (Android,
  Phone, Pixel, Galaxy, Xiaomi, Moto, DroidCam, Iriun, USB, UVC, Cam Link, Webcam; sin distinguir
  mayúsculas ni acentos). Si ninguna lo sugiere, se mantiene la cámara de la computadora. La
  elección del operador se recuerda durante la sesión y manda sobre la automática.
- Con más de una cámara aparece un selector compacto, con el nombre de cada una y cuál está en uso.
  El operador puede cambiarla en el momento; el lector de pases sigue siendo el mismo.
- Si la cámara elegida no arranca, se descarta y la vista se vuelve a montar con la última que
  funcionó: el previo se reinicia y la lectura se reanuda cuando esa cámara arranca. Si no arranca
  ninguna, el marco muestra el aviso de que no hay cámara en vez de quedar en blanco.
- Cuando no hay cámara se dice por qué, y no es el aviso de permiso: contexto no seguro, navegador
  sin acceso a la cámara, lista de dispositivos ilegible o ninguna cámara conectada. El permiso se
  sigue pidiendo como antes cuando el permiso es lo que falta, y el resultado del escaneo sigue
  saliendo en el aviso flotante con su control **Escanear otro** junto al marco.
- En el teléfono nativo nada de esto corre: se sigue pidiendo la cámara trasera y no hay selector.
  La selección es un `deviceId` de la web, así que no hay WebUSB ni nada que dependa de la app del
  teléfono, y el panel no cambia el servidor ni la base.

`tests/escaneo-camara.test.mjs` cubre la elección, la detección de la falta de cámara y lo que se
mantiene igual —lector, envío y pie del pase—; `tests/recepcion-feedback.test.mjs` sigue cubriendo
el aviso flotante, la pausa del escáner y la composición compacta con la cámara elegida.

## Clases

- La tabla muestra clase, intensidad, calorías y estado (`Activa` o `Borrador`) en filas compactas
  y alineadas. Cada fila lleva sus acciones en un botón de tres puntos, con el nombre de la clase
  en la etiqueta accesible; el menú se abre junto al botón y ofrece **Editar**.
- La edición se abre en un **modal de formulario**, el mismo del alta, con un título claro y las
  acciones de cancelar y cerrar. Abrir o cerrar la edición conserva la página del catálogo.
- El catálogo se pagina en el cliente, de 10 en 10, sin cambiar la consulta ni el orden que
  devuelve el repositorio. El pie sigue el mismo formato que Membresías: `Anterior`, `Página N` y
  `Siguiente`, con los extremos deshabilitados. Una página fuera de rango se acota a la última
  disponible; con el catálogo vacío el pie no se dibuja.
- El **buscador** sigue el patrón de Equipo: un campo `Buscar clases` y un botón **Buscar** visible.
  Se busca por nombre o descripción, sin distinguir mayúsculas ni acentos, y la búsqueda recién se
  aplica al hacer clic en **Buscar** o al presionar Enter: escribir no filtra la tabla. El filtro
  es local, se aplica antes de paginar y al aplicarlo o limpiarlo la tabla vuelve a la primera
  página. **Limpiar** aparece cuando hay una búsqueda aplicada y devuelve el catálogo completo; si
  la búsqueda no coincide con ninguna clase, el vacío lo dice y no se dibujan filas ni pie.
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

- Muestra **una semana de sesiones en tabla**, de lunes a domingo, con un solo encabezado de
  columnas —hora, clase, sala, instructor, estado, cupos y acciones— y un grupo por día debajo.
  La ranura de acciones mide 56 px, así que no dibuja la palabra «ACCIONES» —se partiría al
  medio— y conserva `Acciones` como nombre accesible, igual que Equipo.
  Arranca en la semana actual: las flechas del `SelectorFecha` mueven la semana y «Hoy» vuelve a
  la actual. Los días sin sesiones se omiten; el día de hoy se dibuja siempre, y si no tiene
  sesiones dice «Hoy no hay sesiones programadas».
- La semana se lee **por rango**, no filtrando la lista corta de próximas: `listarEnRango` pide
  `inicio >= lunes 00:00` y `inicio < lunes siguiente 00:00` en el calendario de Lima, así el
  domingo completo entra y la semana próxima no se mezcla. La lectura pide **lotes al servidor**
  con la llave `(inicio, id)` hasta terminar el rango: una semana cargada no se corta en la
  primera página, dos sesiones con el mismo inicio no se pisan en el corte y el orden es
  determinista. La pantalla no pagina filas: muestra toda la semana de una vez. La clave de la
  consulta incluye ese rango y cuelga de la clave de la agenda, así que programar, editar, abrir
  cupos o cancelar refresca cualquier semana ya leída. La mesa de trabajo de Hoy sigue usando
  `listarProximas`, con su tope y su orden, que no cambian.
- El **estado de cada sesión se escribe con texto** («Próxima», «En curso», «Finalizada») y el
  cupo se muestra como total de la sesión. Los días pasados de la semana se pueden leer, pero sus
  sesiones no ofrecen acciones: la tabla no muta el pasado.
- En pantallas angostas las columnas se apilan dentro de la fila —hora, clase, sala e instructor,
  estado y cupos—: la tabla nunca pide desplazamiento horizontal.
- Cada fila ofrece sus acciones en un **menú de tres puntos** que se despliega **anclado al botón
  de su fila**, igual que el de Clases: no es un modal ni una hoja, sino un panel junto al
  disparador con el nombre de la clase en su cabecera y una acción por línea con su icono y su
  texto: **Editar**, **Abrir cupos** (solo con la capacidad) y **Cancelar sesión**. El panel se
  cierra al tocar fuera, con Escape o al elegir una acción —y en ese caso se cierra antes de abrir
  el formulario o el diálogo que corresponda—, devuelve el foco al disparador y, si la fila está tan
  abajo que el borde inferior lo recortaría, se abre hacia arriba. En pantallas angostas sigue
  anclado a la columna de acciones, así que se alcanza sin desplazamiento horizontal. El panel se
  dibuja sobre la **superficie elevada opaca** del tema —no un velo: la tabla de atrás no se lee a
  través— y la fila abierta, con su banda de día, pasa por encima de las demás filas.
- **Editar** (cupo, sala e instructor) y **Abrir cupos** se abren en una capa modal con la
  geometría del diálogo del sistema (`AgendaModalFormulario`, extensión local de la agenda
  mientras sea la única que edita una fila así), con los errores de validación y el rechazo del
  servidor inline y la carga en el botón. El formulario de cupos muestra en vivo «actual + extra =
  final» con la misma validación que después exige el servidor.
- **Cancelar** conserva su texto y sigue pidiendo confirmación en `ModalDialogo`. Borra la sesión
  y exige `cancelar_sesion`: con la semilla, administración puede y recepción no. El coach tampoco
  puede cancelar una sesión, porque no le queda ninguna capacidad de panel; su pantalla es
  `/mi-clase`, y administración puede concederle la capacidad a recepción desde Roles y permisos.
  Se bloquea si la sesión ya tiene reservas: primero hay que avisar a los socios.
- **«Abrir cupos»** aparece en el menú de cada sesión para las cuentas con `abrir_cupos`. Suma
  lugares a una sesión ya programada con `public.abrir_cupos_sesion(id, cupos)`: el campo «Cupos
  extra» acepta entre 1 y 60, la suma se hace sobre `sesiones_clase.cupo` y no toca las reservas ni
  libera lugares ya ocupados. Sin la capacidad, la función responde «Permiso para abrir cupos
  requerido».
- «Programar» abre el **alta en su propia pantalla**, `/administracion/agenda-nueva`, y no en un
  panel al lado de la tabla: pide clase, instructor, sala, fecha, hora, duración y cupo. La ruta
  lleva la semana que se estaba mirando, como el lunes en ISO corto. Al guardar, al descartar y al
  volver se regresa a la agenda: abierta desde la agenda, vuelve la pantalla que sigue montada
  detrás, con la semana y el punto de la lista intactos; en cualquier otro caso —entrada directa
  por URL, recarga o llegada desde otra pantalla— se reemplaza por la agenda en la semana que
  lleva la ruta, y sin ese parámetro cae en la semana actual, que es la que la agenda muestra por
  defecto.
- El alta **reparte sus campos en columnas**: clase e instructor comparten la primera fila, fecha,
  hora y duración la segunda, y sala y cupo la tercera; la repetición con sus días y su corte, la
  vista previa y la acción principal van debajo, a lo ancho. Las filas se envuelven solas, así que
  en pantalla angosta cada campo baja a su propia línea en el mismo orden de lectura y nada
  desborda el ancho. La tarjeta topa en 880 px y la lista de cada selector en cuatro filas.
- La pantalla tiene **una sola salida**: «Volver a la agenda», arriba y siempre visible. Antes había
  una «×» junto a «Programar» que hacía lo mismo —volver sin guardar— y se leía como un «cancelar»
  de la carga; se fue para no ofrecer dos caminos al mismo acto. Salir sigue sin crear nada: la
  salida sólo navega y vuelve a la semana de origen.
- Clase e instructor se eligen en un **selector buscable** (`SelectorBuscable`, extensión local del
  alta): un filtro con su propio nombre accesible —«Filtrar clase», «Filtrar instructor»— y una
  lista acotada con scroll propio, para que un catálogo largo o un equipo grande no empujen el
  resto del formulario fuera de la pantalla. El filtro compara como el resto del panel
  (`normalizarBusqueda`: sin acentos ni mayúsculas) sobre el nombre y el código de la clase;
  vaciarlo devuelve la lista completa, la opción elegida se anuncia como seleccionada y, si nada
  coincide, el mensaje conserva la consulta escrita para poder corregirla.
- La fecha, la hora y el corte se eligen en `CampoFecha`, que dibuja **el selector instalado**
  (`react-native-ui-datepicker`) con los tokens del tema: un calendario real para el día y el
  carrusel de la hora para la hora, iguales en la web y en el móvil, en vez del control plano del
  navegador (`type="date"` y `type="time"`) y del texto con barras del móvil. El campo muestra el
  valor en el formato que se lee —`DD/MM/AAAA` o `HH:MM`—, abre su panel al presionarlo y escribe
  en el formulario el valor que valida el dominio (`AAAA-MM-DD` y `HH:MM`); `min` y `max` acotan lo
  que el calendario deja elegir. El panel **flota** debajo del campo —`absolute` sobre la caja del
  campo, que es su ancla, con la sombra y la capa del sistema—, así que no ocupa lugar en el flujo
  ni empuja los campos de abajo; dice qué campo edita y no es una capa modal, así que el teclado
  sigue recorriendo el formulario.
- El panel se ve **por encima de los campos que siguen**. En web, react-native-web dibuja cada
  `View` como `position: relative; z-index: 0`, o sea que cada una es su propio contexto de
  apilado: el `z-index` del panel sólo compite dentro de su campo, y los campos de al lado
  —también en 0 y después en el DOM— lo tapaban y el calendario parecía transparente. Por eso,
  mientras el panel está abierto, el ancla del campo sube a una capa propia y el campo sube la
  cadena de ancestros que lo atrapan hasta el contenedor con scroll (que no se toca: recorta igual
  y sus vecinos no se cruzan con el panel). Al cerrar, cada ancestro vuelve a su capa.
- El panel se **cierra solo cuando la elección está completa**: el día elegido cierra el
  calendario y los minutos elegidos en el carrusel cierran la hora (mover sólo la hora no cierra,
  porque los minutos son la parte que falta). También lo cierran «Listo», «Limpiar», un toque fuera
  del panel y Escape —que devuelve el foco al disparador—. La hora se puede teclear sin puntero y
  el panel sigue abierto mientras se escribe, así se puede corregir una parte sin volver a abrirlo.
- Abrir el panel de un campo **cierra el de cualquier otro**: sólo uno está abierto a la vez. Lo
  coordina un registro en el módulo de `CampoFecha` —cada campo deja ahí su propio cierre mientras
  su panel está abierto—, no un estado global de la aplicación ni un contexto que la pantalla deba
  pasar por props; las pruebas lo vacían con `reiniciarPaneles()` entre casos.
- El carrusel de la hora **sólo se opera arrastrando**, así que el panel de la hora suma dos campos
  numéricos —«Hora de la sesión» y «Minutos de la sesión»— para cargarla con el teclado y el lector
  de pantalla: sus valores salen del mismo `HH:MM` y escriben el mismo valor, y una hora imposible
  (24:59) no llega al formulario —se avisa junto al campo con «Esa hora no existe»—. El disparador
  de cada campo se anuncia como botón y dice si su panel está abierto, y el panel anuncia qué campo
  edita («Calendario de Fecha», «Selector de hora de Hora (HH:MM)»).
- La tabla y el alta **comparten la guarda del módulo**: el armazón del panel asocia la ruta del
  alta al módulo de agenda, así que una cuenta sin agenda no entra por URL. Las mutaciones no se
  movieron: crear vive en el alta; editar, abrir cupos y cancelar siguen en la agenda con sus
  diálogos.
- La **repetición** genera una sesión por cada día elegido entre la fecha inicial y el corte,
  ambas inclusive, con un tope de 60 sesiones. Sin días elegidos se crea una sola. El corte es el
  día del calendario que se elige en el control de fecha —el mismo día en America/Lima—, igual
  para la vista previa y para lo que se guarda.
- Antes de confirmar, el formulario **muestra la vista previa**: cuántas sesiones se van a crear
  y las cuatro primeras fechas. Si la serie es más larga, indica cuántas quedan hasta el corte.
  Con días elegidos, la vista previa aparece cuando la serie ya tiene su corte: mientras falte ese
  dato no anuncia una cuenta, porque guardar tampoco se puede todavía.
- El instructor debe tener ficha de coach: el selector se llena con `listar_coaches()`, que exige
  `gestionar_equipo`. Con la semilla actual eso significa que solo administración ve la lista
  completa, aunque recepción tenga `programar_sesiones`.
- La semana, el estado y la hora de la tabla se calculan en America/Lima
  (`domain/agendaSemanal.ts`), no en la zona del dispositivo; el alta todavía interpreta la hora
  en la zona del navegador y la guarda en UTC. Con el equipo trabajando en Lima no hay corrimiento,
  pero conviene tenerlo presente si alguien administra desde otra zona.

## Membresías

Las dos listas del panel —planes y socios— comparten la misma forma: una tarjeta con el buscador
y las acciones arriba, y otra tarjeta con la tabla debajo. Cada fila termina en **tres puntos**
que abren su menú de acciones; cada acción del menú lleva su icono y su texto, porque dentro de un
menú un icono suelto no dice nada. El pie de la tabla ofrece **«Anterior» y «Siguiente»** y dice
en qué página está: cuando la lista no conoce el total, no lo inventa.

En pantallas angostas la tabla esconde las columnas de detalle (plan y vencimiento en socios,
período y beneficios en planes) y ese detalle pasa debajo del nombre, así el nombre, el estado y
las acciones quedan siempre a la vista.

### Planes

La tabla muestra nombre, precio, período, cantidad de beneficios y estado. El buscador filtra por
nombre o código sin distinguir tildes ni mayúsculas, y el catálogo se pagina **en el cliente** de
diez en diez: son decenas de planes, no miles, así que no hace falta una consulta paginada. El
botón **«Nuevo plan»** vive en la tarjeta del buscador, junto al filtro.

Editar un plan abre un **modal centrado** con el mismo formulario (nombre, precio, meses,
beneficios y disponibilidad); no hay panel al costado. Al guardar, la página elegida se conserva
y se recorta al rango vigente del catálogo, así crear o filtrar nunca deja la tabla en una página
vacía.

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

La tabla muestra socio, plan, vencimiento y estado. El **buscador** va por nombre o correo, como el
buscador de Equipo: se escribe en el campo y se aplica con el botón **«Buscar»** o con **Enter**.
Escribir no consulta la base —cada búsqueda pide una página de 50 socios—, así que la lista sigue
mostrando el resultado anterior hasta que la búsqueda se aplica, y recién ahí vuelve a la primera
página. El paginador pide **50 socios por página** a la base, con el desplazamiento de la página
elegida, y una fila de más para saber si queda página siguiente. El cobro conserva la página que el
mostrador está mirando: al registrar el pago solo se refrescan las consultas de socios. La pestaña
de **Planes**, que se queda en decenas, sigue filtrando mientras se escribe.

La acción de la fila se rotula según el estado real del socio: **«Activar membresía»** cuando nunca
tuvo una, **«Renovar»** con la membresía vigente y **«Reactivar»** cuando ya venció. Renovar no se
restringe por días restantes: se puede renovar el primer día del período y el servidor encadena el
período nuevo al último día cubierto. Las tres acciones abren el mismo diálogo centrado.

Las membresías que vencen **dentro de los próximos siete días de Lima** —la misma ventana de la
cola de Hoy— muestran el aviso `Vence hoy`, `Vence mañana` o `Vence en N días` junto al
vencimiento; en pantallas angostas el aviso viaja con el detalle de la fila. El aviso es solo
información: no bloquea la renovación ni cambia el monto.

Los socios que nunca tuvieron una membresía aparecen como `sin membresía`, así se les puede
cobrar la primera. Quien tiene membresía **y además** un rol de staff aparece en la lista; las
cuentas solo-staff, sin ninguna membresía, siguen afuera. La lista y su conteo usan el mismo
criterio (`listar_socios_membresia` y `contar_socios_membresia`); la pantalla todavía no pide el
conteo, así que el pie no muestra un total.

### Cobro

El cobro usa `public.registrar_membresia_y_pago(...)`, que en una sola transacción:

1. Verifica que el monto cubra el precio total del plan.
2. Calcula el inicio desde el último día cubierto, o desde hoy si no tiene membresía.
3. Inserta la membresía y el pago, con la referencia y el método elegidos.
4. Toma un bloqueo por socio para que dos cobros simultáneos no se solapen.

Métodos aceptados por la base: `efectivo`, `transferencia`, `tarjeta`, `otro`.

Antes de confirmar, el diálogo **muestra el período que va a quedar cubierto** sin cobrar nada:
las fechas exactas y cuántos días cubre. Las fechas salen del último día cubierto que expone
`listar_socios_membresia()` y del día de Lima, con el mismo cálculo de la RPC: el período empieza
el día siguiente al último cubierto —o hoy si ya venció— y termina al sumar los meses del plan con
el recorte de mes calendario de Postgres (el 31 de enero más un mes es el 28 de febrero, y el 29 de
febrero más doce meses es el 28 de febrero del año siguiente). Los días cuentan el primero y el
último, porque la membresía cubre los dos extremos. La acción se llama **«Registrar pago»** y es la
única que escribe: abrir el diálogo, cambiar de plan o mirar la vista previa no dispara ningún
cobro automático.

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
- **Crear una cuenta del equipo se hace desde Equipo › «+ Nueva cuenta»**: el formulario pide
  nombre, correo (armado desde el nombre y editable), contraseña temporal generada y roles; con rol
  de coach suma especialidad y teléfono. La Edge Function `crear-cuenta` comprueba el permiso con el
  token de quien llama y crea la cuenta de Auth, el perfil, los roles y la ficha en una operación.
  Está probado en local con `scripts/smoke-alta-cuenta.mjs` (11 comprobaciones) y **desplegado al proyecto hospedado el 25 de noviembre de 2026 por MCP** (versión 1, `verify_jwt` activo). Las migraciones de capacidades, roles y equipo también están aplicadas allí; el respaldo previo quedó en las tablas `respaldo_panel_roles`, `respaldo_panel_coaches`, `respaldo_panel_clases` y `respaldo_panel_planes`, que se pueden borrar cuando la verificación cierre.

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

- El menú de acciones de cada socio ofrece **«Activar membresía»**, **«Renovar»** o
  **«Reactivar»** —las tres abren el mismo cobro— y no hay **«Anular»**. La base no tiene una
  operación que deshaga una membresía o su pago, y decidir si corresponde anular, devolver o
  revertir el cobro es una decisión de producto. Hasta que exista, el panel no muestra una acción
  apagada que no hace nada.
- La repetición no excluye feriados: si el gimnasio cierra un día, hay que cancelar esa sesión a mano.
- Las cifras de Hoy alcanzan lo que el panel ya lee —la agenda del día y la lista de socios del
  mostrador—: los inscritos por sesión y los ingresos del día todavía no se muestran.
- Recepción no puede elegir instructor en la agenda porque el selector depende de
  `listar_coaches()`, que exige `gestionar_equipo`.
- El rol `admin` es de sistema: sus capacidades se ven en la matriz pero no se editan desde el panel.
- La barra lateral no guarda una copia de la semilla: pregunta a la base por las capacidades de la
  sesión (`mis_capacidades()`). Guardar un cambio en Roles y permisos refresca los roles del panel,
  pero esa consulta queda en caché 30 s y nadie la invalida, así que la barra lateral puede seguir
  mostrando el juego anterior hasta que se refresque, por ejemplo al recargar. La vista previa de
  Roles y permisos y las guardas de la base responden en el acto.
- La ficha del coach se edita desde el panel, pero la contraseña y el correo se administran en Supabase.
- Nadie edita los datos del socio desde el panel: el propio socio los cambia en Configuración de
  cuenta ([docs/configuracion-cuenta.md](./configuracion-cuenta.md)).

## Escalabilidad de listas

Medido en el proyecto hospedado el 25 de noviembre de 2026: 3 socios, 5 clases, 24 sesiones,
29 reservas, 19 asistencias, 2 membresías, 4 cuentas de equipo. Nada está cerca de cien, pero
lo que crece con el gimnasio no es el catálogo.

| Lista                                          | Crecimiento esperado | Patrón                                                                                                                                              |
| ---------------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Socios                                         | cientos o miles      | **Paginación en base** de 50 en 50 (`listar_socios_membresia(p_desde, p_limite, p_busqueda)`) con paginador «Anterior» y «Siguiente» en la pantalla |
| Reservas, asistencias, accesos, notificaciones | cientos por mes      | mismo patrón cuando el volumen lo pida: página en base y paginador                                                                                  |
| Clases                                         | decenas              | **Paginación en el cliente** de 10 en 10 con `Anterior / Página N / Siguiente`, sin cambiar la consulta ni el orden                                 |
| Planes                                         | decenas              | paginación en el cliente de 10 en 10 sobre la lista ya cargada                                                                                      |
| Sesiones próximas                              | decenas              | tabla simple, sin paginar                                                                                                                           |
| Equipo y roles                                 | decenas              | lista simple, sin paginar                                                                                                                           |

Membresías ya usa esa paginación: buscador por nombre o correo, 50 socios por página y paginador
«Anterior» / «Siguiente» con la página en curso. La tabla solo dice en qué página está: el total
de socios no se muestra porque el panel no pide `contar_socios_membresia()`, y el de planes no se
inventa. Los planes, que se quedan en decenas, se paginan en el cliente de diez en diez. El
código del plan dejó de mostrarse al administrador. Los indicadores giratorios se reemplazaron por el átomo `Esqueleto`, que dibuja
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

- **«Exportar»** aparece junto al selector de mes para las cuentas con `exportar_reportes`.
  Descarga el detalle de cobros del mes con `public.detalle_cobros_mes(mes)`, una fila por cobro
  (socio, plan, monto, método, fecha y estado), y arma el archivo en el cliente con separador de
  punto y coma, coma decimal y fechas en hora de Lima: `cobros-aaaa-mm.csv`. En web se descarga como
  archivo; en nativo se abre la hoja de compartir. Sin la capacidad, la lectura responde «Permiso
  para exportar reportes requerido»: la cuenta con solo `ver_ingresos` ve el resumen y no ve el
  botón.
- El detalle incluye todos los estados del pago —la columna «Estado» existe para eso—, mientras que
  el resumen cuenta solo los cobros confirmados.
- El mes de los reportes es el del gimnasio: `resumen_ingresos()`, `ingresos_por_plan()` y
  `detalle_cobros_mes()` arman la ventana con los bordes en `America/Lima`
  (`20261201000004_reporte_ingresos_bordes_lima.sql`), no en la zona de la sesión. Un cobro de las
  22:33 del último día del mes en Lima entra en ese mes aunque en UTC ya sea el día siguiente;
  antes de ese ajuste el cierre de mes perdía hasta cinco horas de cobros.

> **Esquema separado en el estado de los pagos.** Las migraciones del repo definen
> `pagos.estado` con `confirmado`, mientras que el proyecto hospedado tiene `completado` para el
> mismo caso. El resumen acepta las dos formas para no mostrar cero con cobros reales. Conviene
> unificar el vocabulario en una migración aparte, con datos revisados antes de tocarlos.

## Guardas de acceso por URL

La barra lateral solo ofrece los módulos que el rol habilita, y la ruta también está protegida:
entrar por URL a un módulo que el rol no tiene redirige a la primera pantalla permitida. Un
socio que escribe `/administracion/clases` vuelve a su inicio; recepción que escribe
`/administracion/equipo`, `/administracion/permisos` o `/administracion/reportes` ve «Acceso
restringido» con el aviso «Tu rol no habilita este módulo» y vuelve a su primera pantalla
permitida, que es Hoy. El servidor sigue siendo la frontera: las pantallas bloqueadas ni siquiera
llegan a consultar datos que no le corresponden.

| Cuenta         | Puede abrir                               |
| -------------- | ----------------------------------------- |
| Socio          | su app; el panel la devuelve al inicio    |
| Recepción      | Hoy, Ingreso, Membresías, Clases y Agenda |
| Coach          | su clase (`/mi-clase`)                    |
| Administración | los ocho módulos del panel                |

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
- **Foco de los campos**: el anillo sale de `src/theme/focoWeb.ts`, se inyecta una vez al arrancar
  y se dibuja **por fuera** del campo (2 px de acento con 2 px de separación y un halo suave),
  porque el borde del campo queda para el estado de error. La excepción son los cuerpos
  desplazables de los diálogos —el de editar plan y el de cobro de membresía en Membresías—: el
  `ScrollView` del diálogo recorta lo que se sale de su caja y el relleno de 24 px vive en su
  contenido, así que el anillo exterior se cortaba arriba y abajo apenas el formulario se
  desplazaba. Esos cuerpos se marcan con `dataSet={{ focoEnScrollModal: 'true' }}` y ahí el anillo
  se dibuja **hacia adentro** (`outline-offset` negativo y halo como sombra interna), sin depender
  del espacio de afuera. Fuera de esos cuerpos el foco no cambió. Un diálogo nuevo con formulario
  desplazable lleva la misma marca; el campo conserva relleno, radio y borde.
