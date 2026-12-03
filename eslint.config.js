const { defineConfig } = require('eslint/config');
const configuracionExpo = require('eslint-config-expo/flat');
const configuracionPrettier = require('eslint-config-prettier/flat');
const jsdoc = require('eslint-plugin-jsdoc');

module.exports = defineConfig([
  configuracionExpo,
  configuracionPrettier,
  {
    // `supabase/functions` es código Deno: tiene su propio runtime y tipos.
    ignores: [
      '.expo/**',
      '.visual/**',
      'dist/**',
      'node_modules/**',
      'supabase/functions/**',
      '.worktrees/**',
    ],
  },
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { jsdoc },
    settings: {
      jsdoc: { mode: 'typescript' },
    },
    rules: {
      // Intl.DateTimeFormat lanza TypeError si se mezclan dateStyle/timeStyle con
      // componentes de fecha u hora (hour, minute, ...). Node, JSC y Hermes coinciden.
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "NewExpression[callee.property.name='DateTimeFormat'] > ObjectExpression:has(> Property[key.name=/^(dateStyle|timeStyle)$/]):has(> Property[key.name=/^(weekday|era|year|month|day|hour|minute|second|dayPeriod|fractionalSecondDigits|timeZoneName)$/])",
          message:
            'Intl.DateTimeFormat no acepta dateStyle/timeStyle junto con hour, minute u otro componente: usá timeStyle para la hora.',
        },
      ],
      'jsdoc/check-alignment': 'error',
      'jsdoc/check-param-names': 'error',
      'jsdoc/no-types': 'error',
      'jsdoc/require-description': 'error',
      'jsdoc/require-hyphen-before-param-description': 'error',
      'jsdoc/require-param-description': 'error',
      'jsdoc/require-returns-description': 'error',
      'jsdoc/require-param-type': 'off',
      'jsdoc/require-returns-type': 'off',
    },
  },
  {
    files: [
      'src/components/**/*.{ts,tsx}',
      'src/features/**/*.{ts,tsx}',
      'src/providers/**/*.{ts,tsx}',
      'src/services/**/*.{ts,tsx}',
    ],
    rules: {
      'jsdoc/require-jsdoc': [
        'error',
        {
          publicOnly: true,
          require: {
            ArrowFunctionExpression: false,
            ClassDeclaration: true,
            ClassExpression: false,
            FunctionDeclaration: true,
            FunctionExpression: false,
            MethodDefinition: false,
          },
          contexts: ['TSInterfaceDeclaration', 'TSMethodSignature', 'TSTypeAliasDeclaration'],
        },
      ],
    },
  },
]);
