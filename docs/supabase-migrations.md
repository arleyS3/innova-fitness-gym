# Desarrollo local y migraciones con Supabase

Este repositorio contiene la configuración del CLI de Supabase **para desarrollo local**. El esquema inicial de la aplicación se versiona en `supabase/migrations/`; el checkout no está vinculado a un proyecto remoto.

Para las variables de autenticación del cliente y el flujo de inicio de sesión actual, consultá [Autenticación con Supabase](./supabase-authentication.md).

## Requisitos previos

- Tiene que estar iniciado Docker Desktop u otro entorno compatible con Docker.
- Usá la versión de pnpm fijada en el repositorio. El CLI se ejecuta con `pnpm dlx`; no se agrega como dependencia del proyecto.
- La primera vez que inicies la instancia local, se descargan las imágenes de los servicios de Supabase.

El `project_id` de `supabase/config.toml` es una etiqueta local, no una referencia remota. La secuencia versionada crea perfiles, roles, planes, membresías y pagos; migraciones incrementales restringen la escritura directa, agregan clases/reservas/asistencias, endurecen la cancelación y añaden mediciones privadas, metas semanales y métricas de progreso; la migración #05 limita la métrica mensual a sesiones finalizadas (`fin <= now()`). Las reservas activas tienen unicidad por persona/sesión; el historial cancelado se conserva. `db.seed.enabled = true` carga en entornos locales un plan ficticio de demostración. En staging, incluir el seed requiere una decisión explícita; nunca lo uses en producción.

## Iniciar la instancia local

Desde la raíz del proyecto:

```bash
pnpm dlx supabase@latest start
pnpm dlx supabase@latest status
```

El CLI muestra las URL y las claves de los servicios locales. Para conectar la app de Expo a esta instancia, guardá la URL local de la API y la clave pública `anon` en el archivo ignorado `.env.local`, con los nombres de variables existentes: `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Nunca guardes una clave `service_role`, un personal access token ni credenciales reales en archivos versionados o en variables de cliente `EXPO_PUBLIC_`.

Cuando termines y confirmes que ningún otro trabajo usa la instancia, detené los servicios locales:

```bash
pnpm dlx supabase@latest stop
```

## Crear y verificar una migración

Para cambios funcionales posteriores, creá una migración incremental; no modifiques sentencias ejecutables de migraciones aplicadas. Las correcciones exclusivamente editoriales de comentarios pueden hacerse sin reejecutar la migración ni resetear la base:

```bash
pnpm dlx supabase@latest migration new <descriptive-name>
```

El CLI crea un archivo SQL con marca de tiempo en `supabase/migrations/`. Revisá el SQL, privilegios y políticas RLS; versioná la migración junto con el cambio que la requiere. Para el flujo local, aplicá migraciones pendientes sin reconstruir la base con:

```bash
pnpm dlx supabase@latest migration up --local
```

Reconstruí la base **local** a partir del historial de migraciones para verificar que la secuencia sea reproducible:

```bash
pnpm dlx supabase@latest db reset --local
```

**Este comando destruye y vuelve a crear la base local**, por lo que se pierde cualquier dato local que no esté representado por las migraciones. Usalo solo en una base descartable y confirmá primero que no haya otros trabajos usando el stack. La opción explícita `--local` limita el flujo a la instancia local; no autoriza resetear una instancia local activa o compartida. En este feature no se ejecutó `db reset`. El seed ficticio queda habilitado para desarrollo local.

## Operaciones con proyectos remotos

El checkout no queda vinculado a un proyecto por configurar `project_id`. Antes de consultar o modificar un proyecto remoto, identificá la referencia y obtené autorización explícita; nunca adivines entre proyectos. Los comandos de reinicio, borrado y cambios ajenos al alcance autorizado no están permitidos.

Como excepción específica de T3, se autorizó usar `innova-fitness-gym` como base remota de prueba. Allí se aplicaron las migraciones versionadas `20261027000000` a `20261027000005` y se ejecutaron únicamente las pruebas T3 con una URL directa provista en el entorno; no se guardó la URL en el repositorio. Esta autorización no se extiende a otros proyectos ni a futuras operaciones.

Cuando se aprueben un proyecto y su esquema en una tarea futura, la secuencia documentada para publicar será:

```bash
pnpm dlx supabase@latest login
pnpm dlx supabase@latest link --project-ref <project-ref>
pnpm dlx supabase@latest db push --linked --dry-run
```

Revisá el resultado de la simulación y obtené autorización explícita antes de aplicar cambios:

```bash
pnpm dlx supabase@latest db push --linked
```

`db push` aplica las migraciones pendientes al proyecto remoto vinculado; usalo solo con autorización explícita para ese destino. Nunca guardes tokens de acceso del CLI en este repositorio ni versionés credenciales. No uses `db reset --linked`: destruye la base de datos remota vinculada.

## Referencias de configuración

- `supabase/config.toml`: etiqueta del proyecto local, configuración de migraciones y seed ficticio local habilitado.
- `supabase/migrations/`: historial SQL ordenado; T1 crea perfil/membresías y limita privilegios directos; T2 agrega clases, reservas, asistencia y acceso separado, con una corrección incremental para re-reserva e identidad al cancelar; T3 agrega progreso privado y métricas personales.
- `supabase/.gitignore`: excluye el estado local generado por el CLI.

Consultá la [referencia de configuración del CLI de Supabase](https://supabase.com/docs/guides/local-development/cli/config) y el [flujo de desarrollo local](https://supabase.com/docs/guides/local-development/cli-workflows).
