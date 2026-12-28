import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import { engine } from './scripts/engine-plugin.ts';

export default defineConfig({
  plugins: [svelte(), engine()],
  worker: { format: 'es', plugins: () => [engine()] },
  build: {
    // Two pages: the game, and the gallery of all components
    rolldownOptions: { input: { game: 'index.html', gallery: 'gallery.html' } },
  },
});
