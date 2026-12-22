/// <reference types="vitest/config" />
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Wpisuje do service workera listę plików i numer wydania, żeby gra działała offline. */
const offline = (): Plugin => ({
  name: 'offline', apply: 'build',
  closeBundle() {
    const files = readdirSync('dist', { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
      .map((f) => './' + `${f.parentPath}/${f.name}`.replaceAll('\\', '/').replace(/^dist\//, ''))
      .filter((f) => !/sw\.js$|\.nojekyll$|\.woff$/.test(f) && !f.includes('/.git/'));
    const sw = readFileSync('dist/sw.js', 'utf8').replace('__BUILD__', Date.now().toString(36)).replace('__FILES__', JSON.stringify(['./', ...files]));
    writeFileSync('dist/sw.js', sw);
  },
});

export default defineConfig({
  base: './',
  plugins: [offline()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
    rollupOptions: { output: { manualChunks: (id: string) => (id.includes('node_modules/phaser') ? 'phaser' : undefined) } },
  },
  server: { port: 5396 },
  preview: { port: 5397 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
