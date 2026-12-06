// Original 16x16 pixel creatures, one per element, drawn from character grids.
// Grid keys: . empty, o outline, b body, l light, d shade, w eye white, k pupil, a/y accents.
const BODY = [
  '....oooooooo....',
  '...obbbbbbbbo...',
  '..obllbbbbbbbo..',
  '..obwkbbbbwkbo..',
  '..obwwbbbbwwbo..',
  '..obbbbddbbbbo..',
  '..obbbbbbbbbbo..',
  '...obbbbbbbbo...',
  '...oddbbbbddo...',
  '....odo..odo....',
  '....oo....oo....',
];
const BLINK = { 3: '..obbbbbbbbbbo..', 4: '..obkkbbbbkkbo..' };

const CRESTS = {
  fire: ['.......a........', '......aya...a...', '.....ayya..aa...', '....aayyaaaya...', '.....aaaaaaa....'],
  water: ['.......a........', '......aaa.......', '.....aaaaa......', '.....ayaaa......', '......aaa.......'],
  wind: ['................', '...aa......aa...', '..a..a....a..a..', '.....a.......a..', '....a.......a...'],
  earth: ['................', '...aa......aa...', '...ada....ada...', '..adda....adda..', '..aaaa....aaaa..'],
  lightning: ['.........aa.....', '........aa......', '.......aaaa.....', '.........aa.....', '........aa......'],
};

export const ELEMENT_INFO = {
  water: { color: '#3fa7ff', pal: { b: '#3fa7ff', l: '#9fd6ff', d: '#1f5fb5', a: '#6fe3ff', y: '#ffffff' }, shot: '~~o~~o>', hit: 'SPLASH!' },
  fire: { color: '#ff7b39', pal: { b: '#ff7b39', l: '#ffb38a', d: '#c4421a', a: '#ffd23f', y: '#fff3b0' }, shot: ')))>>', hit: 'FWOOSH!' },
  wind: { color: '#7fe0a0', pal: { b: '#b8f2c8', l: '#ecfff2', d: '#6cc28a', a: '#dffbea', y: '#ffffff' }, shot: '~=~=~>', hit: 'WHOOSH!' },
  earth: { color: '#c08a55', pal: { b: '#b07a4a', l: '#d9a878', d: '#6e4a2a', a: '#9aa0a8', y: '#ffffff' }, shot: '[#][#]', hit: 'CRUNCH!' },
  lightning: { color: '#ffd93b', pal: { b: '#ffe14d', l: '#fff4a8', d: '#c9a400', a: '#fff07a', y: '#ffffff' }, shot: '/\\/\\/>', hit: 'ZZZAP!' },
};

const OUTLINE = '#1c1424';

// Draws an element's creature onto a canvas at 16x16 (CSS scales it up, pixelated).
export function drawCreature(canvas, element, blink = false) {
  const { pal } = ELEMENT_INFO[element];
  const rows = [...CRESTS[element], ...BODY.map((r, i) => (blink && BLINK[i]) || r)];
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 16, 16);
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    ctx.fillStyle = ch === 'o' || ch === 'k' ? OUTLINE : ch === 'w' ? '#ffffff' : pal[ch];
    ctx.fillRect(x, y, 1, 1);
  }));
}

// Low-res pixel battlefield: banded sky, clouds, hills, dithered grass, two platforms.
// Clouds on a transparent 192x108 canvas, drawn on their own layer so CSS can scroll them.
// The layer tiles: two copies side by side slide left forever.
export const CLOUDS = { near: [[20, 10], [120, 6], [160, 18], [70, 20]], far: [[45, 4], [100, 14], [175, 9]] };
export function drawClouds(canvas, clouds, small = false) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 192, 108);
  ctx.fillStyle = small ? '#e6f6ff' : '#ffffff';
  clouds.forEach(([x, y]) => small
    ? (ctx.fillRect(x, y, 10, 2), ctx.fillRect(x + 2, y - 1, 5, 1))
    : (ctx.fillRect(x, y, 18, 3), ctx.fillRect(x + 3, y - 2, 10, 2), ctx.fillRect(x + 2, y + 3, 14, 1)));
}

export function drawField(canvas) {
  const W = 192, H = 108, ctx = canvas.getContext('2d');
  const sky = ['#5ec8ff', '#74d0ff', '#8ad8ff', '#a2e0ff', '#bbe8ff'];
  sky.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * 11, W, 11); });
  ctx.fillStyle = '#6fb06a';
  for (let x = 0; x < W; x++) { const h = 8 + Math.round(5 * Math.sin(x / 13) + 3 * Math.sin(x / 5.3)); ctx.fillRect(x, 55 - h, 1, h); }
  ctx.fillStyle = '#8fd46a'; ctx.fillRect(0, 55, W, H - 55);
  ctx.fillStyle = '#7cc25a';
  for (let y = 55; y < H; y += 2) for (let x = (y / 2) % 4; x < W; x += 4) ctx.fillRect(x, y, 1, 1);
  const platform = (cx, cy, rx, ry) => {
    for (let y = -ry; y <= ry; y++) {
      const w = Math.round(rx * Math.sqrt(1 - (y * y) / (ry * ry)));
      ctx.fillStyle = y < 0 ? '#e2c98f' : '#c9ab6c'; ctx.fillRect(cx - w, cy + y, w * 2, 1);
    }
  };
  platform(140, 52, 30, 6);
  platform(52, 92, 40, 8);
}

// Menu backdrop: pixel sunset with stars, layered mountains, and a sun (same low-res canvas size).
export function drawSunset(canvas) {
  const W = 192, H = 108, ctx = canvas.getContext('2d');
  ['#1a1033', '#2a1545', '#43195a', '#6b1f63', '#9a2b5f', '#c94357', '#ee6a4a', '#ff9a45'].forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * 8, W, 8); });
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 40; i++) ctx.fillRect((i * 53) % W, (i * 29) % 30, 1, 1);
  ctx.fillStyle = '#ffd36b';
  for (let y = -10; y <= 10; y++) { const w = Math.round(Math.sqrt(100 - y * y)); ctx.fillRect(140 - w, 58 + y, w * 2, 1); }
  const ridge = (base, amp, f, color) => {
    ctx.fillStyle = color;
    for (let x = 0; x < W; x++) { const h = Math.round(amp * (Math.sin(x / f) + 0.5 * Math.sin(x / (f / 2.7) + 1)) + amp); ctx.fillRect(x, base - h, 1, H); }
  };
  ridge(70, 7, 17, '#3b1d4f');
  ridge(80, 6, 11, '#2a1540');
  ridge(92, 4, 7, '#1b0f2c');
}
