# Gulu's Rice Paddy 咕噜的水稻田

[![make.fun bounty](https://make.fun/badge/best-farming-game-20261210-0800.svg)](https://make.fun/bounty/best-farming-game-20261210-0800)
[![rank](https://make.fun/badge/best-farming-game-20261210-0800/luosifen503-source/gulu-rice-paddy/rank.svg)](https://make.fun/bounty/best-farming-game-20261210-0800)
[![reward](https://make.fun/badge/best-farming-game-20261210-0800/luosifen503-source/gulu-rice-paddy/reward.svg)](https://make.fun/bounty/best-farming-game-20261210-0800)

A complete, original farming game that plays offline in a desktop browser.
Gulu, a little orange whale-girl who loves white rice, farms a seaside paddy:
plant, water and harvest **rice, tomatoes, pumpkins and glowing star melons**
across spring, summer, autumn and winter.

![Spring on the paddy](screenshots/1-rice-paddy-spring.jpg)

## How to play

Open `game/index.html` through any static file server (or just double-click it
in Chrome) — no network, no build step, no dependencies.

- **WASD / arrow keys** — walk around the farm
- **Space / E** — work the nearest plot (plant → water → harvest, tool swings)
- **Click a plot** — Gulu walks there and works it
- **1–4** — pick which seed to plant; buy more seeds in the inventory bar
- **SELL ALL** — sell the whole basket; **B** — village shop (new land,
  whale-spout watering can, swift boots, harvest bell)
- Fill **village orders** for bonus coins, plan around the **day/season
  calendar** and the weather (rain waters everything for free), and grow a
  five-star farm. Progress auto-saves in the browser.

Crops trade time against money: rice is quick and cheap, star melons are slow
and glow at dusk but sell for a fortune. Thirsty crops stall, ripe crops
sparkle, and every season changes growth speed and the whole palette.

## Screenshots

| Summer rain | Autumn dusk harvest | Winter shop |
|---|---|---|
| ![Summer rain](screenshots/2-summer-rain.jpg) | ![Autumn dusk](screenshots/3-autumn-dusk-harvest.jpg) | ![Winter shop](screenshots/4-winter-shop.jpg) |

## Source layout

- `game/index.html` — page shell
- `game/src/crops.js` — crop economy and every growth stage's drawing
- `game/src/world.js` — farm state, calendar, weather, orders, upgrades, save
- `game/src/render.js` — sky, sea, paddy, Gulu, HUD, inventory bar, shop
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised WebAudio sound effects
- `game/src/main.js` — game loop and actions
- `main.ts` — make.fun hand-in: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` via `vendor/makefun-game.ts` (kit copy, unchanged)

MIT licensed. Built for the make.fun bounty
[Make the best farming game](https://make.fun/bounty/best-farming-game-20261210-0800).
