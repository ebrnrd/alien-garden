// Playing a plant's life: day moves on by itself, or is moved by hand. Used by its page in the diary and when it is completed.
const PACE = 1100; // milliseconds a day lasts

export class Playback {
  /** The moment that is shown, in days. Infinity: the end */
  day = $state(Infinity);
  playing = $state(false);
  #frame = 0;
  #length: () => number;
  constructor(length: () => number) {
    this.#length = length;
  }

  stop = () => {
    cancelAnimationFrame(this.#frame);
    this.playing = false;
  };
  set = (day: number) => {
    this.stop();
    this.day = day;
  };
  /** From where it stands, or from the start if it is at its end. onend: only if nobody stops it */
  play = (onend?: () => void) => {
    this.stop();
    let x = this.day >= this.#length() - 0.01 ? 0 : this.day;
    let last = 0;
    const step = (time: number) => {
      if (last) x += (time - last) / PACE;
      last = time;
      if (x >= this.#length()) {
        this.set(Infinity);
        return onend?.();
      }
      this.day = Math.max(0.03, x);
      this.#frame = requestAnimationFrame(step);
    };
    this.playing = true;
    this.#frame = requestAnimationFrame(step);
  };
  toggle = () => (this.playing ? this.stop() : this.play());
  /** Runs back to the seed within so many milliseconds */
  rewind = (duration: number, onend: () => void) => {
    this.stop();
    const from = performance.now();
    const step = (time: number) => {
      const t = Math.min(1, Math.max(0, (time - from) / duration));
      this.day = Math.max(0.03, this.#length() * (1 - t * t * (3 - 2 * t)));
      if (t < 1) this.#frame = requestAnimationFrame(step);
      else onend();
    };
    this.playing = true;
    this.#frame = requestAnimationFrame(step);
  };
}
