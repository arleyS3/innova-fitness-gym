# Empezar a contribuir

> Índice principal: [Supabase y base de datos: guía para el equipo](./supabase.md).

Esta guía prepara el entorno para trabajar en Innova Fitness Gym y conectarse al proyecto de prueba compartido de Supabase. Las migraciones se versionan como archivos SQL en Git; no se comparten contraseñas ni tokens personales.

## Documentación del proyecto

- [Arquitectura](../ARCHITECTURE.md): estructura, límites y estado de las features.
- [Estándares de código](../CODING_STANDARDS.md): convenciones de implementación.
- [Sistema de diseño](../DESIGN.md): tokens, componentes y reglas visuales.
- [Supabase y base de datos](./supabase.md): índice de la documentación de Supabase.
- [APK de Android](./release-android.md): compilar, firmar y publicar el APK desde la integración continua.
- [Reservas](./reservas.md): reglas de reserva, cancelación y cupos.
- [Historial de asistencias](./historial-asistencias.md): cómo se registra y se consulta la asistencia.

## Requisitos

Instalá:

- **Git**, para clonar el repositorio.
- **Node.js 22** y **pnpm 11.9.0**, para instalar dependencias y ejecutar Expo. La versión de pnpm está declarada en `package.json`.
- **Docker Desktop** o un entorno compatible con Docker, solo si vas a levantar Supabase localmente para probar migraciones.

No hace falta instalar Supabase CLI globalmente: se ejecuta con `pnpm dlx` cuando se necesita. Para usar el proyecto remoto desde el CLI también necesitás una cuenta de Supabase agregada al proyecto con permisos suficientes. El acceso a la app no concede esos permisos.

## Preparar y ejecutar la app

1. Cloná el repositorio y entrá en su carpeta:

   ```bash
   git clone <repository-url>
   cd innova-fitness-gym
   ```

2. Instalá las dependencias con la versión fijada por el proyecto:

   ```bash
   pnpm install --frozen-lockfile
   ```

3. Copiá la plantilla de variables y completala con la URL y la clave pública `anon` del proyecto de prueba:

   ```bash
   cp env.example .env.local
   ```

   En PowerShell:

   ```powershell
   Copy-Item env.example .env.local
   ```

   El archivo debe tener valores como estos, reemplazados por los datos reales del proyecto:

   ```dotenv
   EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=<publishable-anon-key>
   ```

   Pedí esos dos valores por el canal seguro que use el equipo. No reemplaces la clave `anon` por `service_role`. Las variables `EXPO_PUBLIC_*` se incluyen en el bundle de la app y no son secretos. `.env.local` está excluido de Git: nunca lo subas al repositorio.

4. Iniciá Expo:

   ```bash
   pnpm start
   ```

   Para abrir la versión web podés usar `pnpm web`. Reiniciá Expo después de cambiar variables de entorno.

### Abrir la app en Expo Go

1. Instalá Expo Go desde la tienda de aplicaciones del teléfono.
2. Conectá la computadora y el teléfono a la misma red.
3. Ejecutá `pnpm start` y escaneá el código QR con la cámara (iOS) o desde Expo Go (Android).
4. Si la red aísla los dispositivos o el firewall bloquea la conexión, usá `pnpm start --tunnel`.
5. Si Expo Go informa un SDK incompatible, actualizá Expo Go. Si la versión de la tienda no coincide con el SDK del proyecto, necesitás un development build; configurarlo queda fuera de este onboarding.

También podés usar `pnpm web`, `pnpm android` y `pnpm ios`. El simulador de iOS requiere macOS.

## Trabajar con migraciones

Las migraciones aprobadas se guardan en `supabase/migrations/` y se comparten mediante commits y pull requests. No se versionan cambios manuales hechos directamente en el Dashboard como sustituto de una migración.

### Crear y probar una migración local

Desde la raíz del repositorio:

```bash
pnpm dlx supabase@latest migration new <nombre-descriptivo>
pnpm dlx supabase@latest start
```

Editá el archivo SQL generado en `supabase/migrations/`. Revisá cuidadosamente el SQL y probalo contra la instancia local antes de proponerlo. Para reconstruir la base local a partir de todas las migraciones:

```bash
pnpm dlx supabase@latest db reset --local
```

**`db reset --local` borra y vuelve a crear la base local.** No lo uses para la base compartida ni para una base remota.

### Aplicar migraciones al proyecto remoto de prueba

Solo las personas con acceso al proyecto y permiso para modificar su base deben aplicar migraciones remotas. Cada integrante usa su propia cuenta de Supabase; no compartan el personal access token ni la contraseña de base de datos de otra persona.

```bash
pnpm dlx supabase@latest login
pnpm dlx supabase@latest link --project-ref <project-ref>
pnpm dlx supabase@latest db push --linked --dry-run
```

Revisá la simulación. Si confirma los cambios esperados y tenés autorización del equipo, aplicalos:

```bash
pnpm dlx supabase@latest db push --linked
```

La URL y la clave `anon` configuradas para Expo **no autentican el CLI ni habilitan migraciones remotas**. Para obtener acceso al proyecto, pedíselo a una persona administradora del equipo; el `project-ref` identifica el proyecto, pero tampoco concede acceso.

> **Proyecto con esquema preexistente:** antes de aplicar migraciones, el historial del CLI debe coincidir con el esquema remoto actual. Si las tablas se crearon manualmente o desde el Dashboard, detenete y coordiná con quien mantiene Supabase para incorporar una migración inicial y alinear el historial. No ejecutes `db push` a ciegas.

Las migraciones iniciales de perfil, membresías, clases, reservas y progreso están en `supabase/migrations/`. Consultá [Desarrollo local y migraciones con Supabase](./supabase-migrations.md) para el flujo local y [Autenticación con Supabase](./supabase-authentication.md) para la configuración de inicio de sesión.

### Ejecutar las pruebas de base

Las pruebas de base son archivos pgTAP en `supabase/tests/`. Con la instancia local activa, ejecutá todas:

```bash
pnpm dlx supabase@latest test db
```

Para ejecutar un solo archivo, agregá su ruta al final:

```bash
pnpm dlx supabase@latest test db supabase/tests/<archivo>.test.sql
```

También se pueden ejecutar contra la base remota de prueba con una URL directa:

```bash
pnpm dlx supabase@latest test db --db-url "$SUPABASE_DB_URL"
```

Usá `--db-url` solo si una persona administradora te proporciona la URL por un canal seguro y autoriza explícitamente la ejecución. En PowerShell, la variable se lee con `$env:SUPABASE_DB_URL`. Nunca ejecutes estas pruebas contra producción. Si la resolución de pgTAP falla en la base remota, coordiná con quien mantiene Supabase en lugar de cambiar extensiones o `search_path` por tu cuenta.

## Ramas y pull requests

La rama de integración es `test`. Creá tu rama desde `test` y abrí el pull request contra `test`; `main` se reserva para decisiones explícitas de release.

- Usá Conventional Commits con asunto en español, por ejemplo `feat(inicio): conectar datos de membresía`.
- Asigná una sola etiqueta `type:*` por pull request.
- Referenciá el issue con `Refs #<issue>`; usá una referencia de cierre solo si el merge debe cerrar el issue.
- Incluí las pruebas y la documentación junto con el código.
- Antes de pedir revisión, ejecutá `pnpm calidad`, las pruebas de autenticación y las pruebas de base cuando cambiaste migraciones.

Cada pull request compila además un APK de prueba en GitHub Actions (`apk.yml`), que podés descargar desde los artefactos de la ejecución. Las versiones se publican con un tag `v*` sobre `main`; los pasos y los secretos de firma están en la guía del [APK de Android](./release-android.md).

## Antes de proponer cambios

Ejecutá los controles del proyecto:

```bash
pnpm calidad
node --experimental-strip-types --test tests/*.test.mjs
```

Incluí en tu pull request las migraciones SQL junto con el cambio que las necesita. No subas archivos `.env*` con valores reales, tokens, claves `service_role` ni credenciales de base de datos.
