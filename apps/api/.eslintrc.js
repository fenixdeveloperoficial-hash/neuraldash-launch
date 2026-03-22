module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 2020,
    sourceType:  'module',
    project:     './tsconfig.json',
    tsconfigRootDir: __dirname,
  },
  plugins: ['@typescript-eslint'],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
  ],
  rules: {
    // Allow explicit any when necessary (strict mode already handles most cases)
    '@typescript-eslint/no-explicit-any': 'warn',
    // Allow unused vars prefixed with _ (common in Express middleware)
    '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    // Allow require() in config files
    '@typescript-eslint/no-var-requires': 'off',
    // Consistent return type inference
    '@typescript-eslint/explicit-function-return-type': 'off',
  },
  ignorePatterns: ['dist/', 'node_modules/', '*.js'],
};
