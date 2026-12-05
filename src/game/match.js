import { TIERS } from './tiers.js';

export function normalize(str, strip = []) {
  const words = str
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9+#]+/g, ' ')
    .trim()
    .split(' ')
    .filter((w) => w && !strip.includes(w));
  if (words[0] === 'the') words.shift();
  return words.join('');
}

function singular(k) {
  if (k.length > 4 && k.endsWith('ies')) return k.slice(0, -3) + 'y';
  if (k.length > 3 && k.endsWith('s') && !k.endsWith('ss')) return k.slice(0, -1);
  return k;
}

function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

// Per prompt object: key -> { id, display, tier }. Built once and cached.
const cache = new WeakMap();
function index(p) {
  let map = cache.get(p);
  if (map) return map;
  map = new Map();
  p.tiers.forEach((answers, tier) => {
    for (const a of answers) {
      const aliases = a.split('|');
      const entry = { id: normalize(aliases[0], p.strip), display: aliases[0], tier };
      for (const al of aliases) {
        const k = normalize(al, p.strip);
        if (!map.has(k)) map.set(k, entry);
        const sk = singular(k);
        if (!map.has(sk)) map.set(sk, entry);
      }
    }
  });
  cache.set(p, map);
  return map;
}

export function judge(p, text) {
  const map = index(p);
  const k = normalize(text, p.strip);
  if (!k) return null;
  const hit = map.get(k) || map.get(singular(k));
  if (hit) return { ...hit, ...TIERS[hit.tier] };
  if (k.length < 5) return null;
  const maxD = k.length >= 8 ? 2 : 1;
  let best = null, bestD = maxD + 1, tie = false;
  for (const [key, entry] of map) {
    const d = lev(k, key);
    if (d < bestD) { best = entry; bestD = d; tie = false; }
    else if (d === bestD && entry.id !== best?.id) tie = true;
  }
  return best && !tie ? { ...best, ...TIERS[best.tier] } : null;
}

// A few of the rarest answers, shown after a round.
export function rarest(p, n = 3) {
  return [...p.tiers[4]].sort(() => Math.random() - 0.5).slice(0, n).map((a) => a.split('|')[0]);
}
