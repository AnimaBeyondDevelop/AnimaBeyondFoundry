module.exports = {
  'src/**/*.ts': 'eslint --fix --cache',
  // Funcion: lint-staged NO anade los nombres de archivo, asi tsc usa tsconfig.json.
  // Sin `bash -c`, funciona igual en Windows, WSL y Linux.
  'src/**/*.{ts,tsx}': () => 'tsc --noEmit --pretty'
};
