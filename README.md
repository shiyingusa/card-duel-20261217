# Emberfall Duel

A lantern-lit card duel for the desktop browser. You are the Wanderer; across
the ember table sits the Lantern Keeper of the ninth gate. Spend ember each
turn to play cards from your hand — strike, shield, mend, drain, pierce —
and chain two cards of one suit in a row for **Resonance +2**. Reduce the
Keeper's life from 32 to zero before your own lantern goes dark. Shield
absorbs damage first; piercing cards ignore it; an empty deck burns life.

Four suits, each with its own temperament: 🔥 Ember strikes, 🌊 Tide mends
and draws, 🍃 Leaf shields, ✨ Star bends the rules. The Keeper plays a
greedy AI: lethal first, mends when hurt, shields when exposed, and chases
Resonance of its own.

## Play

Static files, no build step, no network. Serve `game/` with any static
server, or:

```
node serve.ts        # then open http://localhost:8080
```

Mouse: click a card to play it, click **End Turn** when done.
Keyboard: `1`–`7` play a card, `E` end turn, `M` sound, `R` restart.

## Layout

- `game/` — the playable game (`index.html`, `style.css`, `app.js`, `cards.js`)
- `screenshots/` — title, mid-duel table, victory and defeat screens
- `main.ts` — entry program: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `shots.json` — the screenshot states (`?shot=title|table|win|loss`)

MIT licensed. All art is CSS and emoji; all sound is WebAudio tones.
