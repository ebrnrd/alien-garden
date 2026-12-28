// Keeps text at the size it was designed with.
// Some phones and apps enlarge the text of a page but not its boxes, gaps and icons, following the font size chosen in the phone's settings.
// Then everything gets crammed. So: measure how much bigger letters get, and ask for that much smaller ones (--text-zoom in tokens.css).

const LETTERS = 40;
const ASKED = 100; // pixels
const LETTER = 0.6; // every letter of DM Mono is this wide, compared to its size

function measure() {
  const probe = document.createElement('span');
  probe.textContent = '0'.repeat(LETTERS);
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = `position: absolute; visibility: hidden; white-space: pre; font: 500 ${ASKED}px 'DM Mono'`;
  document.body.append(probe);
  const zoom = probe.getBoundingClientRect().width / (LETTERS * ASKED * LETTER);
  probe.remove();
  // Tiny differences come from rounding, huge ones would be a mistake
  const right = Math.abs(zoom - 1) < 0.02 || !(zoom > 0.4 && zoom < 4) ? 1 : zoom;
  document.documentElement.style.setProperty('--text-zoom', right.toFixed(3));
}

/** Loads the font, then sets the size. Wait for it before showing anything, so that nothing jumps. If the font takes too long, it goes on without */
export async function fitText() {
  const font = document.fonts.load("500 16px 'DM Mono'").then((found) => found.length > 0 && measure(), () => {});
  // The size may have been changed in the phone's settings meanwhile
  document.addEventListener('visibilitychange', () => document.hidden || document.fonts.check("500 16px 'DM Mono'") && measure());
  await Promise.race([font, new Promise((go) => setTimeout(go, 1500))]);
}
