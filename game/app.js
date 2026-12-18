// Emberfall Duel — turn-based card duel against the Lantern Keeper.
// Spend ember each turn to play cards from hand; chain one suit twice in a
// turn for Resonance (+2 to that card's value). Reduce the Keeper's life to
// zero before your own lantern goes dark. Shield absorbs damage first.
import { SUITS, POOL, buildDeck, seededRng } from './cards.js';

const $ = (id) => document.getElementById(id);
const MAX_LIFE = 32;
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const rng = seededRng(Number(params.get('seed') || 7));

let S;
let audio = null, muted = false;

function freshSide() {
  return { life: MAX_LIFE, shield: 0, ember: 3, emberMax: 3, hand: [], deck: buildDeck(rng), lastSuit: null };
}
function newGame() {
  S = { you: freshSide(), foe: freshSide(), round: 1, turn: 'you', over: false, played: null, log: [], stats: { dealt: 0, taken: 0, cards: 0 } };
  draw(S.you, 5); draw(S.foe, 5);
  say('sys', 'The Keeper lights the ninth gate. Your move, Wanderer.');
}
function draw(side, n) {
  for (let i = 0; i < n; i++) {
    if (!side.deck.length) { side.life -= 2; continue; } // fatigue: empty deck burns life
    if (side.hand.length < 7) side.hand.push(side.deck.pop());
  }
}
function say(who, text) { S.log.unshift({ who, text }); S.log = S.log.slice(0, 4); }

function tone(freq, dur = 0.14, type = 'triangle', gain = 0.05) {
  if (muted || shot) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch { /* sound is decoration */ }
}
const SUIT_NOTE = { ember: 392, tide: 330, leaf: 440, star: 587 };

function floater(text, color, xPct, yPct) {
  const el = document.createElement('div');
  el.className = 'floater'; el.textContent = text; el.style.color = color;
  el.style.left = xPct + '%'; el.style.top = yPct + '%';
  $('floaters').appendChild(el);
  setTimeout(() => el.remove(), 1300);
}

function damage(target, amount, pierce) {
  let left = amount;
  if (!pierce && target.shield > 0) {
    const absorbed = Math.min(target.shield, left);
    target.shield -= absorbed; left -= absorbed;
  }
  target.life -= left;
  return left;
}

// Play hand[index] for `side` against `rival`. Returns a short narration.
function playCard(side, rival, index, who) {
  const card = side.hand[index];
  if (!card || card.cost > side.ember) return null;
  side.hand.splice(index, 1);
  side.ember -= card.cost;
  const resonant = side.lastSuit === card.suit;
  const value = card.value + (resonant ? 2 : 0);
  side.lastSuit = card.suit;
  S.played = { card, who };
  if (who === 'you') S.stats.cards++;
  const name = who === 'you' ? 'You play' : 'Keeper plays';
  let note = `${name} ${card.name}${resonant ? ' — Resonance +2!' : ''}`;
  const foeSide = who === 'you';
  switch (card.kind) {
    case 'strike': case 'shatter': {
      const dealt = damage(rival, value, card.kind === 'shatter');
      if (foeSide) S.stats.dealt += dealt; else S.stats.taken += dealt;
      floater('-' + dealt, foeSide ? '#ffb84d' : '#ff8f7a', foeSide ? 58 : 42, foeSide ? 16 : 62);
      note += ` for ${dealt} damage${card.kind === 'shatter' ? ' through shield' : ''}.`;
      break;
    }
    case 'drain': {
      const dealt = damage(rival, value, false);
      const healed = Math.min(MAX_LIFE - side.life, Math.ceil(value * 0.75));
      side.life += healed;
      if (foeSide) S.stats.dealt += dealt; else S.stats.taken += dealt;
      floater('-' + dealt, foeSide ? '#ffb84d' : '#ff8f7a', foeSide ? 58 : 42, foeSide ? 16 : 62);
      floater('+' + healed, '#7df0a8', foeSide ? 42 : 58, foeSide ? 62 : 16);
      note += ` — ${dealt} damage, ${healed} life restored.`;
      break;
    }
    case 'shield': side.shield += value; floater('🛡 +' + value, '#9fd8ff', foeSide ? 42 : 58, foeSide ? 62 : 16); note += ` — shield ${side.shield}.`; break;
    case 'ward': side.shield += value; draw(side, 1); floater('🛡 +' + value, '#9fd8ff', foeSide ? 42 : 58, foeSide ? 62 : 16); note += ` — shield ${side.shield}, draw 1.`; break;
    case 'mend': {
      const healed = Math.min(MAX_LIFE - side.life, value);
      side.life += healed; floater('+' + healed, '#7df0a8', foeSide ? 42 : 58, foeSide ? 62 : 16);
      note += ` — ${healed} life restored.`; break;
    }
    case 'draw': draw(side, value); note += ` — draw ${value}.`; break;
    case 'surge': side.ember += value; floater('🔥 +' + value, '#ffd23c', foeSide ? 42 : 58, foeSide ? 62 : 16); note += ` — gain ${value} ember.`; break;
  }
  if (card.draw) { draw(side, card.draw); note += ` Draw ${card.draw}.`; }
  tone(SUIT_NOTE[card.suit], 0.16);
  say(who, note);
  checkEnd();
  return note;
}

function checkEnd() {
  if (S.over) return;
  if (S.foe.life <= 0) endGame(true);
  else if (S.you.life <= 0) endGame(false);
}
function endGame(won) {
  S.over = true;
  tone(won ? 784 : 196, 0.5, 'sine', 0.08);
  showOverlay(won ? 'win' : 'loss');
}

function startTurn(side) {
  side.emberMax = Math.min(6, side.emberMax + (S.round > 1 ? 1 : 0));
  side.ember = side.emberMax;
  side.lastSuit = null;
  draw(side, 1);
}
function endTurn() {
  if (S.over || S.turn !== 'you') return;
  S.turn = 'foe'; render();
  setTimeout(foeTurn, shot ? 0 : 650);
}
// Keeper AI: lethal first, then best damage per ember, mend when hurt,
// shield when exposed, otherwise the biggest affordable card.
function foeTurn() {
  if (S.over) return;
  startTurn(S.foe);
  let guard = 0;
  const step = () => {
    if (S.over) { render(); return; }
    const pick = chooseFoeCard();
    if (pick === -1 || guard++ > 8) {
      S.round++; S.turn = 'you'; startTurn(S.you);
      say('sys', `Round ${S.round} — the lanterns gutter. Your turn.`);
      render(); return;
    }
    playCard(S.foe, S.you, pick, 'foe');
    render();
    setTimeout(step, shot ? 0 : 780);
  };
  step();
}
function chooseFoeCard() {
  const foe = S.foe, you = S.you;
  const playable = foe.hand.map((c, i) => ({ c, i })).filter(({ c }) => c.cost <= foe.ember);
  if (!playable.length) return -1;
  const eff = (c) => c.value + (foe.lastSuit === c.suit ? 2 : 0);
  const lethal = playable.find(({ c }) => (c.kind === 'strike' || c.kind === 'shatter' || c.kind === 'drain') &&
    eff(c) - (c.kind === 'shatter' ? 0 : you.shield) >= you.life);
  if (lethal) return lethal.i;
  if (foe.life <= 11) {
    const mend = playable.filter(({ c }) => c.kind === 'mend' || c.kind === 'drain').sort((a, b) => eff(b.c) - eff(a.c))[0];
    if (mend) return mend.i;
  }
  const scored = playable.map(({ c, i }) => {
    let score = 0;
    if (c.kind === 'strike' || c.kind === 'shatter') score = eff(c) * 1.15;
    else if (c.kind === 'drain') score = eff(c) * 1.5;
    else if (c.kind === 'shield' || c.kind === 'ward') score = eff(c) * (foe.shield < 4 ? 0.85 : 0.35);
    else if (c.kind === 'mend') score = Math.min(eff(c), MAX_LIFE - foe.life) * 0.9;
    else if (c.kind === 'draw') score = 4.5;
    else if (c.kind === 'surge') score = foe.hand.some((h) => h.cost > foe.ember && h.cost <= foe.ember + eff(c)) ? 6 : 1;
    if (foe.lastSuit === c.suit) score += 1.6; // chase Resonance
    return { i, score: score - c.cost * 0.55 };
  }).sort((a, b) => b.score - a.score);
  return scored[0].score > 0.4 ? scored[0].i : -1;
}

// ---------- rendering ----------
function cardEl(card, opts = {}) {
  const suit = SUITS[card.suit];
  const el = document.createElement('div');
  el.className = 'card' + (opts.cls ? ' ' + opts.cls : '');
  el.style.setProperty('--hue', suit.hue);
  el.style.setProperty('--deep', suit.deep);
  el.style.setProperty('--soft', suit.soft);
  const kindLabel = { strike: 'STRIKE', shatter: 'PIERCE', drain: 'DRAIN', shield: 'SHIELD', ward: 'WARD', mend: 'MEND', draw: 'DRAW', surge: 'SURGE' }[card.kind];
  el.innerHTML =
    `<div class="cost" title="Ember cost">${card.cost}</div>` +
    `<div class="suit-tag">${suit.glyph} ${suit.label}</div>` +
    `<div class="art">${suit.icon}</div>` +
    `<div class="cname">${card.name}</div>` +
    `<div class="value-row"><span class="big-value">${card.value}</span><span class="kind">${kindLabel}</span></div>` +
    `<div class="ctext">${card.text}</div>` +
    (opts.resonant ? '<div class="res-badge">RESONANCE +2</div>' : '') +
    (opts.key ? `<div class="key-hint">${opts.key}</div>` : '');
  return el;
}
function pips(el, ember, max) {
  el.innerHTML = '';
  for (let i = 0; i < Math.max(max, ember); i++) {
    const p = document.createElement('span');
    p.className = 'pip' + (i < ember ? ' on' : '');
    el.appendChild(p);
  }
}
function render() {
  const { you, foe } = S;
  $('you-life').textContent = Math.max(0, you.life);
  $('foe-life').textContent = Math.max(0, foe.life);
  $('you-shield').textContent = you.shield;
  $('foe-shield').textContent = foe.shield;
  $('you-deck').textContent = you.deck.length;
  $('foe-deck').textContent = foe.deck.length;
  $('you-life-fill').style.width = Math.max(0, you.life / MAX_LIFE * 100) + '%';
  $('foe-life-fill').style.width = Math.max(0, foe.life / MAX_LIFE * 100) + '%';
  pips($('you-pips'), you.ember, you.emberMax);
  pips($('foe-pips'), foe.ember, foe.emberMax);

  const fh = $('foe-hand'); fh.innerHTML = '';
  foe.hand.forEach((c) => fh.appendChild(cardEl(c)));
  const ph = $('player-hand'); ph.innerHTML = '';
  you.hand.forEach((c, i) => {
    const playable = S.turn === 'you' && !S.over && c.cost <= you.ember;
    const el = cardEl(c, {
      cls: playable ? 'playable' : (c.cost > you.ember ? 'unaffordable' : ''),
      resonant: you.lastSuit === c.suit && S.turn === 'you',
      key: i + 1,
    });
    if (playable) el.addEventListener('click', () => { playCard(S.you, S.foe, i, 'you'); render(); });
    ph.appendChild(el);
  });

  const banner = $('turn-banner');
  banner.textContent = S.over ? (S.foe.life <= 0 ? '✦ VICTORY ✦' : 'THE LANTERN DIES') : (S.turn === 'you' ? 'YOUR TURN' : "KEEPER'S TURN");
  banner.className = S.turn === 'foe' && !S.over ? 'foe' : '';
  banner.id = 'turn-banner';
  $('round-label').textContent = `Round ${S.round} · First to snuff the other's lantern wins`;
  $('resonance').textContent = you.lastSuit && S.turn === 'you'
    ? `Resonance ready: another ${SUITS[you.lastSuit].label} card gains +2 power`
    : 'Resonance: play two cards of one suit in a row for +2 power';
  $('end-turn').disabled = S.turn !== 'you' || S.over;

  const slot = $('played-card');
  if (S.played) {
    slot.className = ''; slot.innerHTML = '';
    slot.appendChild(cardEl(S.played.card));
  } else {
    slot.className = 'played-empty'; slot.textContent = 'No card played yet';
  }
  $('log').innerHTML = S.log.map((l) => `<div class="l-${l.who}">${l.text}</div>`).join('');
}

function showOverlay(mode) {
  const ov = $('overlay');
  ov.className = 'show' + (mode === 'loss' ? ' loss' : '');
  const fan = $('ov-fan'); fan.innerHTML = '';
  const fanCards = mode === 'title'
    ? ['Pyre Lance', 'Moonlit Flood', 'Supernova', 'Old Oak Heart', 'Falling Star']
    : ['Cinder Bolt', 'Tidepool Glimpse', 'Ashen Verdict', 'Thornwall', 'Comet Tail'];
  for (const name of fanCards) fan.appendChild(cardEl(POOL.find((c) => c.name === name)));
  if (mode === 'title') {
    $('ov-kicker').textContent = 'A LANTERN-LIT CARD DUEL';
    $('ov-title').innerHTML = 'EMBERFALL<br>DUEL';
    $('ov-text').innerHTML = "Outplay the Lantern Keeper across the ember table. Spend ember to strike, shield and mend — chain one suit twice for <b>Resonance +2</b>. Snuff the Keeper's lantern before yours goes dark.";
    $('ov-stats').innerHTML = '';
    $('ov-button').innerHTML = '⚔ &nbsp;Begin the Duel';
  } else if (mode === 'win') {
    $('ov-kicker').textContent = 'THE NINTH GATE OPENS';
    $('ov-title').innerHTML = 'YOU WIN<br>✦';
    $('ov-text').innerHTML = "The Keeper bows and trims your lantern to a steady gold. The road beyond the gate is yours, Wanderer.";
    $('ov-stats').innerHTML =
      `<div class="stat"><b>${S.round}</b><span>ROUNDS</span></div>` +
      `<div class="stat"><b>${Math.max(0, S.you.life)}</b><span>LIFE LEFT</span></div>` +
      `<div class="stat"><b>${S.stats.dealt}</b><span>DAMAGE DEALT</span></div>` +
      `<div class="stat"><b>${S.stats.cards}</b><span>CARDS PLAYED</span></div>`;
    $('ov-button').innerHTML = '↻ &nbsp;Duel Again';
  } else {
    $('ov-kicker').textContent = 'THE GATE STAYS SHUT';
    $('ov-title').innerHTML = 'YOU FALL<br>☾';
    $('ov-text').innerHTML = "Your lantern gutters out on the cold stones. The Keeper relights it — gently — and waits for you to try again.";
    $('ov-stats').innerHTML =
      `<div class="stat"><b>${S.round}</b><span>ROUNDS</span></div>` +
      `<div class="stat"><b>${Math.max(0, S.foe.life)}</b><span>KEEPER LIFE LEFT</span></div>` +
      `<div class="stat"><b>${S.stats.dealt}</b><span>DAMAGE DEALT</span></div>` +
      `<div class="stat"><b>${S.stats.cards}</b><span>CARDS PLAYED</span></div>`;
    $('ov-button').innerHTML = '↻ &nbsp;Try Again';
  }
}
function hideOverlay() { $('overlay').className = ''; }

// Decorative lanterns along the top edge.
(function lanterns() {
  const wrap = $('lanterns');
  const spots = [4, 13, 24, 76, 87, 95];
  spots.forEach((x, i) => {
    const l = document.createElement('div');
    l.className = 'lantern';
    l.style.left = x + '%'; l.style.top = (18 + (i % 3) * 26) + 'px';
    l.style.animationDelay = (i * 0.7) + 's';
    wrap.appendChild(l);
  });
})();

// ---------- deterministic screenshot states ----------
function byName(name) { return { ...POOL.find((c) => c.name === name) }; }
function preset(kind) {
  newGame();
  if (kind === 'title') { render(); showOverlay('title'); return; }
  // A rich mid-duel table: both hands face-up, shields up, a card just played.
  S.round = 4;
  S.you.life = 21; S.you.shield = 6; S.you.ember = 4; S.you.emberMax = 5; S.you.lastSuit = 'ember';
  S.foe.life = 17; S.foe.shield = 4; S.foe.ember = 2; S.foe.emberMax = 5;
  S.you.hand = ['Pyre Lance', 'Cooling Rain', 'Thornwall', 'Falling Star', 'Spark Jab'].map(byName);
  S.foe.hand = ['Cinder Bolt', 'Bark Aegis', 'Undertow', 'Nebula Veil', 'Kindling'].map(byName);
  S.you.deck = S.you.deck.slice(0, 18); S.foe.deck = S.foe.deck.slice(0, 17);
  S.played = { card: byName('Cinder Bolt'), who: 'you' };
  S.stats = { dealt: 19, taken: 11, cards: 9 };
  S.log = [
    { who: 'you', text: 'You play Cinder Bolt — Resonance +2! for 7 damage.' },
    { who: 'foe', text: 'Keeper plays Bark Aegis — shield 4.' },
    { who: 'sys', text: 'Round 4 — the lanterns gutter. Your turn.' },
  ];
  if (kind === 'win') { S.foe.life = 0; S.you.life = 14; S.over = true; render(); showOverlay('win'); return; }
  if (kind === 'loss') { S.you.life = 0; S.foe.life = 9; S.over = true; render(); showOverlay('loss'); return; }
  hideOverlay(); render();
}

$('end-turn').addEventListener('click', endTurn);
$('ov-button').addEventListener('click', () => { hideOverlay(); newGame(); render(); tone(523, 0.2); });
document.addEventListener('keydown', (e) => {
  if (e.key >= '1' && e.key <= '7') {
    const i = Number(e.key) - 1;
    if (S.turn === 'you' && !S.over && S.you.hand[i] && S.you.hand[i].cost <= S.you.ember) {
      playCard(S.you, S.foe, i, 'you'); render();
    }
  } else if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') {
    if ($('overlay').classList.contains('show')) $('ov-button').click(); else endTurn();
  } else if (e.key === 'm' || e.key === 'M') muted = !muted;
  else if (e.key === 'r' || e.key === 'R') { hideOverlay(); newGame(); render(); }
});

if (shot) preset(shot);
else { newGame(); render(); showOverlay('title'); }
