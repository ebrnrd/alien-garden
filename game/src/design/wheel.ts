// Going from one thing to the next with a mouse wheel or two fingers on a trackpad: one step at a time, however far it turns.
//   const wheel = steps((by) => ...);  put it on the element as onwheel. by: 1 down or to the right, -1 up or to the left

const ENOUGH = 40; // pixels. A wheel turns by about 100 at once, a trackpad by a few
const REST = 450; // milliseconds after a step in which nothing counts
const PAUSE = 120; // without an event for so long, it is a new movement

export function steps(go: (by: -1 | 1) => void) {
  let sum = 0;
  let last = 0; // when the last event came, and how strong it was
  let strength = 0;
  let stepped = 0;
  /** A trackpad goes on by itself for a while, weaker and weaker: that is not a new movement */
  let fading = false;
  return (event: WheelEvent) => {
    if (event.ctrlKey) return; // zooms the page
    const way = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const far = way * (event.deltaMode ? 40 : 1); // some browsers count in lines
    const now = event.timeStamp;
    if (now - last > PAUSE || Math.abs(far) > 1.5 * strength) fading = false;
    if (now - last > PAUSE || far * sum < 0) sum = 0;
    last = now;
    strength = Math.abs(far);
    if (fading || now - stepped < REST) return;
    sum += far;
    if (Math.abs(sum) < ENOUGH) return;
    go(sum > 0 ? 1 : -1);
    sum = 0;
    stepped = now;
    fading = true;
  };
}
