// world.js — farm state: plots, coins, inventory, the day/season calendar,
// weather, village orders, upgrades and the localStorage save.

import { CROPS, cropById } from './crops.js';

export const COLS = 8, ROWS = 5;
export const DAY_SECONDS = 100;              // one full day of play
export const SEASONS = [
  { name: 'Spring', cn: '春', growth: 1.15, sky: ['#7ec8f2', '#d8f3ff'], grass: '#79c25f' },
  { name: 'Summer', cn: '夏', growth: 1.35, sky: ['#4fb3f0', '#c9f0ff'], grass: '#5fb84e' },
  { name: 'Autumn', cn: '秋', growth: 1.0,  sky: ['#f2a65a', '#ffe3ba'], grass: '#a8b45a' },
  { name: 'Winter', cn: '冬', growth: 0.55, sky: ['#8fb6d9', '#e8f2fa'], grass: '#cfe3d8' },
];

export const UPGRADES = [
  { id: 'land',  name: 'New paddy row',   cost: 120, max: 2, desc: 'Unlock a row of 8 plots' },
  { id: 'can',   name: 'Whale-spout can', cost: 90,  max: 1, desc: 'Watering splashes 3x3 plots' },
  { id: 'boots', name: 'Swift boots',     cost: 70,  max: 1, desc: 'Gulu runs 45% faster' },
  { id: 'bell',  name: 'Harvest bell',    cost: 160, max: 1, desc: 'Ripe crops sparkle and +20% sell price' },
];

export function newPlot() {
  return { crop: null, growth: 0, water: 0, tilled: true };
}

export function freshState() {
  const plots = [];
  for (let i = 0; i < COLS * ROWS; i++) plots.push(newPlot());
  return {
    coins: 60, earned: 0, day: 1, dayTime: 0.32,       // dayTime 0..1, 0.32 = morning
    weather: 'sunny', weatherTimer: 40,
    plots, unlockedRows: 3,
    seeds: { rice: 8, tomato: 3, pumpkin: 1, melon: 0 },
    harvest: { rice: 0, tomato: 0, pumpkin: 0, melon: 0 },
    selected: 'rice',
    upgrades: { land: 0, can: 0, boots: 0, bell: 0 },
    order: null, ordersDone: 0,
    player: { x: 640, y: 470, dir: 1, moving: false, swing: 0, tool: 'hoe' },
    message: 'Plant rice, water it, harvest it. Gulu is hungry for white rice!',
    messageTimer: 6,
  };
}

export function seasonOf(state) {
  return SEASONS[Math.floor((state.day - 1) / 7) % 4];
}
export function seasonDay(state) { return ((state.day - 1) % 7) + 1; }

export function say(state, text) { state.message = text; state.messageTimer = 4.5; }

export function makeOrder(state) {
  const pool = CROPS.filter(c => state.day > 2 || c.id === 'rice' || c.id === 'tomato');
  const crop = pool[Math.floor(Math.random() * pool.length)];
  const qty = 4 + Math.floor(Math.random() * 6) + state.ordersDone;
  const reward = Math.round(crop.sell * qty * 1.6);
  const who = ['the lighthouse keeper', 'Sister Lanmei', 'the noodle boat', 'Old Turtle', 'the whale postman'];
  state.order = { crop: crop.id, qty, reward, who: who[Math.floor(Math.random() * who.length)] };
}

export function plotIndex(col, row) { return row * COLS + col; }
export function isUnlocked(state, row) { return row < state.unlockedRows; }

// Advance the calendar, weather and every growing crop by dt seconds.
export function tickWorld(state, dt, events) {
  state.dayTime += dt / DAY_SECONDS;
  if (state.dayTime >= 1) {
    state.dayTime -= 1; state.day += 1;
    say(state, `Day ${state.day} dawns over the paddy. ${seasonOf(state).name} day ${seasonDay(state)}.`);
    events.push({ type: 'dawn' });
  }
  state.weatherTimer -= dt;
  if (state.weatherTimer <= 0) {
    state.weatherTimer = 35 + Math.random() * 45;
    const roll = Math.random();
    state.weather = roll < 0.55 ? 'sunny' : roll < 0.8 ? 'cloudy' : 'rain';
    if (state.weather === 'rain') say(state, 'Rain! The sky waters every plot for free.');
  }
  if (state.messageTimer > 0) state.messageTimer -= dt;

  const seasonBoost = seasonOf(state).growth;
  const daylight = state.dayTime > 0.22 && state.dayTime < 0.82 ? 1 : 0.45;
  for (const plot of state.plots) {
    if (state.weather === 'rain') plot.water = Math.min(1, plot.water + dt * 0.25);
    if (!plot.crop) continue;
    plot.water = Math.max(0, plot.water - dt / 55);
    const crop = cropById(plot.crop);
    const thirsty = plot.water <= 0.02;
    const rate = (thirsty ? 0.12 : 1) * seasonBoost * daylight / crop.grow;
    const before = stageOf(plot);
    plot.growth = Math.min(1, plot.growth + rate * dt);
    if (stageOf(plot) > before && stageOf(plot) === 4) events.push({ type: 'ripe', plot });
  }
}

export function stageOf(plot) {
  if (!plot.crop) return -1;
  const g = plot.growth;
  return g >= 1 ? 4 : g >= 0.72 ? 3 : g >= 0.42 ? 2 : g >= 0.15 ? 1 : 0;
}

// The one context action: plant on empty soil, water a thirsty crop, harvest a ripe one.
export function actOnPlot(state, col, row, events) {
  const plot = state.plots[plotIndex(col, row)];
  if (!isUnlocked(state, row)) { say(state, 'Locked land — buy a new paddy row in the shop (B).'); return 'locked'; }
  if (!plot.crop) {
    const id = state.selected;
    if (state.seeds[id] <= 0) { say(state, `No ${cropById(id).name} seeds left — buy more below.`); return 'noseed'; }
    state.seeds[id] -= 1;
    plot.crop = id; plot.growth = 0; plot.water = Math.max(plot.water, 0.35);
    state.player.tool = 'hoe';
    events.push({ type: 'plant', col, row });
    return 'plant';
  }
  if (stageOf(plot) === 4) {
    const crop = cropById(plot.crop);
    const bonus = Math.random() < 0.18 ? 1 : 0;         // a lucky extra ear
    state.harvest[crop.id] += 1 + bonus;
    plot.crop = null; plot.growth = 0;
    state.player.tool = 'sickle';
    events.push({ type: 'harvest', col, row, crop: crop.id, bonus });
    say(state, bonus ? `Harvested ${crop.name} — and a lucky extra one!` : `Harvested ${crop.name}.`);
    return 'harvest';
  }
  // water this plot (and neighbours with the whale-spout can)
  state.player.tool = 'can';
  const splash = state.upgrades.can ? 1 : 0;
  for (let r = row - splash; r <= row + splash; r++)
    for (let c = col - splash; c <= col + splash; c++) {
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS) continue;
      state.plots[plotIndex(c, r)].water = 1;
    }
  events.push({ type: 'water', col, row, splash });
  return 'water';
}

export function buySeeds(state, cropId, n = 5) {
  const crop = cropById(cropId);
  const cost = crop.seed * n;
  if (state.coins < cost) { say(state, `Need ${cost} coins for ${n} ${crop.name} seeds.`); return false; }
  state.coins -= cost; state.seeds[cropId] += n;
  say(state, `Bought ${n} ${crop.name} seeds for ${cost} coins.`);
  return true;
}

export function sellAll(state, events) {
  let total = 0, count = 0;
  const priceMul = state.upgrades.bell ? 1.2 : 1;
  for (const crop of CROPS) {
    total += Math.round(state.harvest[crop.id] * crop.sell * priceMul);
    count += state.harvest[crop.id];
    state.harvest[crop.id] = 0;
  }
  if (!count) { say(state, 'Nothing to sell yet — harvest something ripe first.'); return 0; }
  state.coins += total; state.earned += total;
  say(state, `Sold ${count} crops for ${total} coins. The rice fund grows!`);
  events.push({ type: 'sell', total });
  return total;
}

export function claimOrder(state, events) {
  const o = state.order;
  if (!o) return false;
  if (state.harvest[o.crop] < o.qty) {
    say(state, `${o.who} wants ${o.qty} ${cropById(o.crop).name}; you hold ${state.harvest[o.crop]}.`);
    return false;
  }
  state.harvest[o.crop] -= o.qty;
  state.coins += o.reward; state.earned += o.reward; state.ordersDone += 1;
  say(state, `Order delivered to ${o.who}: +${o.reward} coins!`);
  events.push({ type: 'order', reward: o.reward });
  makeOrder(state);
  return true;
}

export function buyUpgrade(state, id) {
  const up = UPGRADES.find(u => u.id === id);
  if (state.upgrades[id] >= up.max) { say(state, `${up.name} is already yours.`); return false; }
  if (state.coins < up.cost) { say(state, `${up.name} costs ${up.cost} coins.`); return false; }
  state.coins -= up.cost; state.upgrades[id] += 1;
  if (id === 'land') state.unlockedRows = Math.min(ROWS, state.unlockedRows + 1);
  say(state, `Bought ${up.name}! ${up.desc}.`);
  return true;
}

const SAVE_KEY = 'gulu-rice-paddy-save-v1';
export function saveGame(state) {
  try {
    const { player, ...rest } = state;
    localStorage.setItem(SAVE_KEY, JSON.stringify(rest));
  } catch (e) { /* private mode: play on without saving */ }
}
export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const state = Object.assign(freshState(), JSON.parse(raw));
    if (!state.order) makeOrder(state);
    return state;
  } catch (e) { return null; }
}
export function wipeSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }
