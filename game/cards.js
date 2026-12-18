// Emberfall Duel — the card pool. Four suits, each with its own temperament:
// Ember strikes, Tide mends and draws, Leaf shields, Star bends the rules.
// Every card carries a cost in ember, a big readable value, and one clear effect.

export const SUITS = {
  ember: { icon: '🔥', glyph: '♠', label: 'EMBER', hue: '#ff7a3c', deep: '#7a2408', soft: '#ffd9b8' },
  tide:  { icon: '🌊', glyph: '♥', label: 'TIDE',  hue: '#2fb7d8', deep: '#0a4a63', soft: '#c4eefb' },
  leaf:  { icon: '🍃', glyph: '♣', label: 'LEAF',  hue: '#57c96b', deep: '#14532a', soft: '#d3f4d8' },
  star:  { icon: '✨', glyph: '♦', label: 'STAR',  hue: '#b98cff', deep: '#3d1a78', soft: '#e7dbff' },
};

// kind: strike (damage), shield, mend (heal), draw, drain (damage + heal),
//       surge (gain ember), shatter (damage through shield), ward (shield + draw)
export const POOL = [
  { name: 'Spark Jab',      suit: 'ember', cost: 1, value: 3, kind: 'strike',  text: 'Deal 3 damage.' },
  { name: 'Cinder Bolt',    suit: 'ember', cost: 2, value: 5, kind: 'strike',  text: 'Deal 5 damage.' },
  { name: 'Pyre Lance',     suit: 'ember', cost: 3, value: 8, kind: 'strike',  text: 'Deal 8 damage.' },
  { name: 'Ashen Verdict',  suit: 'ember', cost: 4, value: 11, kind: 'strike', text: 'Deal 11 damage.' },
  { name: 'Glassfire',      suit: 'ember', cost: 2, value: 4, kind: 'shatter', text: 'Deal 4 damage through shield.' },
  { name: 'Kindling',       suit: 'ember', cost: 0, value: 2, kind: 'surge',   text: 'Gain 2 ember this turn.' },

  { name: 'Cooling Rain',   suit: 'tide', cost: 1, value: 4, kind: 'mend',    text: 'Restore 4 life.' },
  { name: 'Deep Current',   suit: 'tide', cost: 2, value: 7, kind: 'mend',    text: 'Restore 7 life.' },
  { name: 'Tidepool Glimpse', suit: 'tide', cost: 1, value: 2, kind: 'draw',  text: 'Draw 2 cards.' },
  { name: 'Undertow',       suit: 'tide', cost: 2, value: 4, kind: 'drain',   text: 'Deal 4 damage, restore 3 life.' },
  { name: 'Moonlit Flood',  suit: 'tide', cost: 3, value: 6, kind: 'drain',   text: 'Deal 6 damage, restore 4 life.' },

  { name: 'Bark Aegis',     suit: 'leaf', cost: 1, value: 5, kind: 'shield',  text: 'Gain 5 shield.' },
  { name: 'Thornwall',      suit: 'leaf', cost: 2, value: 9, kind: 'shield',  text: 'Gain 9 shield.' },
  { name: 'Old Oak Heart',  suit: 'leaf', cost: 3, value: 13, kind: 'shield', text: 'Gain 13 shield.' },
  { name: 'Seedling Guard', suit: 'leaf', cost: 1, value: 3, kind: 'ward',    text: 'Gain 3 shield, draw 1 card.' },
  { name: 'Bramble Snare',  suit: 'leaf', cost: 2, value: 4, kind: 'strike',  text: 'Deal 4 damage.' },

  { name: 'Falling Star',   suit: 'star', cost: 2, value: 6, kind: 'shatter', text: 'Deal 6 damage through shield.' },
  { name: 'Comet Tail',     suit: 'star', cost: 3, value: 7, kind: 'strike',  text: 'Deal 7 damage, draw 1 card.', draw: 1 },
  { name: 'Astral Tithe',   suit: 'star', cost: 1, value: 3, kind: 'drain',   text: 'Deal 3 damage, restore 3 life.' },
  { name: 'Nebula Veil',    suit: 'star', cost: 2, value: 6, kind: 'ward',    text: 'Gain 6 shield, draw 1 card.' },
  { name: 'Supernova',      suit: 'star', cost: 5, value: 14, kind: 'strike', text: 'Deal 14 damage.' },
];

// A 30-card deck: the pool weighted so cheap cards are common, finishers rare.
export function buildDeck(rng) {
  const deck = [];
  for (const card of POOL) {
    const copies = card.cost >= 4 ? 1 : card.cost === 3 ? 2 : 2;
    for (let i = 0; i < copies && deck.length < 34; i++) deck.push({ ...card, uid: deck.length });
  }
  // Fisher–Yates with the supplied rng so screenshot states stay deterministic.
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck.slice(0, 30);
}

export function seededRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
