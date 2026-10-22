# Arquitectura — Innova Fitness Gym

App móvil con React Native, Expo Router y Supabase. La organización sigue la convención híbrida: nombres estructurales en inglés y conceptos de negocio en español. El alcance actual deja lista únicamente la característica de autenticación; no incluye dashboard ni lógica del gimnasio.

## Inicio rápido

1. Ejecutá `pnpm install` para instalar dependencias y generar `pnpm-lock.yaml`.
2. Copiá `env.example` a `.env.local` y configurá la URL y la clave anon de Supabase.
3. Ejecutá `pnpm start` y elegí una plataforma en Expo.
4. Antes de abrir un pull request, ejecutá `pnpm calidad`.

## Estructura

```text
src/
  app/                              # Rutas de Expo Router
    (auth)/
      iniciar-sesion.tsx
    _layout.tsx
  components/
    atoms/                          # Primitivas nativas compartidas
      Boton.tsx
  features/
    autenticacion/                  # Única característica inicial
      components/                   # UI propia de autenticación
        FormularioInicioSesion.tsx
      domain/                       # Tipos y puertos puros
        AutenticacionRepository.ts
        Usuario.ts
      screens/
        PantallaInicioSesion.tsx
      index.ts                      # API pública de la característica
      data/                         # Crear al implementar el adaptador
      hooks/                        # Crear al implementar estado de autenticación
  providers/                        # Providers transversales de React
  services/                         # Clientes SDK y servicios externos
  storage/                          # Persistencia local, separada de la red
  theme/                            # Tokens visuales
```

No agregues carpetas vacías `context/`, `navigation/`, `types/`, `utils/` o `validations/` hasta que exista una responsabilidad concreta que justifique su uso. Expo Router descubre rutas bajo `src/app/`; no agregues una segunda librería de navegación.

## Límites

| Área          | Regla                                                                                                                                                                 |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rutas         | Los archivos de `src/app/` componen pantallas de características; no alojan reglas de negocio.                                                                        |
| Features      | Cada capacidad vive en `src/features/<nombre-en-espanol>/`. Importá una característica por su `index.ts`, no por archivos internos.                                   |
| Dominio       | `domain/` contiene entidades, reglas y repositorios abstractos sin imports de React Native ni SDKs.                                                                   |
| Adaptadores   | Cuando se implemente autenticación real, `data/` contendrá el adaptador del repositorio y la conversión de DTOs.                                                      |
| UI            | Componentes de negocio viven en `features/<feature>/components/`; los átomos genéricos y reutilizables viven en `components/atoms/`. Usá React Native y `StyleSheet`. |
| Atomic Design | Aplicalo donde ayude al diseño. No agregues moléculas u organismos vacíos ni muevas componentes solo para cumplir una taxonomía.                                      |
| Servicios     | Supabase y otros SDK viven en `services/`; la UI los consume mediante adaptadores, no directamente.                                                                   |
| Estado remoto | TanStack Query administra caché e invalidación de datos remotos. El estado efímero permanece local salvo que realmente se comparta.                                   |
| Persistencia  | `storage/` contiene persistencia local; mantenela separada de la red.                                                                                                 |
| Tema          | `theme/` es la fuente de verdad para colores, espaciado y tipografía.                                                                                                 |

## Autenticación y Supabase

El cliente Supabase y la persistencia local están preparados, pero todavía no están vinculados a un proyecto real. La pantalla muestra el botón de Google deshabilitado: el flujo OAuth aún no está implementado. Para habilitarlo se necesitan credenciales de Google, URLs de redirección de Expo/Supabase y un adaptador de datos.

La clave anon solo es segura para incluir en una app móvil si las tablas usan Row Level Security correctamente. Nunca incluyas la clave `service_role` en el cliente. Probá las redirecciones OAuth en dispositivos reales antes de publicar.

## Calidad y commits

- `pnpm calidad` ejecuta ESLint, Prettier y TypeScript.
- Husky ejecuta lint-staged antes del commit; Commitlint comprueba el encabezado Conventional Commit.
- Escribí los asuntos de commit en español: `feat(autenticacion): agregar inicio de sesión con Google`.
- GitHub Actions instala con `pnpm install --frozen-lockfile` y ejecuta el mismo control de calidad en pushes y pull requests.

## Fuera del alcance actual

No se implementan Google OAuth, conexión a un proyecto Supabase real, dashboard, clases, reservas, pagos ni funciones administrativas.
