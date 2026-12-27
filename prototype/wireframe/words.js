// The two lists of trial words for plant names (the same as in prototype/catalogue).
const Words = (() => {
  const list = s => [...new Set(s.split(', '))].sort();
  return {
    first: list('Amber, Hollow, Silent, Pale, Winter, Salt, Low, Glass, Long, Bent, Soft, Night, Quiet, Slow, Thin, Far, Crooked, Tangled, Velvet, Folded, Upside-down, Enormous, Half, Pointed, Woven, Dusty, Unfinished, Striped, Borrowed, Grumpy, Shy, Patient, Sleepy, Nervous, Smug, Lonely, Cheerful, Confused, Stubborn, Jealous, Homesick, Bored, Hopeful, Dramatic, Foggy, Midnight, Tuesday, Thunder, Morning, Drizzle, Eclipse, Yesterday’s, Frozen, Twilight, Sunday, Late, Eternal, Windblown, Noble, Forgotten, Suspicious, Humble, Royal, Secret, Honest, Famous, Retired, Clever, Polite, Wandering, Ancient, Ordinary, Reluctant'),
    second: list('lantern, bell, comb, coil, feather, ember, thistle, whisper, crown, needle, reed, spoon, ladder, veil, anchor, fork, beard, tongue, rib, elbow, heart, knuckle, eyelash, spine, shoulder, tooth, ear, fist, shadow, skeleton, umbrella, teapot, chandelier, broom, trumpet, curtain, compass, pillow, suitcase, heron, moth, snail, octopus, badger, beetle, goose, eel, hedgehog, crab, owl, spider, whale, toad, lizard, widow, uncle, queen, baker, ghost, professor, twin, sailor, neighbour, giant, dancer, thief, grandmother, prophet, janitor')
  };
})();
if (typeof module !== 'undefined') module.exports = Words;
