const { defineConfig } = require('eslint/config');
const configuracionExpo = require('eslint-config-expo/flat');
const configuracionPrettier = require('eslint-config-prettier/flat');

module.exports = defineConfig([
  configuracionExpo,
  configuracionPrettier,
  {
    ignores: ['.expo/**', 'dist/**', 'node_modules/**'],
  },
]);
