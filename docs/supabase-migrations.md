# Desarrollo local y migraciones con Supabase

Este repositorio contiene la configuración del CLI de Supabase **solo para desarrollo local**. No define un esquema de aplicación, no contiene migraciones SQL ni está vinculado a un proyecto remoto de Supabase.

Para las variables de autenticación del cliente y el flujo de inicio de sesión actual, consultá [Autenticación con Supabase](./supabase-authentication.md).

## Requisitos previos

- Tiene que estar iniciado Docker Desktop u otro entorno compatible con Docker.
- Usá la versión de pnpm fijada en el repositorio. El CLI se ejecuta con `pnpm dlx`; no se agrega como dependencia del proyecto.
- La primera vez que inicies la instancia local, se descargan las imágenes de los servicios de Supabase.

El `project_id` de `supabase/config.toml` es una etiqueta del proyecto local, no una referencia a un proyecto remoto. La configuración desactiva la carga de seeds porque todavía no hay datos de seed aprobados. Por ahora, la carpeta de migraciones contiene solo su README.

## Iniciar la instancia local

Desde la raíz del proyecto:

```bash
pnpm dlx supabase@latest start
pnpm dlx supabase@latest status
```

El CLI muestra las URL y las claves de los servicios locales. Para conectar la app de Expo a esta instancia, guardá la URL local de la API y la clave pública `anon` en el archivo ignorado `.env.local`, con los nombres de variables existentes: `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Nunca guardes una clave `service_role`, un personal access token ni credenciales reales en archivos versionados o en variables de cliente `EXPO_PUBLIC_`.

Cuando termines, detené los servicios locales:

```bash
pnpm dlx supabase@latest stop
```

## Crear y verificar una migración

Agregá un esquema únicamente después de aprobar el modelo de datos y las políticas de acceso:

```bash
pnpm dlx supabase@latest migration new <descriptive-name>
```

El CLI crea un archivo SQL con marca de tiempo en `supabase/migrations/`. Escribí ahí el cambio de esquema aprobado, revisá el SQL (incluidas las operaciones que puedan borrar datos) y versioná la migración junto con el cambio que la requiere.

Reconstruí la base **local** a partir del historial de migraciones para verificar que la secuencia sea reproducible:

```bash
pnpm dlx supabase@latest db reset --local
```

**Este comando destruye y vuelve a crear la base local**, por lo que se pierde cualquier dato local que no esté representado por las migraciones. La opción explícita `--local` limita el flujo a la instancia local. La carga de seeds está desactivada hasta que se aprueben datos de seed y se cambie la configuración de forma intencional.

## Los proyectos remotos quedan fuera de alcance

No se proporcionaron una referencia de proyecto remoto, un esquema de base de datos ni autorización para modificar un proyecto remoto. No ejecutes comandos remotos como parte de esta tarea.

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

`db push` aplica las migraciones pendientes al proyecto remoto vinculado. Nunca guardes tokens de acceso del CLI en este repositorio ni versionés credenciales. No uses `db reset --linked`: destruye la base de datos remota vinculada.

## Referencias de configuración

- `supabase/config.toml`: etiqueta del proyecto local, configuración de migraciones y carga de seeds desactivada.
- `supabase/migrations/`: migraciones SQL ordenadas y con marca de tiempo; todavía no se agregó ningún esquema.
- `supabase/.gitignore`: excluye el estado local generado por el CLI.

Consultá la [referencia de configuración del CLI de Supabase](https://supabase.com/docs/guides/local-development/cli/config) y el [flujo de desarrollo local](https://supabase.com/docs/guides/local-development/cli-workflows).
