# Personal, roles y cuenta de demostración

Innova Fitness distingue dos roles de personal en `public.roles_personal`:

| Rol     | Alcance                                                                                                      |
| ------- | ------------------------------------------------------------------------------------------------------------ |
| `staff` | Recepción. Puede escanear pases y registrar ingresos al gimnasio.                                            |
| `admin` | Administración del gimnasio. Además de lo anterior, gestiona clases, membresías y coaches.                   |
| `coach` | Dicta clases y marca la asistencia de sus propias sesiones. No opera la recepción ni administra el gimnasio. |

Una cuenta puede tener los dos roles porque la clave primaria es la pareja `(user_id, rol)`.
Los roles nunca se asignan desde la app: la tabla solo se escribe con credenciales elevadas.

Las operaciones del servidor consultan dos funciones distintas:

- `public.es_personal_autorizado()`: hay fila en `roles_personal`, con cualquier rol.
- `public.es_administrador()`: la fila es de rol `admin`.

## Qué habilita cada rol

Sin una fila en `roles_personal`, estas operaciones responden
`Personal autorizado requerido` y no registran nada:

- `validar_pase_acceso(token)`: valida el pase, registra el ingreso y consume el pase.
- `registrar_acceso_gimnasio(user_id, resultado)`.
- `registrar_membresia_y_pago(...)`: cobrar una membresía en mostrador.

El ingreso al gimnasio exige además `public.es_recepcion()` (rol `admin` o `staff`), no solo ser personal: un coach dicta clases pero no registra entradas.

La escritura del catálogo y la agenda exige `es_administrador()`:

- `clases`: crear y editar el catálogo.
- `sesiones_clase`: programar horarios.
- `planes_membresia`: editar precios y beneficios.

Recepción conserva la lectura de esas tablas, así que puede consultar horarios y precios, pero
no cambiarlos. La app móvil no decide nada por su cuenta: la pantalla `/recepcion/ingreso`
envía el token y muestra la respuesta del servidor, incluido el rechazo por falta de permiso.

## Cuentas de demostración

El archivo `supabase/seed-personal-demo.sql` crea dos cuentas idempotentes, tanto en el
proyecto local como en el hospedado:

| Correo                           | Contraseña    | Nombre         | Rol     | Para                                         |
| -------------------------------- | ------------- | -------------- | ------- | -------------------------------------------- |
| `innova.personal.demo@gmail.com` | `Innova2026!` | Marisol Quispe | `staff` | Probar el escaneo en `/recepcion/ingreso`.   |
| `innova.admin.demo@gmail.com`    | `Innova2026!` | Andrés Cabrera | `admin` | Probar el panel en `/administracion/clases`. |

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
3. Asigná el rol con credenciales elevadas, por ejemplo desde el SQL Editor:

```sql
insert into public.roles_personal (user_id, rol, asignado_por)
values ('<uid-de-la-persona>', 'staff', '<uid-de-quien-asigna>')
on conflict do nothing;
```

4. Pedile a la persona que cierre sesión y vuelva a entrar: el cliente no guarda el rol en
   caché, pero el token nuevo evita cualquier estado previo de la sesión.

Para dar permisos de administración, repetí el paso 3 con `'admin'`.

## Probar el panel de gestión

1. Iniciá sesión con `innova.admin.demo@gmail.com`.
2. Navega a `/administracion/clases`.
3. Creá una clase o editá una existente desde el mismo panel.

Una cuenta `staff` que intente abrir esa ruta ve «Acceso restringido» y vuelve al inicio: la
guarda del cliente comprueba el rol, y el servidor lo vuelve a exigir en cada escritura.

## Mi clase (coach)

En el teléfono, una cuenta con rol `coach` entra directo a `/mi-clase`: ve solo las sesiones de
hoy que dicta, elige una y escanea el pase del socio.

El servidor decide con `registrar_asistencia_por_pase`:

- Solo quien dicta la sesión puede marcar asistencia; otro coach recibe un rechazo.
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

| Respuesta del servidor                   | Significado                                                                     |
| ---------------------------------------- | ------------------------------------------------------------------------------- |
| Ingreso registrado                       | El pase era válido y quedó un registro en `accesos_gimnasio`.                   |
| `Pase inexistente`                       | El código no corresponde a ningún pase vigente; suele ser un pase ya consumido. |
| `Pase vencido`                           | Pasaron más de 5 minutos desde que el socio lo generó.                          |
| `Se requiere membresía pagada y vigente` | La membresía está vencida o no tiene pago registrado.                           |
| `Personal autorizado requerido`          | La cuenta que escanea no tiene fila en `roles_personal`.                        |

El pase es de un solo uso: el segundo intento con el mismo código se rechaza y no crea un
registro nuevo.

## Quitar el rol

```sql
delete from public.roles_personal
where user_id = '<uid-de-la-persona>' and rol = 'staff';
```

La cuenta de Auth sigue existiendo; si además hay que darle de baja, se elimina desde
**Authentication** → **Users**.
