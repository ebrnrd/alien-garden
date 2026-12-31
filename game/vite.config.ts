import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import { content, recipes } from './scripts/content-plugin.ts';
import { engine } from './scripts/engine-plugin.ts';
import { isSlow, slowPage } from './scripts/slow-test.ts';

// Two pages: the game, and the gallery of all components. The dashboard (tools/dashboard) is not among them on purpose: it only works while developing
const PAGES: Record<string, string> = { game: 'index.html', gallery: 'gallery.html' };

// 'npm run build:online' makes the version to put online as a page of its own: only the game, and files that find each other wherever they are put
// 'npm run build:slow' makes the second slow test the same way: the game with other rules for care (scripts/slow-test.ts)
const isOnline = (mode: string) => mode === 'online' || isSlow(mode);
export default defineConfig(({ mode }) => ({
  base: isOnline(mode) ? './' : '/',
  plugins: [svelte(), engine(isSlow(mode)), recipes(isSlow(mode)), content(), ...(isSlow(mode) ? [slowPage()] : [])],
  worker: { format: 'es', plugins: () => [engine(isSlow(mode))] },
  build: {
    outDir: isOnline(mode) ? `dist/${mode}` : 'dist',
    rolldownOptions: { input: isOnline(mode) ? 'index.html' : PAGES },
  },
}));
