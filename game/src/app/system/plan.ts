// Where everything stands on the system page, for any size of screen. On a phone as drawn in Figma at 360 x 800 (the page is 739 high without the bar);
// on a lower screen all moves closer together, but never closer than GAP: then the planets can be scrolled. On a wide one they stand side by side. All in pixels.

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const limit = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/** Of a planet's picture, the planet itself is about this much, from its middle to its edge. The rest is for clouds and moons */
export const DISC = 0.345;
/** How much lower the star reaches on the welcome */
export const LOWER = 94;
const SIZES = [162, 200, 181]; // of the planets' pictures
const AIR = 0.45; // of its picture: from a planet's middle to the end of its soft edge, which must not touch the next one
const CLEAR = 8; // between two of these edges
const LEAST = 0.85; // on a phone planets get at most this much smaller to keep apart. If that is not enough, the page scrolls
const MIDDLE = 0.541; // of the way from the star down to the bar: around it the planets stand on a phone
const STEP = 0.271; // from one to the next
const TWO = 0.34; // when there are only two
const WIDE = 720;
const COMPUTER = 1024; // as in design/desktop.ts
const LARGEST = 1500; // the star's radius on a computer: it ends in the black at both sides, however wide the window is
const GAP = 24; // between one planet with its facts and the next
const BELOW = 16; // the last one

/** facts: how high the facts of each planet are, once that is known */
export function planOf(width: number, height: number, count: number, facts: number[]) {
  const room = limit((height - 580) / (739 - 580)); // 0 on a low screen, 1 where all is as drawn
  const edge = mix(112, 142, room); // lowest point of the star
  const unit = mix(46, 63, room);
  const radius = width >= COMPUTER ? LARGEST : Math.max(1.27 * width, width ** 2 / (8 * 45)); // so flat that the buttons in the corners still stand on it. A computer has none there
  const free = height - edge;
  const wide = width >= WIDE;
  const between = count > 1 ? 1 / (count - 1) : 0;

  // Four need the room down to the bar
  const [first, step] = count > 3 ? [0.27, 0.63 * between] : count === 2 ? [MIDDLE - TWO / 2, TWO] : [MIDDLE - (STEP * (count - 1)) / 2, STEP];
  const column = Math.min(width, 440);
  const left = (width - column) / 2;
  const full = (i: number) => SIZES[i % SIZES.length] * (wide ? 1.1 : 1) * mix(0.8, 1, room);
  const pairs = Array.from({ length: wide ? 0 : Math.max(0, count - 1) }, (_, i) => (free * step - CLEAR) / (AIR * (full(i) + full(i + 1))));
  const less = limit(Math.min(1, ...pairs), LEAST);
  const planets = Array.from({ length: count }, (_, i) => {
    const size = Math.floor(full(i) * less);
    if (wide) {
      const x = width / 2 + (i - (count - 1) / 2) * Math.min(width / count, 400);
      const y = edge + free * (0.25 + 0.24 * i * between);
      return { x, y, size, info: { x: x - 110, y: y + size * DISC + 24, width: 220 } };
    }
    const y = edge + free * (first + step * i);
    return { x: left + 57.5, y, size, info: { x: left + 161, y, width: column - 161 - 16 } };
  });
  const length = Math.max(height, makeRoom());
  // The orbits go through the planets
  const middle = { x: width / 2, y: wide ? edge - radius : -130 };
  const orbits = planets.map(({ x, y }) => Math.hypot(x - middle.x, y - middle.y));

  /** Moves the planets apart where they are too close. Returns how much height all of it needs */
  function makeRoom() {
    if (wide) return Math.max(0, ...planets.map(({ info }, i) => info.y + (facts[i] ?? 0) + BELOW));
    const half = planets.map(({ size }, i) => Math.max(size * DISC, (facts[i] ?? 0) / 2));
    // From the middle of one to the middle of the next: neither the facts nor the planets may touch
    const apart = (i: number) => Math.max(((facts[i - 1] ?? 0) + (facts[i] ?? 0)) / 2 + GAP, AIR * (planets[i - 1].size + planets[i].size) + CLEAR);
    const set = (i: number, y: number) => (planets[i].y = planets[i].info.y = y);
    // From the last one up they make room below, then from the first one down again. The first stays clear of the star
    for (let i = count - 1; i >= 0; i--) set(i, Math.min(planets[i].y, i === count - 1 ? height - BELOW - half[i] : planets[i + 1].y - apart(i + 1)));
    for (let i = 0; i < count; i++) set(i, Math.max(planets[i].y, i ? planets[i - 1].y + apart(i) : edge + 0.6 * unit + half[0]));
    const end = () => (count ? planets[count - 1].y + half[count - 1] + BELOW : 0);
    // If it has to be scrolled anyway, the star's rays don't need to reach the first one
    if (end() > height) for (let i = 0; i < count; i++) set(i, planets[i].y + unit);
    return end();
  }

  return { width, height, length, wide, edge, unit, radius, planets, middle, orbits, near: mix(74, 87, room), apart: Math.min(0.6 * width, width >= COMPUTER ? 440 : 380) };
}
export type Plan = ReturnType<typeof planOf>;

/** The star's picture: its lower edge, and around that room for its rays. Only as wide as the star is there, in the middle of the page */
export function starIn({ width, edge, radius, unit }: Plan) {
  const rays = 2.1 * unit;
  const y = edge + LOWER - radius;
  const beside = Math.max(0, Math.floor(width / 2 - Math.sqrt((radius + rays) ** 2 - y ** 2))); // stays black
  const across = width - 2 * beside;
  return { width: across, height: Math.round(edge + LOWER + rays), x: across / 2, y, radius, unit };
}

/** One planet up close: as large as fits between the star and its panel, which starts at top. FULL is the DISC of the planets that fill their picture most */
const FULL = 0.42;
export function closeUp({ width, near }: Plan, top: number) {
  const computer = width >= COMPUTER;
  const size = Math.round(limit((top - near - (computer ? 12 : 40)) / (2 * FULL), 120, Math.min(width - 2, computer ? 530 : 400)));
  return { size, y: (near + top) / 2 + 6 };
}
