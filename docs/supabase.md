# Supabase y base de datos: guía para el equipo

Esta es la **página de entrada** para configurar Supabase, desarrollar cambios de base de datos y encontrar las guías detalladas. Las migraciones SQL se versionan en Git; cada colaborador usa su propia cuenta para operar el proyecto remoto.

## Decisiones y propuestas

- [ADR-001: Uso del cliente de Supabase como backend](./adr-001-supabase-client-como-backend.md)
- [Propuesta del modelo de datos y reglas de negocio](./propuesta-modelo-datos-perfil-membresias-progreso.md) — reglas acordadas y esquema implementado por migraciones T1–T3.

## Empezar según lo que necesitás

| Necesidad                                                     | Guía                                                       |
| ------------------------------------------------------------- | ---------------------------------------------------------- |
| Clonar el proyecto, instalar dependencias y configurar la app | [Empezar a contribuir](./contributing.md)                  |
| Entender la arquitectura y el estado de las features          | [Arquitectura](../ARCHITECTURE.md)                         |
| Consultar tokens, componentes y reglas visuales               | [Sistema de diseño](../DESIGN.md)                          |
| Revisar las convenciones de código                            | [Estándares de código](../CODING_STANDARDS.md)             |
| Crear, probar y aplicar migraciones                           | [Desarrollo local y migraciones](./supabase-migrations.md) |
| Configurar inicio de sesión, redirect URLs y OAuth            | [Autenticación con Supabase](./supabase-authentication.md) |

## Acceso y credenciales

Hay dos accesos distintos:

- **La app:** usa `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` en `.env.local`. La clave pública permite inicializar el cliente; no concede permisos para administrar la base. Las variables `EXPO_PUBLIC_*` se incluyen en el cliente, así que nunca pongas allí `service_role`, contraseñas ni tokens.
- **El Supabase CLI contra el proyecto remoto:** cada colaborador inicia sesión con su propia cuenta. Una persona administradora debe agregarlo al proyecto con los permisos adecuados. El `project-ref` identifica el proyecto, pero no otorga acceso. No compartan cuentas, contraseñas de base de datos ni personal access tokens.

Para trabajar únicamente con una instancia local, se necesita Docker; para ejecutar la app contra el proyecto de prueba remoto, no hace falta Docker. El flujo del CLI está detallado en la [guía de migraciones](./supabase-migrations.md).

## Reglas del equipo para cambios de esquema

1. El cambio responde a una funcionalidad y a un modelo de datos revisados; no agregues tablas o columnas por anticipado solo porque aparecen en una propuesta de diseño.
2. Creá una migración nueva en `supabase/migrations/`, incluí los cambios SQL y las políticas RLS necesarias, y probala antes de abrir el PR.
3. Revisá la migración junto con el código que la usa. La simulación `db push --linked --dry-run` ayuda a revisar el impacto remoto; solo una persona autorizada aplica cambios a la base compartida.
4. Una migración ya compartida o aplicada no se edita para cambiar el historial. Los cambios posteriores van en nuevas migraciones.
5. No elimines columnas o tablas sin revisar dependencias y datos. Si hay datos que conservar, planificá la transición en pasos y obtené aprobación antes de una operación destructiva.
6. Cada tabla expuesta a la app debe tener RLS y políticas coherentes con el acceso previsto. No asumas que ocultar una pantalla protege los datos.

## Estado actual de este repositorio

- `supabase/config.toml` configura el CLI local, pero no vincula por sí solo un proyecto remoto.
- `supabase/migrations/` contiene el esquema de la aplicación para perfil/membresías, clases/asistencias y progreso privado.
- La base remota de prueba compartida `innova-fitness-gym` tiene aplicadas las migraciones #00–#05 y es el destino de prueba del equipo. Cualquier cambio remoto nuevo requiere autorización explícita.
- Las pruebas pgTAP viven en `supabase/tests/`; el comando para ejecutarlas está en la [guía de migraciones](./supabase-migrations.md#ejecutar-las-pruebas-de-base).
- Si la base remota ya contiene tablas creadas fuera del historial de migraciones, coordiná primero cómo establecer una migración inicial y alinear el historial. No ejecutes `db push` a ciegas.

## Referencias útiles

| Recurso                                                                                                              | Para qué sirve                                                                |
| -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [`env.example`](../env.example)                                                                                      | Nombres de las variables públicas que necesita la app; contiene placeholders. |
| [`supabase/config.toml`](../supabase/config.toml)                                                                    | Configuración del CLI local.                                                  |
| [`supabase/migrations/`](../supabase/migrations/)                                                                    | Historial SQL versionado de cambios de esquema.                               |
| [`src/services/supabaseClient.ts`](../src/services/supabaseClient.ts)                                                | Inicialización del cliente Supabase en la app.                                |
| [Documentación oficial del Supabase CLI](https://supabase.com/docs/guides/local-development/cli)                     | Comandos, configuración y flujos del CLI.                                     |
| [Documentación oficial de Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) | Cómo proteger filas con políticas RLS.                                        |
