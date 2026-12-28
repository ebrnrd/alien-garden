// Draws plants away from the page. One job at a time, in the order they were asked for.
import { Case, Past } from 'virtual:engine';
import { guidePicture, type GuideJob } from './guide.ts';
import type { PictureJob, SoilJob } from './pictures.ts';

Case.week();

const scope = self as unknown as { onmessage: (event: MessageEvent<PictureJob | SoilJob | GuideJob>) => void; postMessage(message: unknown, transfer?: Transferable[]): void };

scope.onmessage = ({ data: job }) => {
  try {
    let canvas = new OffscreenCanvas(1, 1);
    if ('guide' in job) canvas = guidePicture(job);
    else Past.picture(canvas, job);
    const picture = canvas.transferToImageBitmap();
    scope.postMessage({ picture }, [picture]);
  } catch (error) {
    scope.postMessage({ error: String(error) });
  }
};
