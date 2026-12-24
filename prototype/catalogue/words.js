// The words plant names are made of: one from FIRST, one from SECOND. All of them are trial words, to be replaced.
// To change them, edit the lists: words are separated by commas, groups can be added or renamed. A name uses the words as they are written here.
// Any first word can meet any second word, so watch for unlucky pairs.
'use strict';
const Words = (() => {
  const FIRST = {
    Look: 'Crooked, Hollow, Tangled, Velvet, Folded, Upside-down, Enormous, Half, Pointed, Woven, Dusty, Glass, Unfinished, Striped, Borrowed',
    Mood: 'Grumpy, Shy, Patient, Sleepy, Nervous, Smug, Lonely, Cheerful, Confused, Stubborn, Jealous, Homesick, Bored, Hopeful, Dramatic',
    'Weather and time': 'Foggy, Midnight, Tuesday, Thunder, Winter, Morning, Drizzle, Eclipse, Yesterday\u2019s, Frozen, Twilight, Sunday, Late, Eternal, Windblown',
    Character: 'Noble, Forgotten, Suspicious, Humble, Royal, Secret, Honest, Famous, Retired, Clever, Polite, Wandering, Ancient, Ordinary, Reluctant',
  };
  const SECOND = {
    Body: 'Beard, Tongue, Rib, Elbow, Heart, Knuckle, Eyelash, Spine, Shoulder, Tooth, Ear, Fist, Shadow, Whisper, Skeleton',
    Things: 'Lantern, Ladder, Umbrella, Teapot, Anchor, Chandelier, Broom, Trumpet, Curtain, Compass, Pillow, Bell, Crown, Needle, Suitcase',
    Animals: 'Heron, Moth, Snail, Octopus, Badger, Beetle, Goose, Eel, Hedgehog, Crab, Owl, Spider, Whale, Toad, Lizard',
    People: 'Widow, Uncle, Queen, Baker, Ghost, Professor, Twin, Sailor, Neighbour, Giant, Dancer, Thief, Grandmother, Prophet, Janitor',
  };
  const split = o => Object.fromEntries(Object.entries(o).map(([k, s]) => [k, s.split(', ')]));
  return { FIRST: split(FIRST), SECOND: split(SECOND) };
})();
