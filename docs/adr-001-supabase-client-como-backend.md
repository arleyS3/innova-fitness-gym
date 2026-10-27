# ADR-001: Uso del cliente de Supabase como backend de la aplicación

- **Estado:** Aceptado
- **Fecha:** 2026-10-26
- **Decisores:** Equipo de Innova Fitness Gym
- **Contexto:** Aplicación móvil desarrollada con React Native y Expo

## Contexto y problema

Innova Fitness Gym necesita autenticar personas usuarias y acceder a datos de la aplicación desde un cliente móvil. Se debe definir si la app se conecta directamente a Supabase mediante `@supabase/supabase-js` o si todas las operaciones deben pasar por un backend propio.

El repositorio ya incorpora el cliente oficial de Supabase y configura autenticación persistida en el dispositivo. La arquitectura documentada ubica SDK externos en `src/services/` y prevé que la UI los consuma mediante adaptadores. El esquema inicial de la aplicación y sus políticas RLS se aprobaron después y se versionan en `supabase/migrations/`.

La decisión debe mantener una separación clara entre autenticación/autorización y presentación, proteger los datos aun cuando las llamadas se originen en un cliente no confiable y evitar exponer credenciales privilegiadas en el bundle móvil.

## Decisión

Usaremos `@supabase/supabase-js` en la aplicación móvil como cliente del backend gestionado por Supabase para autenticación y para las operaciones de datos aprobadas que puedan protegerse mediante Row Level Security (RLS).

El cliente se inicializa de forma centralizada en `src/services/supabaseClient.ts`. Las pantallas y componentes no deben crear clientes Supabase por su cuenta ni acoplarse directamente a sus detalles: las operaciones de dominio se expondrán mediante servicios o adaptadores. La clave pública `anon` y la URL del proyecto se configuran con variables `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY`; esos valores no son secretos y no otorgan permisos por sí mismos.

La seguridad de cada operación se aplica en el backend. Toda tabla accesible desde la app debe tener RLS habilitado y políticas explícitas de mínimo privilegio. La app no se considera una frontera de seguridad: ocultar controles o validar permisos solo en el cliente no protege los datos.

No se incluirán en la app, el repositorio ni variables `EXPO_PUBLIC_*` claves `service_role`, contraseñas de base de datos, secretos OAuth ni tokens administrativos. Cualquier operación que requiera privilegios elevados o secretos se implementará en un entorno confiable del lado servidor (por ejemplo, una Supabase Edge Function), previa evaluación específica.

## Alternativas consideradas

### Backend propio entre la app y Supabase

Un servicio backend propio recibiría las solicitudes de la app y accedería a Supabase.

- **Ventajas:** permite centralizar lógica de negocio y secretos; ofrece una frontera para integraciones o políticas que no deban residir en el cliente.
- **Desventajas:** agrega infraestructura, despliegue, monitoreo y mantenimiento; duplica capacidades ya disponibles en Supabase para autenticación y acceso seguro a datos.
- **Motivo de descarte:** no se justifica como capa obligatoria para las necesidades actuales. Sigue siendo una alternativa válida para casos que requieran lógica privilegiada o coordinación compleja.

### Acceso directo a la base de datos desde la app

Conectar la aplicación a PostgreSQL sin el cliente/API de Supabase.

- **Motivo de descarte:** expondría detalles y credenciales de conexión en un cliente distribuido, y evitaría las capacidades de API y autenticación integradas de Supabase. No es aceptable para esta aplicación.

### Mantener el cliente como única capa de seguridad

Aplicar validaciones y restricciones exclusivamente en la interfaz móvil.

- **Motivo de descarte:** el cliente puede modificarse o invocarse fuera de la interfaz. No constituye un control de acceso; los permisos deben imponerse en el backend mediante RLS y mecanismos del lado servidor.

## Consecuencias

### Positivas

- Aprovechamos autenticación y APIs gestionadas sin operar un backend propio para cada operación.
- La configuración y el ciclo de vida del cliente quedan centralizados y pueden probarse o sustituirse detrás de adaptadores.
- RLS permite aplicar autorización cerca de los datos y mantenerla efectiva independientemente de la interfaz usada.

### Negativas y riesgos

- La seguridad depende de diseñar, revisar y probar correctamente las políticas RLS; una política permisiva puede exponer datos.
- Parte de la lógica de acceso se expresa en políticas y funciones de la plataforma, lo que requiere versionar y revisar cambios junto con la aplicación.
- La app depende de la disponibilidad, límites y contratos de Supabase.
- La clave pública estará disponible para quien inspeccione el bundle. Esto es esperado; la protección debe provenir de RLS, no de mantenerla oculta.

## Reglas de implementación

1. Crear un único cliente compartido mediante `obtenerClienteSupabase()`; no inicializar clientes en componentes.
2. Mantener las llamadas de Supabase detrás de servicios/adaptadores de dominio.
3. Habilitar RLS y definir políticas explícitas antes de exponer una tabla a la app. Revisar tanto lecturas como escrituras y casos sin sesión.
4. Versionar los cambios de esquema y políticas mediante migraciones revisadas; no aplicar cambios de esquema remotos a ciegas.
5. No confiar en validaciones de UI como autorización. Validar también en la base o en una función confiable del servidor.
6. Reservar secretos y operaciones privilegiadas para entornos del lado servidor; nunca usar `service_role` desde la aplicación.
7. Si aparecen requisitos que no puedan implementarse de forma segura o razonable con RLS y servicios de Supabase, proponer un ADR que evalúe una capa backend propia o Edge Functions.

## Alcance y límites

Esta decisión establece el patrón de integración, no aprueba un esquema de datos, políticas RLS concretas, proveedores OAuth ni la implementación de funcionalidades futuras. El estado del esquema y de las migraciones se describe en [Supabase y base de datos: guía para el equipo](./supabase.md); la configuración del cliente y la autenticación se documentan en [Autenticación con Supabase](../supabase-authentication.md).

## Referencias

- [Supabase JavaScript Client](https://supabase.com/docs/reference/javascript/introduction)
- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase API security](https://supabase.com/docs/guides/api/securing-your-api)
- [Michael Nygard, Documenting Architecture Decisions (ADR)](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)
