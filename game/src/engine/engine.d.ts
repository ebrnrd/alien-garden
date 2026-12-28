// What the game knows about the drawing code (scripts/engine-plugin.ts). Only what is used is described here.
declare module 'virtual:engine' {
  /** Size of a case in plant pixels, and the row where the ground is */
  export const CW: number;
  export const CH: number;
  export const GROUND: number;
  export const Case: {
    /** Soil dries and leaves fade at the pace of the slow test. Call it once, before anything is drawn */
    week(): void;
  };
  export const Past: {
    picture(canvas: OffscreenCanvas | HTMLCanvasElement, job: import('./pictures.ts').PictureJob): void;
  };
}
