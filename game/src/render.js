// render.js — everything the player sees: sky, sea, the paddy, Gulu herself,
// the day/season banner, the seed-and-harvest inventory bar and the shop.

import { CROPS, cropById, drawCrop, drawCropIcon, drawStar } from './crops.js';
import { COLS, ROWS, UPGRADES, seasonOf, seasonDay, stageOf } from './world.js';

export const W = 1280, H = 800;
export const GRID = { x: 268, y: 252, tile: 82, pitch: 89 };
export function plotCenter(col, row) {
  return { x: GRID.x + col * GRID.pitch + GRID.tile / 2, y: GRID.y + row * GRID.pitch + GRID.tile / 2 };
}
export function plotAt(px, py) {
  const col = Math.floor((px - GRID.x) / GRID.pitch);
  const row = Math.floor((py - GRID.y) / GRID.pitch);
  if (col < 0 || row < 0 || col >= COLS || row >= ROWS) return null;
  const c = plotCenter(col, row);
  if (Math.abs(px - c.x) > GRID.tile / 2 + 3 || Math.abs(py - c.y) > GRID.tile / 2 + 3) return null;
  return { col, row };
}

const FONT = '"Trebuchet MS","Segoe UI",Verdana,sans-serif';
function text(ctx, s, x, y, size, color = '#fff', align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function panel(ctx, x, y, w, h, r = 14, fill = 'rgba(43,29,58,.82)') {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,160,.5)'; ctx.lineWidth = 2; ctx.stroke();
}
function coinIcon(ctx, x, y, r = 11) {
  ctx.fillStyle = '#f7c948'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#c98f12'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#a86e06'; ctx.font = `bold ${r + 2}px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('G', x, y + 1);
}

// Clickable HUD regions, shared by render (drawing) and input (hit-testing).
export function hudRegions(state, ui) {
  const regions = [];
  CROPS.forEach((crop, i) => {
    const x = 236 + i * 176;
    regions.push({ id: 'seed:' + crop.id, x, y: 706, w: 164, h: 84 });
    regions.push({ id: 'buy:' + crop.id, x: x + 96, y: 752, w: 60, h: 30 });
  });
  regions.push({ id: 'sell', x: 952, y: 706, w: 140, h: 40 });
  regions.push({ id: 'shop', x: 952, y: 752, w: 140, h: 38 });
  regions.push({ id: 'order', x: 838, y: 76, w: 424, h: 58 });
  if (ui.shopOpen) UPGRADES.forEach((up, i) => {
    regions.push({ id: 'upgrade:' + up.id, x: 430, y: 238 + i * 92, w: 420, h: 80 });
  });
  return regions;
}

export function draw(ctx, state, t, ui) {
  drawSky(ctx, state, t);
  drawLand(ctx, state, t);
  drawHouse(ctx, state, t);
  drawPlots(ctx, state, t, ui);
  drawParticles(ctx, ui);
  drawGulu(ctx, state, t);
  drawFloaters(ctx, ui);
  if (state.weather === 'rain') drawRain(ctx, t);
  drawTopBar(ctx, state, t);
  drawOrderCard(ctx, state);
  drawInventoryBar(ctx, state, ui);
  if (state.messageTimer > 0) drawMessage(ctx, state);
  if (ui.shopOpen) drawShop(ctx, state, ui);
  if (ui.title) drawTitle(ctx, t);
}

function dayPhase(state) {           // 0 night, 1 full day, smooth at dawn/dusk
  const d = state.dayTime;
  if (d < 0.2 || d > 0.86) return 0;
  if (d < 0.3) return (d - 0.2) / 0.1;
  if (d > 0.76) return (0.86 - d) / 0.1;
  return 1;
}

function drawSky(ctx, state, t) {
  const season = seasonOf(state), light = dayPhase(state);
  const g = ctx.createLinearGradient(0, 0, 0, 300);
  g.addColorStop(0, season.sky[0]); g.addColorStop(1, season.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 300);
  if (light < 1) { ctx.fillStyle = `rgba(24,20,64,${(1 - light) * 0.55})`; ctx.fillRect(0, 0, W, 300); }
  // sun (or moon) riding its arc
  const a = Math.PI * (1 - state.dayTime);
  const sx = 640 + Math.cos(a) * 520, sy = 250 - Math.sin(a) * 185;
  if (state.dayTime > 0.18 && state.dayTime < 0.88) {
    const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 90);
    glow.addColorStop(0, 'rgba(255,236,160,.95)'); glow.addColorStop(1, 'rgba(255,236,160,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sx, sy, 90, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffdf6b'; ctx.beginPath(); ctx.arc(sx, sy, 30, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = '#f4f1de'; ctx.beginPath(); ctx.arc(1120, 84, 24, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(24,20,64,.85)'; ctx.beginPath(); ctx.arc(1132, 76, 20, 0, 7); ctx.fill();
    for (let i = 0; i < 40; i++) {
      const x = (i * 173) % W, y = (i * 67) % 190 + 12;
      ctx.fillStyle = `rgba(255,255,255,${0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i))})`;
      ctx.fillRect(x, y, 2.4, 2.4);
    }
  }
  // drifting clouds (greyer when it rains)
  ctx.fillStyle = state.weather === 'rain' ? 'rgba(120,130,150,.92)' : 'rgba(255,255,255,.92)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 330 + t * (6 + i * 2)) % (W + 260)) - 130;
    const cy = 52 + (i % 3) * 38;
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [8, -14, 26]]) {
      ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, 7); ctx.fill();
    }
  }
  // distant whale spouting in the bay
  const spout = Math.max(0, Math.sin(t * 0.7)) ** 3;
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.arc(1168 + (i - 3) * 7 * spout, 196 - spout * (26 + i * 4), 3.4, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#3a6ea8';
  ctx.beginPath(); ctx.ellipse(1168, 212, 42, 13, 0, Math.PI, 0); ctx.fill();
  ctx.beginPath(); ctx.moveTo(1204, 206); ctx.lineTo(1230, 188); ctx.lineTo(1226, 210); ctx.fill();
}

function drawLand(ctx, state, t) {
  const season = seasonOf(state);
  ctx.fillStyle = season.grass; ctx.fillRect(0, 232, W, H - 232);
  // the bay on the right, with moving wavelets and a sandy shore
  const sea = ctx.createLinearGradient(1010, 0, W, 0);
  sea.addColorStop(0, '#57b6d9'); sea.addColorStop(1, '#2e7fb8');
  ctx.fillStyle = sea; ctx.fillRect(1036, 232, W - 1036, H - 232);
  ctx.fillStyle = '#f2dfae'; ctx.fillRect(1018, 232, 22, H - 232);
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 9; i++) {
    const y = 268 + i * 62, off = Math.sin(t * 1.4 + i * 1.7) * 10;
    ctx.beginPath(); ctx.arc(1080 + off, y, 17, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(1170 - off, y + 26, 21, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  }
  // mown stripes and scattered flowers on the grass
  ctx.fillStyle = 'rgba(255,255,255,.06)';
  for (let i = 0; i < 8; i++) if (i % 2) ctx.fillRect(i * 140, 232, 140, H - 232);
  const petal = ['#ffb7d5', '#fff3b0', '#ffffff', '#c3a6ff'];
  for (let i = 0; i < 46; i++) {
    const x = (i * 269) % 1000 + 14, y = 246 + ((i * 191) % 440);
    if (x > GRID.x - 26 && x < GRID.x + COLS * GRID.pitch + 8 && y > GRID.y - 20) continue;
    ctx.fillStyle = petal[i % 4];
    ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#f7c948'; ctx.beginPath(); ctx.arc(x, y, 1.4, 0, 7); ctx.fill();
  }
  // a dirt path from the house to the paddy
  ctx.fillStyle = '#d9b77c';
  ctx.beginPath(); ctx.roundRect(196, 430, 86, 34, 16); ctx.fill();
  ctx.beginPath(); ctx.roundRect(150, 452, 44, 190, 18); ctx.fill();
  // two round trees
  drawTree(ctx, 96, 268, 1.05, season); drawTree(ctx, 986, 300, 0.8, season);
  drawTree(ctx, 60, 660, 0.9, season);
  // night falls over the land too
  const light = dayPhase(state);
  if (light < 1) { ctx.fillStyle = `rgba(24,20,64,${(1 - light) * 0.34})`; ctx.fillRect(0, 232, W, H - 232); }
}

function drawTree(ctx, x, y, s, season) {
  ctx.fillStyle = '#7a4a26'; ctx.fillRect(x - 6 * s, y, 12 * s, 42 * s);
  const leaf = season.name === 'Autumn' ? '#e08a3c' : season.name === 'Winter' ? '#bcd8cc' : '#3f9142';
  ctx.fillStyle = leaf;
  for (const [dx, dy, r] of [[0, -34, 40], [-32, -12, 30], [32, -12, 30], [0, -64, 30]]) {
    ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, 7); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  ctx.beginPath(); ctx.arc(x - 14 * s, y - 52 * s, 18 * s, 0, 7); ctx.fill();
}

function drawHouse(ctx, state, t) {
  const x = 52, y = 330;
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.beginPath(); ctx.ellipse(x + 84, y + 128, 96, 14, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#fdf3e0'; ctx.fillRect(x, y, 168, 124);                 // walls
  ctx.fillStyle = '#c65b39';                                              // roof
  ctx.beginPath(); ctx.moveTo(x - 18, y + 6); ctx.lineTo(x + 84, y - 66);
  ctx.lineTo(x + 186, y + 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a84a2c';
  ctx.beginPath(); ctx.moveTo(x + 84, y - 66); ctx.lineTo(x + 186, y + 6);
  ctx.lineTo(x + 150, y + 6); ctx.lineTo(x + 84, y - 44); ctx.closePath(); ctx.fill();
  // chimney with curling smoke
  ctx.fillStyle = '#9a8f85'; ctx.fillRect(x + 128, y - 62, 22, 40);
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 0; i < 4; i++) {
    const p = (t * 0.35 + i * 0.25) % 1;
    ctx.beginPath(); ctx.arc(x + 139 + Math.sin(p * 6 + i) * 7, y - 70 - p * 52, 6 + p * 11, 0, 7); ctx.fill();
  }
  // door, windows (lit at night), sign
  ctx.fillStyle = '#7a4a26'; ctx.beginPath(); ctx.roundRect(x + 66, y + 52, 38, 72, 8); ctx.fill();
  ctx.fillStyle = '#f7c948'; ctx.beginPath(); ctx.arc(x + 96, y + 90, 3.4, 0, 7); ctx.fill();
  const lit = dayPhase(state) < 0.6;
  for (const wx of [x + 16, x + 120]) {
    ctx.fillStyle = lit ? '#ffd873' : '#bfe6f5'; ctx.fillRect(wx, y + 34, 34, 34);
    ctx.strokeStyle = '#7a4a26'; ctx.lineWidth = 4; ctx.strokeRect(wx, y + 34, 34, 34);
    ctx.beginPath(); ctx.moveTo(wx + 17, y + 34); ctx.lineTo(wx + 17, y + 68); ctx.stroke();
  }
  panel(ctx, x + 22, y + 78, 124, 30, 8, 'rgba(122,74,38,.95)');
  text(ctx, "GULU'S FARM", x + 84, y + 93, 17, '#ffe9bd', 'center');
  // rice sacks by the door
  for (const [sx, sy] of [[x + 140, y + 112], [x + 164, y + 118]]) {
    ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.ellipse(sx, sy, 15, 18, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#c9b48a'; ctx.fillRect(sx - 8, sy - 20, 16, 7);
    text(ctx, 'RICE', sx, sy + 2, 10, '#8a6d3b', 'center');
  }
}

function drawPlots(ctx, state, t, ui) {
  // wooden frame around the whole paddy
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath(); ctx.roundRect(GRID.x - 16, GRID.y - 16,
    COLS * GRID.pitch + 26, ROWS * GRID.pitch + 26, 18); ctx.fill();
  ctx.fillStyle = '#a06a3c';
  ctx.beginPath(); ctx.roundRect(GRID.x - 9, GRID.y - 9,
    COLS * GRID.pitch + 12, ROWS * GRID.pitch + 12, 14); ctx.fill();

  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
    const plot = state.plots[row * COLS + col];
    const x = GRID.x + col * GRID.pitch, y = GRID.y + row * GRID.pitch;
    const locked = row >= state.unlockedRows;
    if (locked) {
      ctx.fillStyle = '#6f9a52'; ctx.beginPath(); ctx.roundRect(x, y, GRID.tile, GRID.tile, 10); ctx.fill();
      ctx.strokeStyle = 'rgba(60,40,20,.55)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + 8, y + 8); ctx.lineTo(x + GRID.tile - 8, y + GRID.tile - 8);
      ctx.moveTo(x + GRID.tile - 8, y + 8); ctx.lineTo(x + 8, y + GRID.tile - 8); ctx.stroke();
      if (col === 3 && row === state.unlockedRows)
        text(ctx, 'locked: new row in shop', x + GRID.tile * 1.5, y + GRID.tile / 2, 17, '#fff8e6', 'center');
      continue;
    }
    const crop = plot.crop ? cropById(plot.crop) : null;
    const flooded = crop && crop.flooded;
    // soil: dry is pale, watered is dark and glossy; rice sits in paddy water
    ctx.fillStyle = flooded ? '#7fb8c9' : plot.water > 0.25 ? '#5d3d24' : '#8a6238';
    ctx.beginPath(); ctx.roundRect(x, y, GRID.tile, GRID.tile, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = flooded ? 'rgba(255,255,255,.5)' : 'rgba(0,0,0,.18)';
    ctx.lineWidth = 3;
    for (let r = 1; r <= 3; r++) {
      ctx.beginPath();
      ctx.moveTo(x + 8, y + r * GRID.tile / 4);
      ctx.quadraticCurveTo(x + GRID.tile / 2, y + r * GRID.tile / 4 + (flooded ? Math.sin(t * 2 + col + r) * 2.4 : 3),
        x + GRID.tile - 8, y + r * GRID.tile / 4);
      ctx.stroke();
    }
    if (plot.water > 0.6 && !flooded) {           // wet sheen
      ctx.fillStyle = 'rgba(140,200,255,.16)';
      ctx.beginPath(); ctx.roundRect(x + 4, y + 4, GRID.tile - 8, GRID.tile - 8, 8); ctx.fill();
    }
    if (crop) {
      const c = plotCenter(col, row);
      drawCrop(ctx, crop, stageOf(plot), c.x, c.y + 8, GRID.tile, t, col * 7 + row * 13);
      if (stageOf(plot) === 4) {                  // ripe: bouncing marker + sparkles
        const bob = Math.sin(t * 4 + col) * 4;
        drawStar(ctx, c.x, y + 12 + bob, 11, '#ffd93b');
        if (state.upgrades.bell && Math.sin(t * 6 + col * 2 + row) > 0.55)
          drawStar(ctx, c.x - 24, y + 30, 6, '#fff3b0');
      } else if (plot.water <= 0.02) {            // thirsty droplet plea
        ctx.fillStyle = '#57b6d9';
        ctx.beginPath(); ctx.moveTo(c.x + 26, y + 8);
        ctx.quadraticCurveTo(c.x + 34, y + 22, c.x + 26, y + 26);
        ctx.quadraticCurveTo(c.x + 18, y + 22, c.x + 26, y + 8); ctx.fill();
      }
      // growth bar
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.beginPath(); ctx.roundRect(x + 10, y + GRID.tile - 11, GRID.tile - 20, 6, 3); ctx.fill();
      ctx.fillStyle = stageOf(plot) === 4 ? '#ffd93b' : '#7ed957';
      ctx.beginPath(); ctx.roundRect(x + 10, y + GRID.tile - 11, (GRID.tile - 20) * plot.growth, 6, 3); ctx.fill();
    }
    if (ui.hover && ui.hover.col === col && ui.hover.row === row) {
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.roundRect(x - 2, y - 2, GRID.tile + 4, GRID.tile + 4, 12); ctx.stroke();
    }
  }
}

// Gulu: orange bob, fish hairpins, maid dress, big orange whale tail, tool in hand.
function drawGulu(ctx, state, t) {
  const p = state.player;
  const bob = p.moving ? Math.abs(Math.sin(t * 11)) * 5 : Math.sin(t * 2.2) * 1.6;
  const swing = p.swing > 0 ? Math.sin((1 - p.swing) * Math.PI) : 0;
  ctx.save(); ctx.translate(p.x, p.y - bob); ctx.scale(p.dir, 1);
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.beginPath(); ctx.ellipse(0, 44 + bob, 30, 8, 0, 0, 7); ctx.fill();
  // whale tail sweeping behind her
  const wag = Math.sin(t * (p.moving ? 7 : 2.4)) * 0.16;
  ctx.save(); ctx.translate(-14, 26); ctx.rotate(-0.5 + wag);
  ctx.fillStyle = '#f08a3c';
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-34, -6, -52, -30); ctx.quadraticCurveTo(-30, -34, -26, -16);
  ctx.quadraticCurveTo(-16, -34, -4, -30); ctx.quadraticCurveTo(-8, -12, 4, 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffb37a';
  ctx.beginPath(); ctx.ellipse(-24, -14, 15, 8, -0.6, 0, 7); ctx.fill();
  ctx.restore();
  // legs and shoes
  const step = p.moving ? Math.sin(t * 11) * 9 : 0;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-13 + step * 0.6, 26, 9, 16); ctx.fillRect(5 - step * 0.6, 26, 9, 16);
  ctx.fillStyle = '#333';
  ctx.beginPath(); ctx.ellipse(-9 + step * 0.6, 44, 9, 5, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(10 - step * 0.6, 44, 9, 5, 0, 0, 7); ctx.fill();
  // maid dress with white apron
  ctx.fillStyle = '#2e2a3a';
  ctx.beginPath(); ctx.moveTo(-13, -16); ctx.lineTo(13, -16);
  ctx.lineTo(27, 30); ctx.quadraticCurveTo(0, 40, -27, 30); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(-11, -8); ctx.lineTo(11, -8);
  ctx.lineTo(19, 28); ctx.quadraticCurveTo(0, 35, -19, 28); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8452c';                                   // red collar bow
  ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(-11, -20); ctx.lineTo(-11, -7); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(11, -20); ctx.lineTo(11, -7); ctx.closePath(); ctx.fill();
  // arms: back arm rests, front arm swings the tool
  ctx.strokeStyle = '#ffd9b8'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-11, -10); ctx.lineTo(-20, 8 + swing * 4); ctx.stroke();
  const armA = -0.5 - swing * 1.5;
  const handX = 12 + Math.cos(armA) * 22, handY = -8 - Math.sin(armA) * 22;
  ctx.beginPath(); ctx.moveTo(11, -10); ctx.lineTo(handX, handY); ctx.stroke();
  drawTool(ctx, p.tool, handX, handY, armA, swing);
  // head: skin, orange bob hair, fish pins, face
  ctx.fillStyle = '#ffe3c4'; ctx.beginPath(); ctx.arc(0, -38, 24, 0, 7); ctx.fill();
  ctx.fillStyle = '#f58a2e';
  ctx.beginPath(); ctx.arc(0, -44, 27, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.beginPath(); ctx.roundRect(-29, -52, 13, 38, 6); ctx.fill();
  ctx.beginPath(); ctx.roundRect(16, -52, 13, 38, 6); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -58, 26, 15, 0, Math.PI, 0); ctx.fill();
  for (const fx of [-25, 25]) {                                // little fish hairpins
    ctx.fillStyle = '#57b6d9';
    ctx.beginPath(); ctx.ellipse(fx, -52, 8, 5, fx < 0 ? 0.5 : -0.5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(fx + (fx < 0 ? -7 : 7), -52);
    ctx.lineTo(fx + (fx < 0 ? -13 : 13), -57); ctx.lineTo(fx + (fx < 0 ? -13 : 13), -47);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#123'; ctx.beginPath(); ctx.arc(fx + (fx < 0 ? 3 : -3), -53, 1.6, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#33303e';                                   // eyes + blush + smile
  ctx.beginPath(); ctx.ellipse(-9, -38, 3.2, 4.6, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(10, -38, 3.2, 4.6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(-10, -40, 1.3, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(9, -40, 1.3, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,140,140,.65)';
  ctx.beginPath(); ctx.ellipse(-16, -31, 5.5, 3.4, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(17, -31, 5.5, 3.4, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#a85b4a'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(1, -33, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.restore();
}

function drawTool(ctx, tool, x, y, armA, swing) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-armA - 0.4 - swing * 0.9);
  if (tool === 'can') {
    ctx.fillStyle = '#57b6d9';
    ctx.beginPath(); ctx.roundRect(-4, -16, 24, 26, 6); ctx.fill();
    ctx.strokeStyle = '#2e7fb8'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(18, -8); ctx.lineTo(38, 6); ctx.stroke();
    ctx.fillStyle = '#2e7fb8'; ctx.beginPath(); ctx.arc(40, 8, 6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#2e7fb8'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(8, -18, 9, Math.PI, 0); ctx.stroke();
    if (swing > 0.25) {                                        // water droplets
      ctx.fillStyle = 'rgba(120,200,255,.9)';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath(); ctx.arc(44 + i * 6, 14 + i * i * 1.6, 3, 0, 7); ctx.fill();
      }
    }
  } else if (tool === 'sickle') {
    ctx.strokeStyle = '#7a4a26'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(16, -18); ctx.stroke();
    ctx.strokeStyle = '#cfd8e3'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(26, -24, 17, Math.PI * 0.9, Math.PI * 1.95); ctx.stroke();
  } else {                                                     // hoe
    ctx.strokeStyle = '#7a4a26'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-6, 10); ctx.lineTo(24, -26); ctx.stroke();
    ctx.fillStyle = '#9aa7b5';
    ctx.beginPath(); ctx.moveTo(24, -26); ctx.lineTo(44, -18); ctx.lineTo(40, -6); ctx.lineTo(22, -14);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, ui) {
  for (const p of ui.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    if (p.star) drawStar(ctx, p.x, p.y, p.size, p.color);
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}
function drawFloaters(ctx, ui) {
  for (const f of ui.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    text(ctx, f.text, f.x, f.y, 21, f.color, 'center');
    ctx.strokeStyle = 'rgba(43,29,58,.8)'; ctx.lineWidth = 3;
    ctx.font = `bold 21px ${FONT}`; ctx.textAlign = 'center';
    ctx.strokeText(f.text, f.x, f.y); ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}
function drawRain(ctx, t) {
  ctx.strokeStyle = 'rgba(170,215,255,.55)'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 130; i++) {
    const x = (i * 97 + t * 260) % (W + 60) - 30;
    const y = (i * 61 + t * 620) % H;
    ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 17);
  }
  ctx.stroke();
}

function drawTopBar(ctx, state, t) {
  panel(ctx, 14, 12, 560, 58, 16);
  text(ctx, "Gulu's Rice Paddy", 32, 34, 27, '#ffe9bd');
  const season = seasonOf(state);
  const wx = state.weather === 'rain' ? 'Rain' : state.weather === 'cloudy' ? 'Cloudy' : 'Sunny';
  text(ctx, `Day ${state.day} · ${season.name} ${season.cn} ${seasonDay(state)}/7 · ${wx}`,
    32, 58, 18, '#cfe8ff');
  // sun dial showing the time of day
  ctx.strokeStyle = 'rgba(255,233,189,.7)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(512, 52, 30, Math.PI, 0); ctx.stroke();
  const a = Math.PI * (1 - state.dayTime);
  ctx.fillStyle = '#ffdf6b';
  ctx.beginPath(); ctx.arc(512 + Math.cos(a) * 30, 52 - Math.sin(a) * 30, 7, 0, 7); ctx.fill();
  panel(ctx, 1096, 12, 170, 58, 16);
  coinIcon(ctx, 1124, 41, 14);
  text(ctx, String(state.coins), 1148, 41, 28, '#ffd93b');
  text(ctx, `earned ${state.earned}`, 1181, 62, 13, '#cfe8ff', 'center', 'normal');
}

function drawOrderCard(ctx, state) {
  const o = state.order; if (!o) return;
  const crop = cropById(o.crop);
  const ready = state.harvest[o.crop] >= o.qty;
  panel(ctx, 838, 76, 424, 58, 14, ready ? 'rgba(46,94,44,.92)' : 'rgba(43,29,58,.82)');
  drawCropIcon(ctx, crop, 868, 105, 34);
  text(ctx, `Order: ${o.qty} ${crop.name} for ${o.who}`, 896, 94, 18, '#fff');
  text(ctx, ready ? `Click to deliver · +${o.reward} coins!`
                  : `You hold ${state.harvest[o.crop]}/${o.qty} · pays ${o.reward} coins`,
    896, 118, 16, ready ? '#b8ffb0' : '#cfe8ff', 'left', 'normal');
}

function drawInventoryBar(ctx, state, ui) {
  panel(ctx, 14, 700, 210, 90, 16);
  text(ctx, 'SEEDS & HARVEST', 30, 720, 15, '#ffe9bd');
  text(ctx, 'WASD move · Space work', 30, 744, 15, '#cfe8ff', 'left', 'normal');
  text(ctx, 'Click a plot to walk & work', 30, 764, 15, '#cfe8ff', 'left', 'normal');
  text(ctx, '1-4 pick seed · B shop', 30, 784, 15, '#cfe8ff', 'left', 'normal');

  CROPS.forEach((crop, i) => {
    const x = 236 + i * 176, selected = state.selected === crop.id;
    panel(ctx, x, 706, 164, 84, 14, selected ? 'rgba(122,74,38,.95)' : 'rgba(43,29,58,.82)');
    if (selected) { ctx.strokeStyle = '#ffd93b'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.roundRect(x, 706, 164, 84, 14); ctx.stroke(); }
    drawCropIcon(ctx, crop, x + 30, 738, 40);
    text(ctx, `${i + 1} ${crop.name}`, x + 58, 726, 18, '#fff');
    text(ctx, `seed ${state.seeds[crop.id]} · basket ${state.harvest[crop.id]}`, x + 58, 748, 15, '#cfe8ff', 'left', 'normal');
    text(ctx, `sell ${crop.sell}`, x + 14, 774, 15, '#ffd93b', 'left', 'normal');
    const canAfford = state.coins >= crop.seed * 5;
    panel(ctx, x + 96, 752, 60, 30, 9, canAfford ? 'rgba(63,145,66,.95)' : 'rgba(90,90,100,.9)');
    text(ctx, `+5 · ${crop.seed * 5}`, x + 126, 768, 15, '#fff', 'center');
  });

  panel(ctx, 952, 706, 140, 40, 12, 'rgba(63,145,66,.95)');
  text(ctx, 'SELL ALL', 1022, 727, 19, '#fff', 'center');
  panel(ctx, 952, 752, 140, 38, 12, ui.shopOpen ? 'rgba(122,74,38,.95)' : 'rgba(74,90,160,.95)');
  text(ctx, 'SHOP (B)', 1022, 772, 18, '#fff', 'center');
  panel(ctx, 1104, 706, 162, 84, 14);
  const stars = Math.min(5, 1 + Math.floor(state.earned / 400));
  for (let i = 0; i < 5; i++)
    drawStar(ctx, 1132 + i * 28, 730, 12, i < stars ? '#ffd93b' : 'rgba(255,255,255,.25)');
  text(ctx, `orders done: ${state.ordersDone}`, 1185, 758, 15, '#cfe8ff', 'center', 'normal');
  text(ctx, 'goal: 5-star farm!', 1185, 778, 15, '#ffe9bd', 'center', 'normal');
}

function drawMessage(ctx, state) {
  ctx.font = `bold 20px ${FONT}`;
  const w = Math.min(900, ctx.measureText(state.message).width + 52);
  panel(ctx, (W - w) / 2, 142, w, 44, 22, 'rgba(253,243,224,.94)');
  text(ctx, state.message, W / 2, 165, 20, '#5d3d24', 'center');
}

function drawShop(ctx, state, ui) {
  ctx.fillStyle = 'rgba(20,12,34,.55)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 400, 150, 480, 470, 20, 'rgba(43,29,58,.96)');
  text(ctx, 'Village Shop', 640, 188, 30, '#ffe9bd', 'center');
  coinIcon(ctx, 586, 220, 11);
  text(ctx, `${state.coins} coins`, 606, 220, 19, '#ffd93b');
  UPGRADES.forEach((up, i) => {
    const y = 238 + i * 92, owned = state.upgrades[up.id] >= up.max;
    const afford = state.coins >= up.cost;
    panel(ctx, 430, y, 420, 80, 14, owned ? 'rgba(46,94,44,.9)' : 'rgba(255,255,255,.08)');
    text(ctx, up.name, 452, y + 26, 21, '#fff');
    text(ctx, up.desc, 452, y + 54, 16, '#cfe8ff', 'left', 'normal');
    if (owned) text(ctx, 'OWNED ✓', 828, y + 40, 18, '#b8ffb0', 'right');
    else {
      coinIcon(ctx, 762, y + 40, 11);
      text(ctx, String(up.cost), 782, y + 40, 21, afford ? '#ffd93b' : '#ff9d9d');
    }
    if (up.max > 1) text(ctx, `${state.upgrades[up.id]}/${up.max}`, 828, y + 62, 14, '#cfe8ff', 'right', 'normal');
  });
  text(ctx, 'Click an upgrade to buy · B or Esc to close', 640, 600, 16, '#cfe8ff', 'center', 'normal');
}

function drawTitle(ctx, t) {
  ctx.fillStyle = 'rgba(20,12,34,.45)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 180, 700, 330, 26, 'rgba(43,29,58,.94)');
  text(ctx, "Gulu's Rice Paddy", 640, 248, 54, '#ffe9bd', 'center');
  text(ctx, '咕噜的水稻田 · a whale-girl farming game', 640, 296, 22, '#ffb7d5', 'center');
  const lines = [
    'Plant, water and harvest rice, tomatoes, pumpkins',
    'and glowing star melons by the sea.',
    'Fill village orders, buy new land and tools,',
    'and grow a five-star farm across the seasons!',
  ];
  lines.forEach((s, i) => text(ctx, s, 640, 344 + i * 30, 20, '#e8f4ff', 'center', 'normal'));
  const pulse = 1 + Math.sin(t * 4) * 0.04;
  ctx.save(); ctx.translate(640, 478); ctx.scale(pulse, pulse);
  text(ctx, '▶  Click or press Space to start farming', 0, 0, 24, '#ffd93b', 'center');
  ctx.restore();
}
