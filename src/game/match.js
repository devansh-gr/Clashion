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

// Edit distance with adjacent swaps ("retreiver" -> "retriever" is 1 edit).
function lev(a, b, max = 3) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

// How many typos we forgive for an answer this long (loose, like Krillion).
const allowed = (len) => (len < 3 ? 0 : len < 5 ? 1 : len < 9 ? 2 : 3);

const SMALL = new Set(['of', 'and', 'the', 'a', 'de', 'di', 'af', 'van', 'da', 'del', 'le']);
const ROMAN = /^(ii|iii|iv|vi|vii|viii)$/;
// "golden retriever" -> "Golden Retriever", "richard iii" -> "Richard III"
export function pretty(s) {
  return s.split(' ').map((w, i) => {
    if (ROMAN.test(w) || (w === 'v' && i > 0)) return w.toUpperCase();
    if (i > 0 && SMALL.has(w)) return w;
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join(' ');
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
      const entry = { id: normalize(aliases[0], p.strip), display: pretty(aliases[0]), tier };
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
  if (hit) return { ...hit, ...TIERS[hit.tier], corrected: false };
  const maxD = allowed(k.length);
  if (!maxD) return null;
  // Closest answer wins. On a tie, the more common answer wins, so mashing
  // keys can't fish for a Mythic. `corrected` tells the UI autocorrect kicked in.
  let best = null, bestD = maxD + 1;
  for (const [key, entry] of map) {
    let d = lev(k, key, maxD);
    if (k.length >= 5 && key.startsWith(k)) d = Math.min(d, 1);
    if (d < bestD || (d === bestD && best && entry.tier < best.tier)) { best = entry; bestD = d; }
  }
  return best ? { ...best, ...TIERS[best.tier], corrected: true } : null;
}

// A few of the rarest answers, shown after a round.
export function rarest(p, n = 3) {
  return [...p.tiers[4]].sort(() => Math.random() - 0.5).slice(0, n).map((a) => pretty(a.split('|')[0]));
}

// Adds an answer (e.g. one the AI judge accepted) and rebuilds the prompt's index on next use.
export function addAnswer(p, answer, tier) {
  if (index(p).has(normalize(answer, p.strip))) return;
  p.tiers[tier].push(answer);
  cache.delete(p);
}
