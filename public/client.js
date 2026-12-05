const $ = (id) => document.getElementById(id);
const TIERS = ['Common', 'Uncommon', 'Rare', 'Epic', 'Mythic'];
const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
const send = (msg) => ws.send(JSON.stringify(msg));
let me = 0, names = [], maxHp = 300, tick;

// Display slot 0 is always "you".
const slot = (i) => (i === me ? 0 : 1);

function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('hidden', s.id !== id);
}

$('name').value = localStorage.getItem('name') || '';
$('code').value = new URLSearchParams(location.search).get('room') || '';
const myName = () => { localStorage.setItem('name', $('name').value); return $('name').value.trim() || 'Player'; };
$('create').onclick = () => send({ t: 'create', name: myName() });
$('join').onclick = () => send({ t: 'join', name: myName(), code: $('code').value });
$('copy').onclick = () => navigator.clipboard.writeText(`${location.origin}/?room=${$('roomCode').textContent}`);
$('rematch').onclick = () => send({ t: 'rematch' });
$('form').onsubmit = (e) => {
  e.preventDefault();
  const text = $('answer').value.trim();
  if (text) send({ t: 'answer', text });
};

function setHp(hp, animate) {
  hp.forEach((h, i) => {
    const f = $('f' + slot(i));
    const prev = Number(f.dataset.hp ?? maxHp);
    f.dataset.hp = h;
    f.querySelector('.fill').style.width = `${(h / maxHp) * 100}%`;
    f.querySelector('.fill').classList.toggle('low', h < maxHp * 0.3);
    f.querySelector('.hp').textContent = `${h} / ${maxHp}`;
    if (animate && h < prev) {
      const d = document.createElement('span');
      d.className = 'dmg'; d.textContent = `-${prev - h}`;
      f.appendChild(d); setTimeout(() => d.remove(), 1400);
      f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
    }
  });
}

const handlers = {
  room(m) {
    me = m.you; names = m.names;
    $('roomCode').textContent = m.code;
    names.forEach((n, i) => { $('f' + slot(i)).querySelector('.fname').textContent = n ?? '...'; });
    if (names.includes(null)) show('wait');
  },
  error(m) { $('err').textContent = m.msg; },
  start(m) {
    maxHp = m.maxHp;
    setHp(m.hp, false);
    show('game');
    $('reveal').classList.add('hidden');
    $('roundLabel').textContent = 'Get ready...';
    $('prompt').textContent = '';
    $('answer').disabled = true;
  },
  round(m) {
    $('reveal').classList.add('hidden');
    $('misses').innerHTML = '';
    for (const i of [0, 1]) $('f' + i).querySelector('.lock').textContent = '';
    $('roundLabel').textContent = m.sudden ? 'SUDDEN DEATH' : `Round ${m.n} of ${m.total}`;
    $('prompt').textContent = m.prompt;
    $('answer').disabled = false; $('answer').value = ''; $('answer').focus();
    clearInterval(tick);
    tick = setInterval(() => {
      const left = Math.max(0, m.endsAt - Date.now());
      $('timerFill').style.width = `${(left / m.ms) * 100}%`;
      if (!left) clearInterval(tick);
    }, 100);
  },
  reject(m) {
    const li = document.createElement('li'); li.textContent = m.text;
    $('misses').appendChild(li);
    $('answer').value = '';
    $('answer').classList.remove('shake'); void $('answer').offsetWidth; $('answer').classList.add('shake');
  },
  locked(m) {
    const el = $('f' + slot(m.who)).querySelector('.lock');
    if (m.who === me) { el.textContent = `Locked: ${m.text}`; $('answer').disabled = true; }
    else el.textContent = 'Locked in';
  },
  reveal(m) {
    clearInterval(tick);
    $('answer').disabled = true;
    m.results.forEach((r, i) => {
      const box = $('r' + slot(i));
      box.className = 'res ' + (r ? 't' + r.tier : 't0');
      box.innerHTML = '';
      const ans = document.createElement('div'); ans.className = 'ans';
      const meta = document.createElement('div'); meta.className = 'meta';
      ans.textContent = r ? r.text : 'No answer';
      meta.textContent = r ? `${TIERS[r.tier]} · ${r.dmg} damage` : '0 damage';
      box.append(ans, meta);
    });
    $('clash').classList.toggle('hidden', !m.clash);
    $('rarest').textContent = m.rarest.join(', ');
    $('reveal').classList.remove('hidden');
    setHp(m.hp, true);
  },
  over(m) {
    clearInterval(tick);
    setTimeout(() => {
      $('result').textContent = m.winner === -1 ? 'DRAW' : m.winner === me ? 'VICTORY' : 'DEFEAT';
      $('finalHp').textContent = `You ${m.hp[me]} HP, ${names[1 - me]} ${m.hp[1 - me]} HP`;
      $('rematchNote').textContent = '';
      show('over');
    }, 1500);
  },
  rematch(m) {
    $('rematchNote').textContent = m.ready.includes(me) ? 'Waiting for opponent...' : `${names[1 - me]} wants a rematch`;
  },
  left() {
    clearInterval(tick);
    $('err').textContent = '';
    show('wait');
  },
};

ws.onmessage = (e) => { const m = JSON.parse(e.data); handlers[m.t]?.(m); };
ws.onclose = () => { $('err').textContent = 'Disconnected. Refresh to reconnect.'; show('home'); };
