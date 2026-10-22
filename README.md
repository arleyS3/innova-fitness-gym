# Innova Fitness Gym

App móvil multiplataforma con React Native, Expo Router y Supabase. Incluye inicio de sesión por correo/contraseña y Google OAuth con PKCE; para probar la autenticación en vivo hay que configurar un proyecto Supabase y el proveedor. Registro y recuperación de contraseña, junto con las demás pantallas del gimnasio, siguen siendo placeholders.

## Tecnologías utilizadas y para qué sirven

| Tecnología                                   | Uso en el proyecto                                                                                                                         |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Expo SDK 58, React Native y React**        | Ejecutar la aplicación móvil y reutilizar la interfaz entre plataformas.                                                                   |
| **Expo Router**                              | Resolver la navegación por archivos desde `src/app/`, incluidas las rutas de autenticación y las pestañas.                                 |
| **TypeScript**                               | Tipar pantallas, servicios, dominio y datos para detectar errores antes de ejecutar la app.                                                |
| **TanStack Query**                           | Administrar consultas y mutaciones asíncronas, como la sesión actual y el inicio de sesión.                                                |
| **Supabase JS**                              | Conectar el cliente con Supabase Auth; requiere la URL y la clave pública del proyecto.                                                    |
| **AsyncStorage**                             | Persistir localmente la sesión de Supabase en el dispositivo.                                                                              |
| **Zod**                                      | Validar el formato del correo y las credenciales antes de enviarlas.                                                                       |
| **Expo Linking y WebBrowser**                | Abrir Google OAuth y volver a la app mediante el callback de PKCE.                                                                         |
| **Expo Font, Outfit y Plus Jakarta Sans**    | Cargar las tipografías usadas por el diseño de Innova Fitness.                                                                             |
| **React Native `StyleSheet` y `src/theme/`** | Aplicar estilos nativos y mantener tokens compartidos de color, espaciado y tipografía.                                                    |
| **Supabase CLI**                             | Levantar una instancia local y crear migraciones SQL. El flujo está documentado, pero todavía no hay esquema de la app ni migraciones SQL. |
| **pnpm 11.9.0**                              | Instalar y administrar dependencias con el lockfile compartido del proyecto.                                                               |
| **ESLint, Prettier y TypeScript**            | Revisar lint, formato y tipos mediante `pnpm calidad`.                                                                                     |
| **Node.js `node:test`**                      | Ejecutar pruebas de validación de credenciales y del contrato del repositorio de autenticación.                                            |
| **Husky, lint-staged y Commitlint**          | Ejecutar verificaciones sobre archivos staged y validar el encabezado de los commits.                                                      |

La arquitectura separa las rutas (`src/app/`), las características de negocio (`src/features/`) y el tema compartido (`src/theme/`). Las migraciones locales y sus límites están explicados en [docs/supabase-migrations.md](./docs/supabase-migrations.md); el flujo de autenticación está en [docs/supabase-authentication.md](./docs/supabase-authentication.md).

## Preparar el entorno de desarrollo

### 1. Instalar los requisitos

- **Git**, para clonar el repositorio y ejecutar los hooks de commits.
- **Node.js 22**, la versión mayor que usa la integración continua.
- **pnpm 11.9.0**, la versión declarada en `package.json`.

Si ya tenés Node.js, podés instalar pnpm con:

```bash
npm install --global pnpm@11.9.0
```

Comprobá las versiones antes de continuar:

```bash
node --version
pnpm --version
```

### 2. Instalar las dependencias

Cloná el repositorio si todavía no lo hiciste y abrí una terminal en su carpeta raíz, donde está `package.json`. Desde la carpeta que contiene el proyecto:

```bash
cd innova-fitness-gym
pnpm install --frozen-lockfile
```

Usá pnpm para mantener el archivo `pnpm-lock.yaml` compartido con el equipo. La instalación también configura Husky mediante el script `prepare`.

### 3. Configurar las variables de entorno

Copiá el archivo de ejemplo en la raíz del proyecto:

```bash
# Linux / macOS
cp env.example .env.local
```

En PowerShell:

```powershell
Copy-Item env.example .env.local
```

Completá `.env.local` con los datos del proyecto Supabase del equipo, o de un proyecto propio para desarrollo:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Podés obtener la URL y la clave anon en la configuración de API del proyecto en Supabase. Los valores de `env.example` son ejemplos: no conectan a un backend real.

> Las variables `EXPO_PUBLIC_*` se incluyen en el cliente: no son secretos. Nunca uses una clave `service_role`. El acceso a los datos debe protegerse con Row Level Security (RLS) en Supabase. No subas `.env.local` al repositorio.

La interfaz se puede abrir sin conectar un proyecto Supabase, pero para iniciar sesión necesitás configurar valores reales. Google OAuth también requiere habilitar el proveedor y permitir las URLs de redirección correspondientes; consultá la guía de [autenticación](./docs/supabase-authentication.md).

### 4. Iniciar la aplicación

```bash
pnpm start
```

Expo inicia el servidor de desarrollo y muestra las opciones disponibles en la terminal. Elegí cómo abrir la app:

| Plataforma              | Requisito                                                                                            | Comando directo               |
| ----------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------- |
| Web                     | Navegador; es la opción más simple para una primera comprobación                                     | `pnpm web`                    |
| Android                 | Android Studio con SDK y un emulador iniciado, o un dispositivo con depuración USB configurada       | `pnpm android`                |
| iOS                     | macOS con Xcode y un simulador instalado                                                             | `pnpm ios`                    |
| Dispositivo con Expo Go | Una versión de Expo Go compatible con el SDK de Expo del proyecto y acceso al servidor de desarrollo | `pnpm start` y escanear el QR |

Para Expo Go por red local, conectá la computadora y el teléfono a la misma red. Si Expo Go informa que el SDK no es compatible, necesitás una versión compatible o un development build; configurar ese build no forma parte de este inicio rápido.

**Resultado esperado:** la app abre la pantalla de inicio de sesión. Sin credenciales reales, las solicitudes de autenticación no pueden completarse; Google además necesita el proveedor y las URLs de redirección configurados. Registro y recuperación de contraseña siguen siendo placeholders.

### 5. Verificar que el entorno quedó listo

```bash
pnpm calidad
```

Este comando ejecuta ESLint, la comprobación de formato con Prettier y la comprobación de tipos con TypeScript. No prueba la conexión con Supabase ni el inicio de sesión.

- [ ] Node.js y pnpm tienen las versiones indicadas.
- [ ] Las dependencias se instalaron sin errores.
- [ ] Existe `.env.local`; sus valores son reales si vas a usar Supabase.
- [ ] La pantalla de inicio de sesión abre en la plataforma elegida.
- [ ] `pnpm calidad` termina sin errores.

## Comandos de desarrollo

| Comando                  | Para qué sirve                                 |
| ------------------------ | ---------------------------------------------- |
| `pnpm start`             | Iniciar Expo y elegir una plataforma           |
| `pnpm web`               | Abrir la versión web                           |
| `pnpm android`           | Abrir en Android                               |
| `pnpm ios`               | Abrir en el simulador de iOS                   |
| `pnpm analizar`          | Ejecutar ESLint                                |
| `pnpm analizar:corregir` | Aplicar las correcciones automáticas de ESLint |
| `pnpm formatear`         | Aplicar Prettier; modifica archivos            |
| `pnpm formato:verificar` | Revisar el formato sin modificar archivos      |
| `pnpm tipos:verificar`   | Comprobar tipos sin generar archivos           |
| `pnpm calidad`           | Ejecutar los tres controles de calidad         |

## Problemas frecuentes

- **`pnpm` no se reconoce:** verificá su instalación y que esté en el `PATH`; volvé a abrir la terminal después de instalarlo.
- **Expo no toma cambios de `.env.local`:** detené el servidor y volvé a iniciarlo. Si persiste un problema de caché, ejecutá `pnpm start --clear`.
- **El teléfono no conecta:** comprobá la red local y que el firewall permita acceder al servidor de Expo. Podés usar `pnpm web` para comprobar la app sin depender del teléfono.
- **No abre Android o iOS:** comprobá que el emulador o simulador esté instalado y disponible. El simulador de iOS requiere macOS.
- **Falla el formato:** ejecutá `pnpm formatear`, revisá los cambios y volvé a ejecutar `pnpm calidad`.

## Commits y documentación

Husky ejecuta lint-staged antes de cada commit y Commitlint valida el encabezado Conventional Commit. Escribí el asunto en español, por ejemplo:

```text
feat(autenticacion): agregar inicio de sesión con Google
```

Consultá [ARCHITECTURE.md](./ARCHITECTURE.md) para conocer la estructura y los límites actuales, y [CODING_STANDARDS.md](./CODING_STANDARDS.md) para las convenciones de código.
