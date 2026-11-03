const { defineConfig } = require('eslint/config');
const configuracionExpo = require('eslint-config-expo/flat');
const configuracionPrettier = require('eslint-config-prettier/flat');
const jsdoc = require('eslint-plugin-jsdoc');

module.exports = defineConfig([
  configuracionExpo,
  configuracionPrettier,
  {
    ignores: ['.expo/**', '.visual/**', 'dist/**', 'node_modules/**'],
  },
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { jsdoc },
    settings: {
      jsdoc: { mode: 'typescript' },
    },
    rules: {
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
