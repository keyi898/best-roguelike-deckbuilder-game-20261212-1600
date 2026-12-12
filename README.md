# EMBERFALL — Ashes of the Hollow Spire

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/keyi898/best-roguelike-deckbuilder-game-20261212-1600/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/keyi898/best-roguelike-deckbuilder-game-20261212-1600/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A complete roguelike deckbuilder in the browser: climb a 13-floor branching
spire map, draft a deck card by card, read every enemy's intent, and face the
Hollow King. Death is permanent; every run has a fresh seed, map and draft.

## The run

- **Branching map** — combat, elite, campfire, merchant, mystery and treasure
  rooms, wired into a climb that always ends at the boss.
- **Turn-based card combat** — 3 energy, draw 5, draw/discard/exhaust piles,
  Block that expires, and enemy intents shown before they act.
- **Status warfare** — Poison (ticks through Block), Vulnerable (+50% taken),
  Weak (−25% dealt), Strength, Ritual and Thorns.
- **30 cards that combine into plans** — stack poison and multiply it with
  Catalyst, hoard Block and slam with Bulwark Slam, exhaust cards and cash
  them in with Pyre Judgment and Second Wind, discard for damage, double your
  aegis, keep Block forever with Aegis Heart.
- **Relics, potions, gold** — elites and treasure drop relics; the merchant
  sells cards, relics, potions and card removal; campfires heal 30% or
  upgrade a card; mystery rooms gamble HP, cards and gold.
- **Win/lose screens** with run stats, and instant restart on a new seed.

Controls: mouse to play cards and choose targets, keys **1–9** to play cards,
**E** end turn, **D** deck, **M** map, **H** help, **Esc** close/deselect.

## Run it

The game is static files under `game/` — no build step, no network requests,
all art drawn with CSS/SVG shapes.

```sh
python3 -m http.server -d game 8080
# then open http://localhost:8080
```

Hand the entry in (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — page shell: top bar, stage, combat bar
- `game/css/style.css` — ember theme, cards, map, animations
- `game/js/cards.js` — 30 card definitions, relics, potions
- `game/js/enemies.js` — enemy roster, elites, boss, intent patterns
- `game/js/map.js` — seeded RNG and branching map generation
- `game/js/combat.js` — combat engine: piles, energy, statuses, intents
- `game/js/render.js` — card DOM, SVG card art and fighter sprites
- `game/js/main.js` — run state, screens (title/map/combat/reward/rest/shop/event), input
- `main.ts` — make.fun entry point; `vendor/makefun-game.ts` — kit library, unchanged
- `screenshots/` — real renders of the running game (cover first)

MIT licensed. Original names, art and design throughout.
