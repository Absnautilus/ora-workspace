import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactHooks from 'eslint-plugin-react-hooks'

export default tseslint.config(
  { ignores: ['dist', 'test-results', 'tests'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  jsxA11y.flatConfigs.strict,
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // autoFocus è usato solo all'apertura di finestre e della ricerca, dove è l'azione attesa.
      'jsx-a11y/no-autofocus': 'off',
      // Le etichette avvolgono il campo e un testo annidato in due span.
      'jsx-a11y/label-has-associated-control': ['error', { depth: 3 }],
    },
  },
)
