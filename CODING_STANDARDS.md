# Convención de nomenclatura — Innova Fitness Gym

Adoptamos una **convención híbrida: inglés técnico + español de dominio**. La arquitectura y los patrones conservan términos reconocibles para React Native; las entidades, acciones y conceptos del gimnasio se expresan en español.

## Reglas

| Elemento                 | Convención                              | Ejemplo                                                |
| ------------------------ | --------------------------------------- | ------------------------------------------------------ |
| Carpetas arquitectónicas | Inglés, minúsculas                      | `features/`, `domain/`, `data/`, `hooks/`, `services/` |
| Componentes de negocio   | Español, `PascalCase`                   | `FormularioInicioSesion`                               |
| Variables y estado       | Español, `camelCase`                    | `usuarioActual`                                        |
| Funciones y métodos      | Verbo de negocio en español             | `obtenerUsuario()`                                     |
| Interfaces y entidades   | Concepto de negocio en español          | `Usuario`, `Credenciales`                              |
| Patrones técnicos        | Sufijo en inglés                        | `AutenticacionProvider`, `UsuarioRepository`           |
| Hooks propios            | Prefijo `use` + dominio español         | `useAutenticacion()`                                   |
| Props propias            | Español                                 | `titulo`, `deshabilitado`                              |
| Props de librerías       | Nombre original                         | `onPress`, `disabled`                                  |
| Tokens visuales          | Inglés estructural                      | `theme/colors.ts`, `theme/spacing.ts`                  |
| Constantes               | `UPPER_SNAKE_CASE`; concepto en español | `MAXIMO_INTENTOS`                                      |
| Commits                  | Conventional Commit + asunto en español | `feat: agregar inicio de sesión`                       |

## Reglas de consistencia

- Los identificadores se escriben sin tildes ni `ñ`; por ejemplo, `Autenticacion`, `Sesion` y `contrasena`.
- No mezcles traducciones para un mismo patrón: elegí `Repository`, no alternes con `Repositorio`; elegí `Provider`, no alternes con `Proveedor`.
- Los nombres de SDK, APIs, props de librerías, paquetes y archivos requeridos por herramientas conservan su forma oficial.
- Expo Router requiere convenciones como `src/app/`, `_layout.tsx`, `index.tsx` y `+not-found.tsx`; no las traduzcas.
- Las carpetas de arquitectura se crean cuando contienen una responsabilidad real. No agregues capas vacías por anticipado.
- Los comentarios propios se escriben en español y solo cuando aportan contexto que el código no expresa.

## Ejemplos

```ts
export interface UsuarioRepository {
  obtenerPorId(id: string): Promise<Usuario>;
  guardar(usuario: Usuario): Promise<void>;
}

export function useAutenticacion() {
  const usuarioActual = null;
  return { usuarioActual, estaAutenticado: usuarioActual !== null };
}
```

Commitlint valida la estructura Conventional Commit y el tipo (`feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`). La detección automática del idioma del asunto no está configurada; el asunto en español es una regla del equipo.
