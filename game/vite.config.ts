import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import { content, recipes } from './scripts/content-plugin.ts';
import { engine } from './scripts/engine-plugin.ts';

// Two pages: the game, and the gallery of all components. The recipe tool (tools/recipes) is not among them on purpose: it only works while developing
const PAGES: Record<string, string> = { game: 'index.html', gallery: 'gallery.html' };

// 'npm run build:online' makes the version to put online as a page of its own: only the game, and files that find each other wherever they are put
export default defineConfig(({ mode }) => ({
  base: mode === 'online' ? './' : '/',
  plugins: [svelte(), engine(), recipes(), content()],
  worker: { format: 'es', plugins: () => [engine()] },
  build: {
    outDir: mode === 'online' ? 'dist/online' : 'dist',
    rolldownOptions: { input: mode === 'online' ? 'index.html' : PAGES },
  },
}));
