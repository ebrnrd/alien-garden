// Where everything stands on the system page, for any size of screen. On a phone as drawn in Figma at 360 x 800 (the page is 739 high without the bar);
// on a lower screen all moves closer together, on a wide one the planets stand side by side. All in pixels.

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const limit = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/** Of a planet's picture, the planet itself is about this much, from its middle to its edge. The rest is for clouds and moons */
export const DISC = 0.345;
/** How much lower the star reaches on the welcome */
export const LOWER = 94;
const SIZES = [162, 200, 181]; // of the planets' pictures
const WIDE = 720;

export function planOf(width: number, height: number, count: number) {
  const room = limit((height - 580) / (739 - 580)); // 0 on a low screen, 1 where all is as drawn
  const edge = mix(112, 142, room); // lowest point of the star
  const unit = mix(46, 63, room);
  const radius = Math.max(1.27 * width, width ** 2 / (8 * 45)); // so flat that the buttons in the corners still stand on it
  const free = height - edge;
  const wide = width >= WIDE;
  const between = count > 1 ? 1 / (count - 1) : 0;

  const column = Math.min(width, 440);
  const left = (width - column) / 2;
  const planets = Array.from({ length: count }, (_, i) => {
    const size = Math.round(SIZES[i % SIZES.length] * (wide ? 1.1 : 1) * mix(0.8, 1, room));
    if (wide) {
      const x = width / 2 + (i - (count - 1) / 2) * Math.min(width / count, 400);
      const y = edge + free * (0.25 + 0.24 * i * between);
      return { x, y, size, info: { x: x - 110, y: y + size * DISC + 20, width: 220 } };
    }
    const y = edge + free * (0.27 + 0.542 * i * between);
    return { x: left + 57.5, y, size, info: { x: left + 157, y, width: column - 157 - 16 } };
  });
  // The orbits go through the planets
  const middle = { x: width / 2, y: wide ? edge - radius : -130 };
  const orbits = planets.map(({ x, y }) => Math.hypot(x - middle.x, y - middle.y));

  return { width, height, wide, edge, unit, radius, planets, middle, orbits, near: mix(74, 87, room), apart: Math.min(0.6 * width, 380) };
}
export type Plan = ReturnType<typeof planOf>;

/** The facts beside the planets, as centres: each at its planet, unless they would run into each other or off the page. heights: how high they are */
export function besides({ planets, height }: Plan, heights: number[]) {
  const GAP = 10;
  const tops = planets.map(({ info }, i) => info.y - (heights[i] ?? 0) / 2);
  // From the bottom up they make room, and once more down again in case the top one was pushed too far
  for (let i = tops.length - 1; i >= 0; i--) tops[i] = Math.min(tops[i], (i === tops.length - 1 ? height : tops[i + 1]) - GAP - (heights[i] ?? 0));
  for (let i = 1; i < tops.length; i++) tops[i] = Math.max(tops[i], tops[i - 1] + (heights[i - 1] ?? 0) + GAP);
  return tops.map((top, i) => top + (heights[i] ?? 0) / 2);
}

/** One planet up close: as large as fits between the star and its panel, which starts at top. FULL is the DISC of the planets that fill their picture most */
const FULL = 0.42;
export function closeUp({ width, near }: Plan, top: number) {
  const size = Math.round(limit((top - near - 40) / (2 * FULL), 120, Math.min(width - 2, 400)));
  return { size, y: (near + top) / 2 + 6 };
}
