// main.js — game loop: Gulu walks the paddy, works plots with her tools,
// sells the harvest, fills orders and upgrades the farm season by season.

import { CROPS, cropById } from './crops.js';
import {
  COLS, ROWS, freshState, loadGame, saveGame, wipeSave, makeOrder, say,
  tickWorld, actOnPlot, buySeeds, sellAll, claimOrder, buyUpgrade, plotIndex,
} from './world.js';
import { W, H, draw, plotAt, plotCenter, hudRegions } from './render.js';
import { makeInput, moveVector } from './input.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
function fitCanvas() {
  const scale = Math.min(innerWidth / W, innerHeight / H) * 0.99;
  canvas.style.width = `${W * scale}px`;
  canvas.style.height = `${H * scale}px`;
}
addEventListener('resize', fitCanvas); fitCanvas();

const demo = location.hash.match(/^#shot([1-4])$/);
let state = demo ? freshState() : (loadGame() || freshState());
if (!state.order) makeOrder(state);
const ui = { shopOpen: false, hover: null, particles: [], floaters: [], title: !demo };
let walkTarget = null;      // {x, y, col, row} — click-to-walk then work the plot
let saveTimer = 0;

if (demo) seedDemoScene(Number(demo[1]));

function burst(x, y, colors, n = 16, star = false) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 130;
    ui.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90,
      life: 0.7 + Math.random() * 0.6, size: 3 + Math.random() * 5,
      color: colors[i % colors.length], star,
    });
  }
}
function floater(x, y, text, color = '#ffd93b') {
  ui.floaters.push({ x, y, text, color, life: 1.4 });
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'plant') {
      const c = plotCenter(e.col, e.row);
      burst(c.x, c.y + 16, ['#8a6238', '#a87c4c', '#7ed957'], 10);
      sfx.plant();
    } else if (e.type === 'water') {
      const c = plotCenter(e.col, e.row);
      burst(c.x, c.y - 6, ['#7fd4ff', '#bfe6f5', '#57b6d9'], e.splash ? 30 : 14);
      sfx.water();
    } else if (e.type === 'harvest') {
      const c = plotCenter(e.col, e.row);
      burst(c.x, c.y - 14, ['#ffd93b', '#fff3b0', '#7ed957'], 22, true);
      floater(c.x, c.y - 52, `+1 ${cropById(e.crop).name}${e.bonus ? ' +bonus!' : ''}`);
      sfx.harvest();
    } else if (e.type === 'sell' || e.type === 'order') {
      floater(state.player.x, state.player.y - 84, `+${e.total ?? e.reward} coins`);
      burst(state.player.x, state.player.y - 40, ['#ffd93b', '#f7c948'], 18, true);
      sfx.coin();
    } else if (e.type === 'ripe') sfx.ripe();
    else if (e.type === 'dawn') sfx.dawn();
  }
}

function workPlot(col, row) {
  const events = [];
  const result = actOnPlot(state, col, row, events);
  if (result === 'locked' || result === 'noseed') sfx.error();
  else state.player.swing = 1;
  handleEvents(events);
  saveGame(state);
}

function nearestPlot() {
  let best = null, bestD = 118;
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
    const c = plotCenter(col, row);
    const d = Math.hypot(c.x - state.player.x, c.y + 26 - state.player.y);
    if (d < bestD) { bestD = d; best = { col, row }; }
  }
  return best;
}

function handleClick(click) {
  if (ui.title) { ui.title = false; return; }
  for (const r of hudRegions(state, ui)) {
    if (click.x < r.x || click.x > r.x + r.w || click.y < r.y || click.y > r.y + r.h) continue;
    const events = [];
    if (r.id.startsWith('buy:')) { if (buySeeds(state, r.id.slice(4))) sfx.coin(); else sfx.error(); }
    else if (r.id.startsWith('seed:')) state.selected = r.id.slice(5);
    else if (r.id === 'sell') { if (!sellAll(state, events)) sfx.error(); }
    else if (r.id === 'shop') ui.shopOpen = !ui.shopOpen;
    else if (r.id === 'order') { if (!claimOrder(state, events)) sfx.error(); }
    else if (r.id.startsWith('upgrade:')) {
      if (buyUpgrade(state, r.id.slice(8))) sfx.coin(); else sfx.error();
    }
    handleEvents(events);
    saveGame(state);
    return;
  }
  if (ui.shopOpen) { ui.shopOpen = false; return; }
  const plot = plotAt(click.x, click.y);
  if (plot) {
    const c = plotCenter(plot.col, plot.row);
    walkTarget = { x: c.x, y: c.y + 34, col: plot.col, row: plot.row };
  } else if (click.y < 700) {
    walkTarget = { x: click.x, y: Math.max(300, Math.min(690, click.y)), col: -1, row: -1 };
  }
}

function handleKeys(input) {
  for (const k of input.pressed) {
    if (ui.title && (k === ' ' || k === 'enter')) { ui.title = false; continue; }
    if (k >= '1' && k <= '4') state.selected = CROPS[Number(k) - 1].id;
    else if (k === 'b') ui.shopOpen = !ui.shopOpen;
    else if (k === 'escape') ui.shopOpen = false;
    else if (k === ' ' || k === 'e') {
      const plot = nearestPlot();
      if (plot && !ui.shopOpen) workPlot(plot.col, plot.row);
    } else if (k === 'r' && confirm('Start a brand-new farm?')) {
      wipeSave(); state = freshState(); makeOrder(state); walkTarget = null;
    }
  }
  input.pressed.length = 0;
}

function stepPlayer(dt, input) {
  const p = state.player;
  const mv = moveVector(input);
  const speed = state.upgrades.boots ? 300 : 208;
  if (mv.x || mv.y) {
    walkTarget = null;
    p.x += mv.x * speed * dt; p.y += mv.y * speed * dt;
    if (mv.x) p.dir = mv.x > 0 ? 1 : -1;
    p.moving = true;
  } else if (walkTarget) {
    const dx = walkTarget.x - p.x, dy = walkTarget.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 7) {
      const { col, row } = walkTarget;
      walkTarget = null; p.moving = false;
      if (col >= 0) workPlot(col, row);
    } else {
      p.x += dx / d * speed * dt; p.y += dy / d * speed * dt;
      if (Math.abs(dx) > 4) p.dir = dx > 0 ? 1 : -1;
      p.moving = true;
    }
  } else p.moving = false;
  p.x = Math.max(36, Math.min(1000, p.x));
  p.y = Math.max(286, Math.min(692, p.y));
  if (p.swing > 0) p.swing = Math.max(0, p.swing - dt * 2.6);
}

const input = makeInput(canvas, W, H);
let last = performance.now(), clock = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now; clock += dt;
  if (!ui.title) {
    handleKeys(input);
    while (input.clicks.length) handleClick(input.clicks.shift());
    if (!ui.shopOpen) stepPlayer(dt, input);
    const events = [];
    tickWorld(state, dt, events);
    handleEvents(events);
    saveTimer += dt;
    if (saveTimer > 6) { saveTimer = 0; saveGame(state); }
  } else {
    while (input.clicks.length) handleClick(input.clicks.shift());
    handleKeys(input);
  }
  ui.hover = plotAt(input.mouse.x, input.mouse.y);
  for (const p of ui.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt * 0.9;
  }
  ui.particles = ui.particles.filter(p => p.life > 0);
  for (const f of ui.floaters) { f.y -= 34 * dt; f.life -= dt * 0.7; }
  ui.floaters = ui.floaters.filter(f => f.life > 0);
  draw(ctx, state, clock, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Screenshot scenes: a farm mid-story, every crop at a different stage,
// so the four cover shots show the whole game at a glance.
function seedDemoScene(n) {
  state.unlockedRows = 5;
  state.upgrades = { land: 2, can: 1, boots: 1, bell: n >= 3 ? 1 : 0 };
  state.coins = [342, 518, 764, 430][n - 1];
  state.earned = [610, 980, 1540, 1210][n - 1];
  state.seeds = { rice: 12, tomato: 6, pumpkin: 4, melon: 2 };
  state.harvest = { rice: 9, tomato: 5, pumpkin: 3, melon: 1 };
  state.ordersDone = [2, 4, 7, 5][n - 1];
  const pattern = [
    ['rice', 1], ['rice', 0.55], ['rice', 0.3], ['tomato', 1], ['tomato', 0.8], ['pumpkin', 0.5], ['melon', 0.85], ['rice', 0.12],
    ['rice', 0.78], ['tomato', 0.45], ['pumpkin', 1], ['rice', 1], ['melon', 0.4], ['tomato', 1], ['rice', 0.62], ['pumpkin', 0.2],
    ['tomato', 0.18], ['rice', 1], ['rice', 0.9], ['melon', 1], ['pumpkin', 0.82], ['rice', 0.45], ['tomato', 0.66], ['rice', 0.05],
    ['pumpkin', 0.35], ['rice', 0.7], ['tomato', 1], ['rice', 0.25], ['rice', 1], ['melon', 0.6], ['tomato', 0.3], ['pumpkin', 1],
    [null, 0], ['rice', 0.5], ['tomato', 0.9], [null, 0], ['rice', 1], ['pumpkin', 0.65], ['rice', 0.35], [null, 0],
  ];
  pattern.forEach(([crop, growth], i) => {
    const plot = state.plots[i];
    plot.crop = crop; plot.growth = growth;
    plot.water = (i % 5 === 3) ? 0 : 0.85;
  });
  state.order = { crop: 'rice', qty: 8, reward: 141, who: 'the noodle boat' };
  if (n === 1) {
    state.day = 5; state.dayTime = 0.42; state.weather = 'sunny';
    state.player = { x: 560, y: 520, dir: 1, moving: false, swing: 0.55, tool: 'hoe' };
    say(state, 'Rice is ripe! Harvest it, then deliver the noodle boat order.');
  } else if (n === 2) {
    state.day = 12; state.dayTime = 0.5; state.weather = 'rain';
    state.player = { x: 700, y: 470, dir: 1, moving: false, swing: 0.6, tool: 'can' };
    state.order = { crop: 'tomato', qty: 6, reward: 250, who: 'Sister Lanmei' };
    say(state, 'Rain waters every plot — pumpkins love a summer shower.');
  } else if (n === 3) {
    state.day = 19; state.dayTime = 0.78; state.weather = 'sunny';
    state.player = { x: 640, y: 560, dir: -1, moving: false, swing: 0.5, tool: 'sickle' };
    state.order = { crop: 'melon', qty: 3, reward: 566, who: 'the whale postman' };
    say(state, 'Star melons glow at dusk — harvest before dark!');
    const c = plotCenter(3, 2);
    burst(c.x, c.y - 16, ['#ffd93b', '#7fd4ff', '#fff3b0'], 26, true);
    floater(c.x, c.y - 58, '+1 Star Melon +bonus!');
    floater(640, 452, '+212 coins');
  } else {
    state.day = 26; state.dayTime = 0.4; state.weather = 'cloudy';
    state.player = { x: 480, y: 600, dir: 1, moving: false, swing: 0, tool: 'hoe' };
    ui.shopOpen = true;
    say(state, 'Winter is slow — spend the harvest coins on upgrades.');
  }
}
