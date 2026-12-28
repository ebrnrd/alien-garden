// Draws plants away from the page. One job at a time, in the order they were asked for.
import { Case, Past } from 'virtual:engine';
import type { PictureJob, SoilJob } from './pictures.ts';

Case.week();

const scope = self as unknown as { onmessage: (event: MessageEvent<PictureJob | SoilJob>) => void; postMessage(message: unknown, transfer?: Transferable[]): void };

scope.onmessage = ({ data: job }) => {
  try {
    const canvas = new OffscreenCanvas(1, 1);
    Past.picture(canvas, job);
    const picture = canvas.transferToImageBitmap();
    scope.postMessage({ picture }, [picture]);
  } catch (error) {
    scope.postMessage({ error: String(error) });
  }
};
