// The numbers that shape how the game feels, in content/numbers.json. The recipe tool changes them (its page Numbers).
// The rules of plants and of the shared world are in ../../prototype, which stays as it is: scripts/engine-plugin.ts puts these numbers in their place.
export interface Numbers {
  /** Days, only travel is in hours. stay: at a star; travel: to the next one; late: a seed can still be taken so long after its discovery, if that was after the departure; vote: on a plant's name */
  ship: { stay: number; travel: number; late: number; vote: number };
  seeds: { held: number };
  /** perPlayer: plants of a star for each active player; most: of one star */
  plants: { perPlayer: number; most: number };
  /** Days a plant needs with good care */
  growing: { fewest: number; most: number };
  /** drying: how fast, times 4 % a day for soil that is half wet */
  water: { drying: number };
  /** limit: so many full harms a plant can bear for ever; slow: how slowly it weakens and recovers */
  trouble: { limit: number; slow: number };
  /** far: how fast the difficulty rises when the climate is far from the middle; other: this part of the plants is a level easier, and as many a level harder; levels: [picky, tough] sliders */
  difficulty: { far: number; other: number; levels: Record<string, [number, number]> };
  /** In steps of 5 °C or 25 %, to each side. perfect: this part of it does no harm at all */
  tolerance: { narrow: number; medium: number; wide: number; perfect: number };
  /** From this part of a perfect life on */
  grades: { S: number; A: number; B: number; C: number };
  /** One plant in so many. 0: none */
  rare: { coat: number; turned: number; shut: number; floats: number };
}

/** What the numbers were when the page Numbers was made */
export const FIRST_NUMBERS: Numbers = {
  ship: { stay: 14, travel: 1, late: 4, vote: 4 },
  seeds: { held: 3 },
  plants: { perPlayer: 1, most: 750 },
  growing: { fewest: 3, most: 7 },
  water: { drying: 3 },
  trouble: { limit: 2.5, slow: 3 },
  difficulty: { far: 1.35, other: 0.2, levels: { 1: [0, 3], 2: [0, 2], 3: [1, 1], 4: [2, 0], 5: [3, 0] } },
  tolerance: { narrow: 0.6, medium: 1.2, wide: 2, perfect: 0.4 },
  grades: { S: 0.97, A: 0.84, B: 0.7, C: 0.5 },
  rare: { coat: 20, turned: 25, shut: 30, floats: 80 },
};
