# Arquitectura — Innova Fitness Gym

App móvil con React Native, Expo Router y Supabase. La organización sigue la convención híbrida: nombres estructurales en inglés y conceptos de negocio en español. La autenticación está implementada, y también Inicio, Clases, Reservas, Asistencias, Membresía, Progreso, Perfil y Configuración de cuenta en la app del socio, más el pase QR y el escaneo del pase en recepción. El panel de gestión web vive en `src/app/administracion/` y abre sus módulos por capacidad. El esquema de perfiles, membresías, clases, reservas, progreso, permisos y avisos está versionado en `supabase/migrations/`.

## Inicio rápido

1. Ejecutá `pnpm install --frozen-lockfile` para instalar las dependencias con el lockfile compartido.
2. Copiá `env.example` a `.env.local` y configurá la URL y la clave anon de Supabase.
3. Ejecutá `pnpm start` y elegí una plataforma en Expo.
4. Verificá la autenticación con `node --experimental-strip-types --test tests/*.test.mjs`.
5. Si vas a trabajar con migraciones, ejecutá las pruebas de base con `pnpm dlx supabase@latest test db`; consultá [Desarrollo local y migraciones](./docs/supabase-migrations.md).
6. Antes de abrir un pull request, ejecutá `pnpm calidad`.

## Estructura

```text
src/
  app/                              # Rutas de Expo Router
    (auth)/                         # Inicio de sesión, registro, recuperación y callbacks
    (socio)/                        # App del socio: pestañas y pantallas de cuenta
      (tabs)/                       # Inicio, Clases, Progreso y Perfil
      clase/[sesionId].tsx          # Detalle de una clase
      acceso-qr.tsx                 # Pase QR
      asistencias.tsx               # Historial de asistencias
      configuracion-cuenta.tsx      # Datos personales y avisos internos
      membresia.tsx                 # Membresía del socio
      notificaciones.tsx            # Centro de avisos
      reservas.tsx                  # Reservas del socio
    administracion/                 # Panel de gestión del personal, módulo por capacidad
    mi-clase.tsx                    # Sesiones del día y escaneo del coach
    recepcion/                      # Escaneo del pase en recepción
    index.tsx                       # Ruta inicial y verificación de sesión
    _layout.tsx                     # Layout raíz
  components/
    atoms/                          # Primitivas nativas compartidas
    molecules/                      # Composiciones reutilizables
    organisms/                      # Bloques de interfaz compartidos
  features/
    autenticacion/                  # Implementada
      components/                   # UI propia de autenticación
      data/                         # Adaptador de Supabase
      domain/                       # Tipos y puertos puros
      hooks/                        # Estado de sesión y mutaciones
      screens/                      # Pantallas de la característica
      index.ts                      # API pública de la característica
    inicio/                         # Implementada: membresía, métricas y próxima clase
    acceso-qr/                      # Implementada: pase QR efímero emitido por Supabase
    clases/                         # Implementada: catálogo, filtros y reserva
    membresia/                      # Implementada: plan, pagos y opciones
    notificaciones/                 # Implementada: centro de avisos
    perfil/                         # Implementada: perfil y Configuración de cuenta
    progreso/                       # Implementada: peso, objetivo y tendencia
    reservas/                       # Implementada: próximas reservas e historial
    administracion/                 # Implementada: panel web de gestión
    asistencia/                     # Implementada: historial de asistencias del socio
    mi-clase/                       # Implementada: sesiones del día del coach
    recepcion/                      # Implementada: escaneo del pase
  providers/                        # Providers transversales de React
  services/                         # Cliente Supabase y TanStack Query
  storage/                          # Persistencia local de la sesión
  theme/                            # Tokens visuales
```

No agregues carpetas vacías `context/`, `navigation/`, `types/`, `utils/` o `validations/` hasta que exista una responsabilidad concreta que justifique su uso. Expo Router descubre rutas bajo `src/app/`; no agregues una segunda librería de navegación.

## Estado de las features

Estado verificado en `src/features/`:

| Feature          | Estado       | Detalle                                                                                              |
| ---------------- | ------------ | ---------------------------------------------------------------------------------------------------- |
| `autenticacion`  | Implementada | Login, registro, confirmación, recuperación y Google OAuth.                                          |
| `inicio`         | Implementada | Frame `28:986`. Membresía, asistencias del mes, racha semanal y próxima clase con instructor y sala. |
| `acceso-qr`      | Implementada | Pase de un solo uso y 5 minutos emitido por Supabase; el personal lo valida.                         |
| `clases`         | Implementada | Catálogo del frame `28:843` con filtros, instructor, sala, intensidad y reserva desde la tarjeta.    |
| `membresia`      | Implementada | Plan del socio, estado de pagos y opciones de renovación.                                            |
| `notificaciones` | Implementada | Centro de avisos con marcado de lectura y filtro por preferencias.                                   |
| `perfil`         | Implementada | Perfil del socio con avatar y acceso a Configuración de cuenta.                                      |
| `progreso`       | Implementada | Peso, objetivo y tendencia, con formulario para registrar el peso.                                   |
| `reservas`       | Implementada | Próximas reservas, historial y pantalla de reserva confirmada.                                       |
| `administracion` | Implementada | Panel web del personal: módulos por capacidad, agenda y reportes.                                    |
| `asistencia`     | Implementada | Historial de asistencias del socio.                                                                  |
| `mi-clase`       | Implementada | Sesiones del día del coach y escaneo del pase.                                                       |
| `recepcion`      | Implementada | Escaneo del pase en `/recepcion/ingreso`.                                                            |

## Límites

| Área          | Regla                                                                                                                                                                 |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rutas         | Los archivos de `src/app/` componen pantallas de características; no alojan reglas de negocio.                                                                        |
| Features      | Cada capacidad vive en `src/features/<nombre-en-espanol>/`. Importá una característica por su `index.ts`, no por archivos internos.                                   |
| Dominio       | `domain/` contiene entidades, reglas y repositorios abstractos sin imports de React Native ni SDKs.                                                                   |
| Adaptadores   | Todas las características usan adaptadores Supabase en `data/`; `domain/` no importa SDKs ni React Native.                                                            |
| UI            | Componentes de negocio viven en `features/<feature>/components/`; los átomos genéricos y reutilizables viven en `components/atoms/`. Usá React Native y `StyleSheet`. |
| Atomic Design | Aplicalo donde ayude al diseño. No agregues moléculas u organismos vacíos ni muevas componentes solo para cumplir una taxonomía.                                      |
| Servicios     | Supabase y otros SDK viven en `services/`; la UI los consume mediante adaptadores, no directamente.                                                                   |
| Estado remoto | TanStack Query administra caché e invalidación de datos remotos. El estado efímero permanece local salvo que realmente se comparta.                                   |
| Persistencia  | `storage/` contiene persistencia local; mantenela separada de la red.                                                                                                 |
| Tema          | `theme/` es la fuente de verdad para colores, espaciado y tipografía.                                                                                                 |

## Autenticación y Supabase

El cliente se inicializa en `src/services/supabaseClient.ts` a partir de `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY`, definidas en `.env.local`. Las sesiones se persisten con AsyncStorage, se actualizan automáticamente y usan el flujo PKCE.

Inicio de sesión, registro, confirmación de correo, recuperación de contraseña y Google OAuth están implementados. Para probarlos en vivo hacen falta el proyecto Supabase, las redirect URLs permitidas y el proveedor de Google configurado; el procedimiento está en [Autenticación con Supabase](./docs/supabase-authentication.md).

La clave anon solo es segura para incluir en una app móvil si las tablas usan Row Level Security correctamente. Nunca incluyas la clave `service_role` en el cliente. Probá las redirecciones OAuth en dispositivos reales antes de publicar.

## Calidad y commits

- `pnpm calidad` ejecuta ESLint, Prettier y TypeScript.
- Husky ejecuta lint-staged antes del commit y, cuando el commit toca archivos `.ts` o `.tsx`, comprueba los tipos con `pnpm tipos:verificar`; Commitlint comprueba el encabezado Conventional Commit.
- Escribí los asuntos de commit en español: `feat(autenticacion): agregar inicio de sesión con Google`.
- GitHub Actions instala con `pnpm install --frozen-lockfile` y ejecuta el mismo control de calidad en pushes y pull requests.

## Fuera del alcance actual

El panel de gestión, la lógica de negocio de clases, reservas y pagos y las funciones administrativas ya están implementados y documentados acá. Lo que esta guía no cubre es la publicación de la app: la compilación y firma del APK y el despliegue web tienen sus propias guías.

## Documentación

- [DESIGN.md](./DESIGN.md): sistema visual, tokens y reglas de carga con skeletons.
- [CODING_STANDARDS.md](./CODING_STANDARDS.md): convenciones de código.
- [docs/contributing.md](./docs/contributing.md): onboarding paso a paso, migraciones y pull requests.
- [docs/supabase.md](./docs/supabase.md): guía central de Supabase y base de datos.
- [docs/personal-y-roles.md](./docs/personal-y-roles.md): roles de personal, cuentas de demostración y prueba del escaneo de ingreso.
- [docs/panel-administracion.md](./docs/panel-administracion.md): panel web de gestión, módulos, permisos y límites actuales.
- [docs/configuracion-cuenta.md](./docs/configuracion-cuenta.md): datos personales y avisos internos del socio.
