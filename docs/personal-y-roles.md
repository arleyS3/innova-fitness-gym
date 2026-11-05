# Personal, roles y cuenta de demostración

Innova Fitness distingue dos roles de personal en `public.roles_personal`:

| Rol     | Alcance                                                                                    |
| ------- | ------------------------------------------------------------------------------------------ |
| `staff` | Recepción. Puede escanear pases y registrar ingresos al gimnasio.                          |
| `admin` | Administración del gimnasio. Además de lo anterior, gestiona clases, membresías y coaches. |

Una cuenta puede tener los dos roles porque la clave primaria es la pareja `(user_id, rol)`.
Los roles nunca se asignan desde la app: la tabla solo se escribe con credenciales elevadas,
y la función `public.es_personal_autorizado()` es la que consultan las operaciones del servidor.

## Qué habilita el rol

Sin una fila en `roles_personal`, estas operaciones responden
`Personal autorizado requerido` y no registran nada:

- `validar_pase_acceso(token)`: valida el pase, registra el ingreso y consume el pase.
- `registrar_acceso_gimnasio(user_id, resultado)`.

La app móvil no decide nada por su cuenta: la pantalla `/recepcion/ingreso` envía el token y
muestra la respuesta del servidor, incluido el rechazo por falta de permiso.

## Cuenta de demostración (solo desarrollo local)

El archivo `supabase/seed-personal-demo.sql` crea una cuenta de recepción idempotente:

| Campo      | Valor                            |
| ---------- | -------------------------------- |
| Correo     | `innova.personal.demo@gmail.com` |
| Contraseña | `Innova2026!`                    |
| Nombre     | Marisol Quispe                   |
| Rol        | `staff`                          |

> La contraseña está en el repositorio a propósito porque es una cuenta ficticia de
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
where u.email = 'innova.personal.demo@gmail.com';
```

Resultado esperado: una sola fila, con nombre `Marisol Quispe` y rol `staff`.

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
