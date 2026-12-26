import { defineConfig } from 'vite';
import copy from 'rollup-plugin-copy';
import path from 'path';

export default defineConfig({
  css: {
    preprocessorOptions: {
      scss: {
        api: 'modern-compiler'
      }
    }
  },
  resolve: {
    alias: {
      '@module': path.resolve(__dirname, './src/module'),
      '@assets': path.resolve(__dirname, './src/assets')
    }
  },
  // Vitest (`npm run test:run`): legacy tests use jest-style globals and read
  // `game.system.id` at import time, which `jest.setup.js` stubs.
  test: {
    globals: true,
    setupFiles: ['./jest.setup.js'],
    exclude: ['integration/**', 'node_modules/**', 'dist/**']
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: true,
    minify: false,
    lib: {
      name: 'animabf',
      entry: 'src/animabf.mjs',
      formats: ['es']
    },
    rollupOptions: {
      output: {
        preserveModules: true,
        preserveModulesRoot: 'src',
        entryFileNames: ({ name: fileName }) => {
          return `${fileName}.js`;
        },
        assetFileNames: 'animabf.[ext]'
      }
    }
  },
  plugins: [
    copy({
      targets: [
        { src: 'src/assets', dest: 'dist' },
        { src: 'src/lang', dest: 'dist' },
        { src: 'packs', dest: 'dist' },
        { src: 'src/templates', dest: 'dist' },
        { src: 'src/system.json', dest: 'dist' },
        { src: 'src/template.json', dest: 'dist' }
      ],
      hook: 'writeBundle'
    })
  ]
});
