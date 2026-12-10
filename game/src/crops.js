// crops.js — the four crops Gulu grows, their economy and how each growth stage is drawn.
// Stage 0 seed, 1 sprout, 2 leafy, 3 budding, 4 ripe. Rice loves flooded paddy water,
// the star melon only ripens fast under a summer sun: time traded against money.

export const CROPS = [
  { id: 'rice',   name: 'Rice',       cn: '水稻', seed: 4,  sell: 11, grow: 20,  flooded: true,
    leaf: '#57b24a', dark: '#2e7d32', fruit: '#f2d06b', blurb: 'Gulu\'s beloved white rice' },
  { id: 'tomato', name: 'Tomato',     cn: '番茄', seed: 9,  sell: 26, grow: 36,  flooded: false,
    leaf: '#3f9e4d', dark: '#256b33', fruit: '#e8452c', blurb: 'Sun-sweet and juicy' },
  { id: 'pumpkin',name: 'Pumpkin',    cn: '南瓜', seed: 16, sell: 52, grow: 60,  flooded: false,
    leaf: '#6aa84f', dark: '#3d6b2f', fruit: '#f08a1d', blurb: 'Slow, round, worth it' },
  { id: 'melon',  name: 'Star Melon', cn: '星瓜', seed: 30, sell: 118, grow: 95, flooded: false,
    leaf: '#4a7fc9', dark: '#2c4f8a', fruit: '#7fd4ff', blurb: 'Glows at dusk, sells like a dream' },
];

export function cropById(id) { return CROPS.find(c => c.id === id); }

// Deterministic per-plot jitter so every plant leans its own way.
function jitter(seed, n) {
  let x = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function leaf(ctx, x, y, len, ang, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.32, len, 0);
  ctx.quadraticCurveTo(len * 0.5, len * 0.32, 0, 0);
  ctx.fill(); ctx.restore();
}

// Draw one plant centred at (x, y) on a tile of size s. t is seconds for sway.
export function drawCrop(ctx, crop, stage, x, y, s, t, seed) {
  const sway = Math.sin(t * 1.6 + seed) * 0.05;
  ctx.save(); ctx.translate(x, y); ctx.rotate(sway);
  if (stage === 0) {                       // seeds in a neat row
    ctx.fillStyle = '#e8dcc0';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.ellipse(i * s * 0.18, s * 0.1, s * 0.055, s * 0.04, 0.4, 0, 7); ctx.fill();
    }
  } else if (stage === 1) {                // two baby leaves
    leaf(ctx, 0, s * 0.14, s * 0.3, -2.5, crop.leaf);
    leaf(ctx, 0, s * 0.14, s * 0.3, -0.65, crop.dark);
    ctx.strokeStyle = crop.dark; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, s * 0.18); ctx.lineTo(0, s * 0.02); ctx.stroke();
  } else {
    const h = [0, 0, 0.42, 0.62, 0.78][stage] * s;   // plant height by stage
    const blades = crop.id === 'rice' ? 7 : 5;
    for (let i = 0; i < blades; i++) {
      const a = -Math.PI / 2 + (i - (blades - 1) / 2) * 0.34 + (jitter(seed, i) - 0.5) * 0.2;
      const len = h * (0.75 + jitter(seed, i + 9) * 0.45);
      leaf(ctx, (jitter(seed, i + 3) - 0.5) * s * 0.3, s * 0.2, len, a, i % 2 ? crop.leaf : crop.dark);
    }
    if (stage >= 3) drawFruit(ctx, crop, stage, s, t, seed);
  }
  ctx.restore();
}

function drawFruit(ctx, crop, stage, s, t, seed) {
  const ripe = stage === 4;
  const grow = ripe ? 1 : 0.55;
  if (crop.id === 'rice') {                // golden grain heads that bow when ripe
    for (let i = -2; i <= 2; i++) {
      const gx = i * s * 0.14, gy = -s * (0.34 + (2 - Math.abs(i)) * 0.07);
      ctx.strokeStyle = ripe ? '#d9a83c' : '#8fbf5a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(gx * 0.4, s * 0.15);
      ctx.quadraticCurveTo(gx, gy + s * 0.12, gx + (ripe ? s * 0.1 : 0), gy); ctx.stroke();
      ctx.fillStyle = ripe ? crop.fruit : '#b7d977';
      for (let g = 0; g < 5; g++) {
        ctx.beginPath();
        ctx.ellipse(gx + (ripe ? s * 0.1 : 0) + (g % 2 ? 4 : -4), gy + g * s * 0.045,
          s * 0.045 * grow + 1.5, s * 0.07 * grow + 2, 0.5, 0, 7);
        ctx.fill();
      }
    }
  } else if (crop.id === 'tomato') {
    const spots = [[-0.2, -0.3], [0.18, -0.42], [0.02, -0.16], [-0.26, -0.08], [0.28, -0.12]];
    for (const [fx, fy] of spots) {
      ctx.fillStyle = ripe ? crop.fruit : '#9ccb6b';
      ctx.beginPath(); ctx.arc(fx * s, fy * s, s * 0.11 * grow + 2, 0, 7); ctx.fill();
      if (ripe) { ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.beginPath(); ctx.arc(fx * s - 4, fy * s - 5, 3.5, 0, 7); ctx.fill(); }
    }
  } else if (crop.id === 'pumpkin') {
    const r = s * 0.3 * grow + 3;
    ctx.fillStyle = ripe ? crop.fruit : '#a9c46a';
    for (const k of [-0.55, 0, 0.55]) {
      ctx.beginPath(); ctx.ellipse(k * r, s * 0.2 - r * 0.72, r * 0.62, r * 0.78, 0, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(120,60,10,.45)'; ctx.lineWidth = 2;
    for (const k of [-0.3, 0.3]) {
      ctx.beginPath(); ctx.ellipse(k * r, s * 0.2 - r * 0.72, r * 0.3, r * 0.74, 0, 0, 7); ctx.stroke();
    }
    ctx.strokeStyle = '#4a7c2f'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, s * 0.2 - r * 1.45);
    ctx.quadraticCurveTo(4, s * 0.2 - r * 1.7, 10, s * 0.2 - r * 1.62); ctx.stroke();
  } else {                                 // star melon: a glowing blue orb with a star
    const r = s * 0.26 * grow + 3, cy = -s * 0.28;
    if (ripe) {
      const pulse = 0.35 + Math.sin(t * 3 + seed) * 0.12;
      const g = ctx.createRadialGradient(0, cy, r * 0.4, 0, cy, r * 2.1);
      g.addColorStop(0, `rgba(127,212,255,${pulse})`); g.addColorStop(1, 'rgba(127,212,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, cy, r * 2.1, 0, 7); ctx.fill();
    }
    ctx.fillStyle = ripe ? crop.fruit : '#8fb8d8';
    ctx.beginPath(); ctx.arc(0, cy, r, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.beginPath(); ctx.arc(-r * 0.35, cy - r * 0.4, r * 0.22, 0, 7); ctx.fill();
    if (ripe) drawStar(ctx, 0, cy, r * 0.42, '#fff3b0');
  }
}

export function drawStar(ctx, x, y, r, color) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r;
    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath(); ctx.fill(); ctx.restore();
}

// Small icon version for the inventory bar.
export function drawCropIcon(ctx, crop, x, y, s) {
  if (crop.id === 'rice') {
    ctx.strokeStyle = '#d9a83c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y + s * 0.4); ctx.lineTo(x, y - s * 0.3); ctx.stroke();
    ctx.fillStyle = crop.fruit;
    for (let g = 0; g < 6; g++) {
      ctx.beginPath();
      ctx.ellipse(x + (g % 2 ? 5 : -5), y - s * 0.32 + g * s * 0.11, 4, 6, g % 2 ? 0.6 : -0.6, 0, 7);
      ctx.fill();
    }
  } else if (crop.id === 'tomato') {
    ctx.fillStyle = crop.fruit; ctx.beginPath(); ctx.arc(x, y + 3, s * 0.34, 0, 7); ctx.fill();
    leaf(ctx, x, y - s * 0.22, s * 0.3, -0.5, crop.dark);
    leaf(ctx, x, y - s * 0.22, s * 0.3, -2.6, crop.leaf);
  } else if (crop.id === 'pumpkin') {
    ctx.fillStyle = crop.fruit;
    for (const k of [-0.5, 0, 0.5]) {
      ctx.beginPath(); ctx.ellipse(x + k * s * 0.3, y + 4, s * 0.24, s * 0.32, 0, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = '#4a7c2f'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, y - s * 0.24); ctx.lineTo(x + 3, y - s * 0.42); ctx.stroke();
  } else {
    ctx.fillStyle = crop.fruit; ctx.beginPath(); ctx.arc(x, y, s * 0.36, 0, 7); ctx.fill();
    drawStar(ctx, x, y, s * 0.2, '#fff3b0');
  }
}
