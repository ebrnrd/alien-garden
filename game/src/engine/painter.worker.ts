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
    if ('cut' in job && job.cut) {
      const whole = canvas;
      canvas = new OffscreenCanvas(job.cut, whole.height);
      canvas.getContext('2d')!.drawImage(whole, -Math.round((whole.width - job.cut) / 2), 0);
    }
    const picture = canvas.transferToImageBitmap();
    scope.postMessage({ picture }, [picture]);
  } catch (error) {
    scope.postMessage({ error: String(error) });
  }
};
