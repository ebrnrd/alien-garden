// Moving pictures of planets, drawn away from the page (preview.worker.ts), so nothing on it ever waits for them.
import type { PreviewMessage } from './preview.worker.ts';

export function previews(canvases: HTMLCanvasElement[]) {
  const worker = new Worker(new URL('./preview.worker.ts', import.meta.url), { type: 'module' });
  const send = (message: PreviewMessage, away: Transferable[] = []) => worker.postMessage(message, away);
  const away = canvases.map((canvas) => canvas.transferControlToOffscreen());
  send({ canvases: away, still: matchMedia('(prefers-reduced-motion: reduce)').matches }, away);
  const visible = () => send({ hidden: document.hidden });
  document.addEventListener('visibilitychange', visible);
  return {
    /** The planets, as text. There can be fewer than canvases */
    show: (specs: string[]) => send({ specs }),
    stop() {
      document.removeEventListener('visibilitychange', visible);
      worker.terminate();
    },
  };
}
