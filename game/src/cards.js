// Emberfall card pool. Four suits, each with its own temperament:
// Ember burns, Tide mends and draws, Thorn guards and bites back,
// Stone endures. A card's `value` is its headline number; resonance
// (the second card of a suit in one turn) adds +2 to it.

export const SUITS = {
  ember: { name: 'Ember', color: '#ff7a3c', deep: '#7a2408', glow: 'rgba(255,122,60,.55)' },
  tide:  { name: 'Tide',  color: '#4fc3d9', deep: '#0d4256', glow: 'rgba(79,195,217,.5)' },
  thorn: { name: 'Thorn', color: '#8fd45e', deep: '#2c5214', glow: 'rgba(143,212,94,.5)' },
  stone: { name: 'Stone', color: '#e8c476', deep: '#5e4716', glow: 'rgba(232,196,118,.5)' },
};

// kind: attack | block | heal | draw | mixed (uses atk/blk/heal/draw/thorns fields)
export const POOL = [
  { id: 'spark',    name: 'Spark Jab',     suit: 'ember', cost: 0, atk: 3,  text: 'Deal 3 damage.' },
  { id: 'cinder',   name: 'Cinder Slash',  suit: 'ember', cost: 1, atk: 6,  text: 'Deal 6 damage.' },
  { id: 'dart',     name: 'Ember Dart',    suit: 'ember', cost: 1, atk: 4, draw: 1, text: 'Deal 4 damage.\nDraw a card.' },
  { id: 'pyre',     name: 'Pyre Lance',    suit: 'ember', cost: 2, atk: 10, text: 'Deal 10 damage.' },
  { id: 'nova',     name: 'Ashfall Nova',  suit: 'ember', cost: 3, atk: 15, text: 'Deal 15 damage.' },
  { id: 'wind',     name: 'Second Wind',   suit: 'tide',  cost: 1, heal: 6, text: 'Restore 6 life.' },
  { id: 'current',  name: 'Deep Current',  suit: 'tide',  cost: 1, draw: 2, text: 'Draw 2 cards.' },
  { id: 'riptide',  name: 'Riptide',       suit: 'tide',  cost: 2, atk: 7, heal: 3, text: 'Deal 7 damage.\nRestore 3 life.' },
  { id: 'moonwell', name: 'Moonwell',      suit: 'tide',  cost: 2, heal: 10, text: 'Restore 10 life.' },
  { id: 'bramble',  name: 'Bramble Guard', suit: 'thorn', cost: 1, blk: 7, thorns: 2, text: 'Gain 7 block.\nThorns 2.' },
  { id: 'briar',    name: 'Briar Lash',    suit: 'thorn', cost: 1, atk: 5, blk: 3, text: 'Deal 5 damage.\nGain 3 block.' },
  { id: 'thornwall',name: 'Thornwall',     suit: 'thorn', cost: 2, blk: 11, thorns: 3, text: 'Gain 11 block.\nThorns 3.' },
  { id: 'skin',     name: 'Stone Skin',    suit: 'stone', cost: 1, blk: 8,  text: 'Gain 8 block.' },
  { id: 'boulder',  name: 'Boulder',       suit: 'stone', cost: 2, atk: 9,  text: 'Deal 9 damage.' },
  { id: 'aegis',    name: 'Granite Aegis', suit: 'stone', cost: 2, blk: 14, text: 'Gain 14 block.' },
  { id: 'quake',    name: 'Quake',         suit: 'stone', cost: 3, atk: 11, blk: 6, text: 'Deal 11 damage.\nGain 6 block.' },
];

const byId = Object.fromEntries(POOL.map((c) => [c.id, c]));
export const cardById = (id) => byId[id];

// The 24-card deck both duelists draw from (the Warden's copies carry
// ash-dark names when revealed).
const RECIPE = [
  ['spark', 2], ['cinder', 3], ['dart', 2], ['pyre', 2], ['nova', 1],
  ['wind', 2], ['current', 2], ['riptide', 1], ['moonwell', 1],
  ['bramble', 2], ['briar', 2], ['thornwall', 1],
  ['skin', 2], ['boulder', 1], ['aegis', 1], ['quake', 1],
];

let uid = 1;
export function buildDeck(rng) {
  const deck = [];
  for (const [id, n] of RECIPE) {
    for (let i = 0; i < n; i++) deck.push({ ...byId[id], uid: uid++ });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export const WARDEN_NAMES = {
  spark: 'Ash Flick', cinder: 'Grave Cinder', dart: 'Soot Dart',
  pyre: 'Funeral Pyre', nova: 'The Long Ashfall', wind: 'Cold Breath',
  current: 'Undertow', riptide: 'Drowning Tide', moonwell: 'Black Moonwell',
  bramble: 'Grave Bramble', briar: 'Briar of Teeth', thornwall: 'Wall of Thorns',
  skin: 'Tombstone Skin', boulder: 'Falling Headstone', aegis: 'Crypt Aegis',
  quake: 'Gravequake',
};
