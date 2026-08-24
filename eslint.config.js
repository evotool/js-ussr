const ecmascript = require('@evojs/eslint-plugin/configs/ecmascript').default;
const typescript = require('@evojs/eslint-plugin/configs/typescript').default;
const react = require('@evojs/eslint-plugin/configs/react').default;
const globals = require('globals');
const { resolve } = require('node:path');

// Конфигурация для JavaScript файлов
const javascriptConfig = {
  ...ecmascript,
  ...react,
  files: ['**/*.{js,jsx}'],
  plugins: {
    ...ecmascript.plugins,
    ...react.plugins,
  },
  languageOptions: {
    ...ecmascript.languageOptions,
    ...react.languageOptions,
    // ecmaVersion: 2021,
    parserOptions: {
      ...ecmascript.languageOptions?.parserOptions,
      ...react.languageOptions?.parserOptions,
    },
    globals: {
      ...globals.browser,
      ...globals.node,
    },
  },
  settings: {
    ...ecmascript.settings,
    ...react.settings,
  },
  rules: {
    ...ecmascript.rules,
    ...react.rules,
    'lodash/prefer-lodash-typecheck': 'off',
    'import/no-extraneous-dependencies': [
      'warn',
      {
        packageDir: [__dirname, resolve(__dirname, 'core'), resolve(__dirname, 'cli')],
      },
    ],
  },
};

// Конфигурация для TypeScript файлов с кастомными правилами
const typescriptConfig = {
  ...ecmascript,
  ...react,
  ...typescript,
  files: ['**/*.{ts,tsx}'],
  plugins: {
    ...ecmascript.plugins,
    ...react.plugins,
    ...typescript.plugins,
  },
  languageOptions: {
    ...ecmascript.languageOptions,
    ...react.languageOptions,
    ...typescript.languageOptions,
    // ecmaVersion: 2021,
    parserOptions: {
      ...ecmascript.languageOptions?.parserOptions,
      ...react.languageOptions?.parserOptions,
      ...typescript.languageOptions?.parserOptions,
      project: 'tsconfig.json',
    },
    globals: {
      ...globals.browser,
      ...globals.node,
    },
  },
  settings: {
    ...ecmascript.settings,
    ...react.settings,
    ...typescript.settings,
  },
  rules: {
    ...ecmascript.rules,
    ...react.rules,
    ...typescript.rules,
    'lodash/prefer-lodash-typecheck': 'off',
    'import/no-extraneous-dependencies': [
      'warn',
      {
        packageDir: [__dirname, resolve(__dirname, 'core'), resolve(__dirname, 'cli')],
      },
    ],
  },
};

module.exports = [
  { ignores: ['**/dist/', 'node_modules/'] },
  javascriptConfig,
  typescriptConfig,
];
