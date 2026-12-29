// Is the window as wide as a computer's? Then the places stand in the bar at the top, and pages use their wide layout (drawn at 1440 x 900).
//   desktop.current: changes by itself when the window does
// Between a phone and this, from 720 px on, some pages already put things side by side.

import { MediaQuery } from 'svelte/reactivity';

export const desktop = new MediaQuery('min-width: 1024px');
