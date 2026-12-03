# Personal, roles y cuenta de demostración

Innova Fitness separa al personal del gimnasio de los socios. Los roles ya no son una lista
cerrada: viven en `public.roles` y lo que cada uno puede hacer se guarda como capacidades en la
base. El panel de gestión es el armazón del personal en web y la app de socio no cambia.

## Roles

`public.roles` guarda el identificador, el nombre visible y si el rol es de sistema.
`public.roles_personal` y `public.rol_capacidad` lo referencian: una persona acumula roles y cada
rol acumula capacidades.

| Rol     | Nombre visible | Sistema | Alcance                                                                                   |
| ------- | -------------- | ------- | ----------------------------------------------------------------------------------------- |
| `admin` | Administración | Sí      | Todo el panel: catálogo y precios, agenda, membresías, equipo y permisos.                 |
| `staff` | Recepción      | No      | Mostrador: cobra membresías, registra ingresos, programa sesiones y consulta el catálogo. |
| `coach` | Coach          | No      | Dicta clases y marca la asistencia de sus propias sesiones. No opera el panel.            |
| `socio` | Socio          | Sí      | No usa el panel: vive en la app del socio.                                                |

Una cuenta puede tener varios roles porque la clave primaria de `roles_personal` es la pareja
`(user_id, rol)`. Los roles de sistema existen por código: no se crean, no se renombran y no se
eliminan desde el panel. Los demás roles se crean en **Roles y permisos** y se asignan en
**Equipo**, que exige `gestionar_equipo`; también se pueden escribir con credenciales elevadas
desde el SQL Editor.

## Capacidades

Las trece capacidades, sus áreas y sus operaciones están descritas en
[Panel de administración](./panel-administracion.md#capacidades). Cada permiso se resuelve con
`public.tiene_permiso(capacidad)`, que busca los roles de la cuenta en `roles_personal`, los une
con `rol_capacidad` y responde si alguna fila coincide. `public.es_rol_sistema(rol)` marca
`admin` y `socio`.

Semilla de capacidades:

| Rol     | Capacidades                                                                    |
| ------- | ------------------------------------------------------------------------------ |
| `admin` | Las trece.                                                                     |
| `staff` | `cobrar_membresia`, `registrar_ingreso`, `programar_sesiones`, `ver_catalogo`. |
| `coach` | Ninguna: no usa el panel, trabaja en `/mi-clase`.                              |
| `socio` | Ninguna: no usa el panel.                                                      |

La semilla replica el comportamiento de los roles en el momento de la migración. Después manda
`rol_capacidad`: lo que se encienda o apague en el panel es lo que la base permite en la
siguiente operación. El coach perdió `cancelar_sesion` y `marcar_asistencia` en
`20261125060100_coach_sin_capacidades_de_agenda.sql`, porque las dos abren módulos del panel y el
coach trabaja en `/mi-clase`.

## Protecciones

| Guarda               | Qué rechaza                                                             |
| -------------------- | ----------------------------------------------------------------------- |
| Rol de sistema       | Eliminarlo o renombrarlo (`admin`, `socio`).                            |
| Rol con personas     | Eliminarlo mientras tenga filas en `roles_personal`.                    |
| Identificador        | Cambiarlo: hay que crear otro rol.                                      |
| Rol sin capacidades  | Asignarlo a una persona (`coach` es la excepción: vive en `/mi-clase`). |
| Último administrador | Quitarle el rol `admin` a la única cuenta que lo tiene.                 |
| Capacidad fija       | Encenderla o apagarla fuera de una migración.                           |
| Capacidad exclusiva  | Otorgarla a un rol que no sea `admin`.                                  |
| Rol inexistente      | Asignarlo: «El rol `<id>` no existe».                                   |
| Cambio de capacidad  | Que un alta o baja quede sin registro en `permisos_historial`.          |

Cada fila del historial guarda el rol, la capacidad, si se otorgó o se revocó, quién lo hizo y
cuándo. Además, cuando una migración agrega una capacidad nueva, se otorga sola a `admin`: la
administración nunca se queda sin una operación por olvido.

## Qué habilita cada capacidad

Sin una fila en `roles_personal`, el servidor responde que falta el permiso y no registra nada.

| Operación                                                                                    | Capacidad o regla                                    |
| -------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Escribir `clases` y `planes_membresia`                                                       | `editar_catalogo`. Leer está abierto.                |
| Insertar o editar `sesiones_clase`                                                           | `programar_sesiones`.                                |
| Sumar lugares con `abrir_cupos_sesion(...)`                                                  | `abrir_cupos`.                                       |
| Borrar `sesiones_clase`                                                                      | `cancelar_sesion`.                                   |
| Listar socios con `listar_socios_membresia()`                                                | `cobrar_membresia`.                                  |
| Detalle de cobros con `detalle_cobros_mes(...)`                                              | `exportar_reportes`.                                 |
| Cobrar con `registrar_membresia_y_pago(...)`                                                 | Ser personal (`es_personal_autorizado()`).           |
| `validar_pase_acceso(token)`                                                                 | `registrar_ingreso`.                                 |
| `registrar_acceso_gimnasio(user_id, ...)`                                                    | `registrar_ingreso`.                                 |
| `listar_personas()`, `reemplazar_roles_equipo()`, `quitar_del_equipo()`                      | `gestionar_equipo`.                                  |
| `asignar_rol()`, `quitar_rol()` (siguen existiendo; **la pantalla de Equipo ya no los usa**) | `gestionar_equipo`.                                  |
| Cambiar el rol `admin` con `reemplazar_roles_equipo()` o `quitar_del_equipo()`               | `gestionar_permisos`.                                |
| `listar_coaches()` y la tabla `coaches`                                                      | `gestionar_equipo`, o la propia ficha.               |
| Escribir `roles` y `rol_capacidad`                                                           | `gestionar_permisos`. Leer `roles` está abierto.     |
| `cancelar_reserva(reserva)`                                                                  | La propia reserva, o `cancelar_reserva` si es ajena. |
| `registrar_asistencia_por_pase(...)`                                                         | Solo quien dicta la sesión: no es una capacidad.     |

`asignar_rol()` y `quitar_rol()` quedan como funciones autorizadas de a un rol por llamada, pero
la pantalla de Equipo no las usa: edita con `reemplazar_roles_equipo()` y da de baja con
`quitar_del_equipo()`, las dos atómicas.

El coach no tiene ninguna capacidad, así que no puede borrar sesiones: cancelar una sesión exige
`cancelar_sesion`, que en la semilla tiene solo administración. Marcar la asistencia de su propia
sesión le sigue funcionando, porque esa operación no pregunta por capacidades.

La app móvil no decide nada por su cuenta: la pantalla `/recepcion/ingreso` envía el token y
muestra la respuesta del servidor, incluido el rechazo por falta de permiso.

## Cuentas de demostración

El archivo `supabase/seed-personal-demo.sql` crea dos cuentas idempotentes, tanto en el
proyecto local como en el hospedado:

| Correo                           | Contraseña    | Nombre         | Rol     | Para                                       |
| -------------------------------- | ------------- | -------------- | ------- | ------------------------------------------ |
| `innova.personal.demo@gmail.com` | `Innova2026!` | Marisol Quispe | `staff` | Probar el escaneo en `/recepcion/ingreso`. |
| `innova.admin.demo@gmail.com`    | `Innova2026!` | Andrés Cabrera | `admin` | Probar el panel en `/administracion/hoy`.  |

> Las contraseñas están en el repositorio a propósito porque son cuentas ficticias de
> desarrollo. **Nunca apliques este archivo contra un proyecto de producción.**

### Aplicarla

Con el stack local levantado (`pnpm dlx supabase@latest start`):

```bash
psql "$DATABASE_URL" -f supabase/seed-personal-demo.sql
```

También se puede pegar el contenido en el SQL Editor de Supabase Studio, o aplicar el archivo
con el MCP de Supabase (`execute_sql`).

El archivo es aditivo: se puede repetir sin duplicar. El `id` se deriva del correo, el trigger
`crear_perfil_auth` crea el perfil con `full_name` y el bloque final inserta el rol.

### Verificar que quedó bien

```sql
select u.email, u.raw_user_meta_data ->> 'full_name' as nombre, r.rol
from auth.users u
left join public.roles_personal r on r.user_id = u.id
where u.email in ('innova.personal.demo@gmail.com', 'innova.admin.demo@gmail.com')
order by u.email;
```

Resultado esperado: dos filas, `Andrés Cabrera` con rol `admin` y `Marisol Quispe` con rol
`staff`.

## Crear una cuenta real de personal

En el proyecto hospedado, sin usar el archivo de demostración:

1. Entrá al panel de Supabase → **Authentication** → **Users** → **Add user**.
   Usá el correo institucional de la persona y marcá el correo como confirmado.
2. Copiá el `User UID` que muestra el panel.
3. Asigná el rol desde **Equipo** en el panel web, o con credenciales elevadas desde el SQL
   Editor:

```sql
insert into public.roles_personal (user_id, rol, asignado_por)
values ('<uid-de-la-persona>', 'staff', '<uid-de-quien-asigna>')
on conflict do nothing;
```

4. Pedile a la persona que cierre sesión y vuelva a entrar: el cliente no guarda el rol en
   caché, pero el token nuevo evita cualquier estado previo de la sesión.

Para dar permisos de administración, repetí el paso 3 con `'admin'`. Para que dicte clases,
asigná `'coach'`: la ficha se completa después en **Equipo**, en el anexo que aparece con ese rol.

## Probar el panel de gestión

1. Iniciá sesión con `innova.admin.demo@gmail.com`.
2. Abrí `/administracion/hoy`: la barra lateral muestra Hoy, Membresías, Clases, Agenda, Equipo,
   Roles y permisos y Reportes.
3. Cerrá sesión y entrá con `innova.personal.demo@gmail.com`: la barra muestra solo Hoy,
   Membresías, Clases y Agenda. La misma ruta `/administracion/equipo` responde «Acceso
   restringido» con el aviso «Tu rol no habilita este módulo» y vuelve a Hoy, y el servidor sigue
   rechazando `listar_personas()` aunque la pantalla se llame igual.

El recorrido completo, con cada prueba y su estado esperado, está en
[Panel de gestión: pruebas manuales](./panel-gestion-pruebas.md).

## Mi clase (coach)

En el teléfono, una cuenta con rol `coach` entra directo a `/mi-clase`: ve solo las sesiones de
hoy que dicta, elige una y escanea el pase del socio.

El escáner solo se abre a la hora de la clase. Antes, la pantalla muestra cuándo empieza y no hay
cámara; la habilitación llega sola cuando el reloj llega al inicio, y también se reevalúa al volver
a la app y al elegir otra clase. No hay corte para cerrarlo: una clase ya terminada se sigue
escaneando mientras la pantalla esté abierta.

Cada lectura se anuncia en el aviso flotante de la aplicación, arriba y sin depender del scroll.
El éxito dice «Asistencia registrada» con su ícono de check; el duplicado exacto del servidor
—«La asistencia ya estaba registrada»— usa un aviso neutral, y cualquier otro rechazo se anuncia
como error con el motivo que devolvió la base. Mientras el resultado está a la vista el escáner
queda en pausa; al lado del marco de la cámara, «Escanear otro» vuelve a habilitar la lectura
aunque el aviso ya se haya cerrado solo.

El servidor decide con `registrar_asistencia_por_pase`:

- Solo quien dicta la sesión puede marcar asistencia; otro coach recibe un rechazo.
- Antes del inicio rechaza con «La clase todavía no comenzó», con el reloj del servidor: adelantar
  el reloj del teléfono solo consigue ese rechazo. El intento temprano no consume el pase, no crea
  reserva y no deja asistencia, así que el mismo pase sirve cuando la clase empieza.
- El pase se valida y se consume: es de un solo uso y dura 5 minutos.
- Con reserva, la asistencia se registra sobre esa reserva.
- Sin reserva, se admite mientras queden cupos después de proteger las reservas vigentes dentro
  de la ventana de 15 minutos y las que ya asistieron.
- Una segunda lectura del mismo socio no duplica la asistencia.

Entrar al gimnasio sigue siendo otro registro: lo hace recepción desde `/recepcion/ingreso`.

## Probar el escaneo

1. La cuenta de personal inicia sesión en el teléfono.
2. Navega a `/recepcion/ingreso`.
3. En otro dispositivo, un socio abre su pase QR desde **Inicio** o `/acceso-qr`.
4. La persona de recepción escanea el código.

Resultados posibles:

| Respuesta del servidor                      | Significado                                                                     |
| ------------------------------------------- | ------------------------------------------------------------------------------- |
| Ingreso registrado                          | El pase era válido y quedó un registro en `accesos_gimnasio`.                   |
| `Pase inexistente`                          | El código no corresponde a ningún pase vigente; suele ser un pase ya consumido. |
| `Pase vencido`                              | Pasaron más de 5 minutos desde que el socio lo generó.                          |
| `Se requiere membresía pagada y vigente`    | La membresía está vencida o no tiene pago registrado.                           |
| `Permiso para registrar ingresos requerido` | La cuenta que escanea no tiene `registrar_ingreso`.                             |

El pase es de un solo uso: el segundo intento con el mismo código se rechaza y no crea un
registro nuevo.

## Editar y quitar del equipo

**Equipo** lista solo las cuentas con al menos un rol de equipo: quien únicamente es socio vive en
Membresías. La barra de arriba busca por nombre o correo y el botón **Registrar usuario** abre el
alta. Cada fila trae sus datos reales —nombre, correo, roles y ficha de coach— y sus tres puntos
abren un menú con **Editar** y **Quitar del equipo**; las dos acciones se resuelven en un modal,
no en otra pantalla.

**Editar** deja la identidad quieta (el nombre y el correo los administra la propia cuenta) y
ofrece los roles con un selector de varios: una cuenta puede tener administración y coach a la
vez. El rol `socio` no se ofrece porque no es un rol de equipo, y la ficha de coach aparece solo
cuando el rol de coach está marcado. Al guardar, los roles se reemplazan en una sola transacción
con `reemplazar_roles_equipo(p_user_id, p_roles)`: si un rol no existe, no tiene capacidades o el
cambio dejaría al gimnasio sin administración, la persona queda exactamente como estaba y el
rechazo se muestra con el mensaje del servidor. La ficha se guarda en la misma acción solo si
cambió; si la ficha falla después de que los roles quedaron, el aviso lo dice así y no se presenta
como un éxito.

**Quitar del equipo** pide confirmación y ejecuta `quitar_del_equipo(p_user_id)`, que revoca los
roles de staff en una sola transacción. No borra la cuenta, ni el perfil, ni la ficha de coach, ni
el historial (asistencias, reservas, pagos), y la marca de socio se conserva. El servidor no deja
quitar el último `admin` del gimnasio, y cambiar o quitar administración exige
`gestionar_permisos`, no solo `gestionar_equipo`.

La baja es reversible en la base, pero **la pantalla de Equipo no ofrece reincorporar**: la cuenta
deja de aparecer en la lista porque ya no tiene ningún rol de equipo. Para volver a sumarla hay que
usar la vía autorizada de administración —asignarle un rol de `roles_personal` con credenciales
elevadas, como el SQL de abajo sin el `delete`— y recién entonces vuelve a aparecer en Equipo con la
ficha de coach que hubiera conservado.

Los mismos cambios se pueden hacer con credenciales elevadas desde el SQL Editor:

```sql
-- Quitar los roles de equipo sin tocar la cuenta ni el historial.
delete from public.roles_personal
where user_id = '<uid-de-la-persona>' and rol <> 'socio';

-- Volver a sumar a quien se quitó: la pantalla no lo ofrece, esta es la vía autorizada.
insert into public.roles_personal (user_id, rol, asignado_por)
values ('<uid-de-la-persona>', 'staff', '<uid-de-quien-asigna>')
on conflict do nothing;
```

La cuenta de Auth sigue existiendo; si además hay que darle de baja, se elimina desde
**Authentication** → **Users**.
