# Innova Fitness Gym

Scaffold móvil con React Native, Expo Router y Supabase. La única característica inicial es autenticación; Google OAuth todavía no está conectado.

## Empezar

```bash
pnpm install
cp env.example .env.local
pnpm start
```

Completá `.env.local` con la URL y la clave anon de Supabase antes de usar el cliente. No incluyas una clave `service_role` en la app.

## Calidad de código

```bash
pnpm calidad
```

Husky ejecuta lint-staged antes de cada commit y Commitlint valida el encabezado Conventional Commit. Escribí el asunto en español, por ejemplo:

```text
feat(autenticacion): agregar inicio de sesión con Google
```

Consultá [ARCHITECTURE.md](./ARCHITECTURE.md) y [CODING_STANDARDS.md](./CODING_STANDARDS.md).
