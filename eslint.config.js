import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

const layer = (name, message) => ({ regex: `(^|/)${name}(/|$)`, message })

const NO_ADAPTERS = layer(
  'adapters',
  'Only the Wallet model and src/main.tsx import adapters (ADR 0006).',
)
const NO_MODEL = layer('model', 'Only the Flow imports the Wallet model (ADR 0006).')
const NO_FLOW = layer('flow', 'Only the View imports the Flow (ADR 0006).')
const NO_VIEW = layer('view', 'Nothing imports the View but src/main.tsx (ADR 0006).')
const NO_API = layer(
  'api',
  'The proxy runs on the server; the app reaches it over fetch (ADR 0008).',
)

const restrict = (...patterns) => ({
  'no-restricted-imports': ['error', { patterns }],
})

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/view/**/*.{ts,tsx}', 'src/main.tsx'],
    extends: [reactHooks.configs.flat['recommended-latest']],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['scripts/**', 'api/**', 'dev/**', '*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
  // Four layers, each importing only the one below (ADR 0006). src/main.tsx wires them together.
  { files: ['src/adapters/**'], rules: restrict(NO_MODEL, NO_FLOW, NO_VIEW, NO_API) },
  { files: ['src/model/**'], rules: restrict(NO_FLOW, NO_VIEW, NO_API) },
  { files: ['src/flow/**'], rules: restrict(NO_ADAPTERS, NO_VIEW, NO_API) },
  { files: ['src/view/**'], rules: restrict(NO_ADAPTERS, NO_MODEL, NO_API) },
  {
    // The Wallet model is pure: no fetch, timer, storage or DOM (ADR 0006).
    files: ['src/model/**'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...['fetch', 'setTimeout', 'setInterval', 'Date', 'localStorage', 'window', 'document'].map(
          (name) => ({ name, message: 'The Wallet model is pure (ADR 0006).' }),
        ),
      ],
    },
  },
)
