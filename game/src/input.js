// input.js — keyboard and mouse, scaled into the game's 1280x800 world.

export function makeInput(canvas, W, H) {
  const input = { keys: new Set(), mouse: { x: -99, y: -99 }, clicks: [], pressed: [] };
  function toWorld(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (!e.repeat) input.pressed.push(k);
    input.keys.add(k);
  });
  window.addEventListener('keyup', e => input.keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('mousemove', e => { input.mouse = toWorld(e); });
  canvas.addEventListener('mousedown', e => { input.clicks.push(toWorld(e)); });
  canvas.addEventListener('touchstart', e => {
    e.preventDefault();
    input.clicks.push(toWorld(e.touches[0]));
  }, { passive: false });
  return input;
}

export function moveVector(input) {
  const k = input.keys;
  let x = 0, y = 0;
  if (k.has('a') || k.has('arrowleft')) x -= 1;
  if (k.has('d') || k.has('arrowright')) x += 1;
  if (k.has('w') || k.has('arrowup')) y -= 1;
  if (k.has('s') || k.has('arrowdown')) y += 1;
  const len = Math.hypot(x, y);
  return len ? { x: x / len, y: y / len } : { x: 0, y: 0 };
}
