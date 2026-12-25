import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/**
 * Ensures root `game.json` is always emitted into `dist/game.json`
 * so `play.builderclub.io` can read game metadata during review and listing.
 */
function emitGameMetaPlugin(): Plugin {
  return {
    name: 'emit-game-meta',
    generateBundle() {
      const source = readFileSync(resolve(__dirname, 'game.json'), 'utf-8');
      this.emitFile({
        type: 'asset',
        fileName: 'game.json',
        source,
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [emitGameMetaPlugin()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        controllerCheck: resolve(__dirname, 'controller-check.html'),
      },
    },
  },
});
