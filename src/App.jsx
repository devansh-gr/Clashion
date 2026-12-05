import { useEffect, useRef, useState } from 'react';
import Battle, { SLOT_COLORS } from './Battle.jsx';
import { connect } from './net.js';
import { TIERS, team } from './game/tiers.js';

const INITIAL = { screen: 'home', names: [], size: 2, me: 0, hp: [0, 0], maxHp: 300, locked: {}, misses: [], reveal: null, over: null, ready: [], anim: { lunge: {}, hit: {} } };

export default function App() {
  const [s, setS] = useState(INITIAL);
  const [name, setName] = useState(localStorage.getItem('name') || '');
  const [code, setCode] = useState(new URLSearchParams(location.search).get('room') || '');
  const [mode, setMode] = useState(2);
  const [err, setErr] = useState('');
  const [answer, setAnswer] = useState('');
  const [shake, setShake] = useState(0);
  const [left, setLeft] = useState(1);
  const send = useRef(() => {});
  const inputRef = useRef();

  const recv = (m) => setS((p) => {
    switch (m.t) {
      case 'room': return { ...p, code: m.code, size: m.size, me: m.you, names: m.names, screen: m.names.includes(null) ? 'wait' : p.screen };
      case 'error': setErr(m.msg); return { ...p, screen: 'home' };
      case 'start': return { ...p, screen: 'battle', hp: m.hp, maxHp: m.maxHp, prompt: null, reveal: null, over: null, ready: [], locked: {}, banner: 'Get ready!' };
      case 'round': setAnswer(''); setTimeout(() => inputRef.current?.focus(), 50);
        return { ...p, typed: null, prompt: m.prompt, roundN: m.n, total: m.total, sudden: m.sudden, endsAt: Date.now() + m.ms, ms: m.ms, locked: {}, misses: [], reveal: null, banner: null };
      case 'reject': setShake((k) => k + 1); setAnswer(''); return { ...p, misses: [...p.misses, m.text] };
      case 'locked': return { ...p, locked: { ...p.locked, [m.who]: m.text ?? true }, ...(m.typed !== undefined && { typed: m.typed }) };
      case 'reveal': {
        const t = performance.now() / 1000, lunge = {}, hit = {};
        m.results.forEach((r, i) => { if (r?.dmg) { lunge[i] = t; hit[1 - team(i)] = t + 0.35; } });
        return { ...p, reveal: m, hp: m.hp, prev: p.hp, anim: { lunge, hit } };
      }
      case 'over': return { ...p, over: m };
      case 'rematch': return { ...p, ready: m.ready };
      case 'left': setErr(`${m.name ?? 'A player'} left.`); return { ...p, screen: 'wait', over: null };
      default: return p;
    }
  });
  const lost = (msg) => { setErr(msg); setS(INITIAL); };

  useEffect(() => {
    if (!s.endsAt || s.reveal) return;
    const iv = setInterval(() => setLeft(Math.max(0, (s.endsAt - Date.now()) / s.ms)), 100);
    return () => clearInterval(iv);
  }, [s.endsAt, s.reveal]);

  const myName = () => { localStorage.setItem('name', name); return name.trim() || 'Player'; };
  const create = () => { setErr(''); send.current = connect({ create: 1, size: mode, name: myName() }, recv, lost); };
  const enter = () => { setErr(''); if (code.trim()) send.current = connect({ code: code.toUpperCase().trim(), name: myName() }, recv, lost); };
  const invited = new URLSearchParams(location.search).get('room');

  if (s.screen === 'home' && invited) return (
    <div className="screen home">
      <h1 className="logo">CLASHION</h1>
      <p className="tag">You're invited to room <b>{invited.toUpperCase()}</b></p>
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={16} placeholder="Your name" autoFocus
        onKeyDown={(e) => e.key === 'Enter' && enter()} />
      <button className="big" onClick={enter}>Join game</button>
      <p className="err">{err}</p>
      <a className="tag" href={location.pathname}>Create your own room instead</a>
    </div>
  );

  if (s.screen === 'home') return (
    <div className="screen home">
      <h1 className="logo">CLASHION</h1>
      <p className="tag">Name the rarest answer. Rare answers hit harder.</p>
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={16} placeholder="Your name" />
      <div className="seg">
        {[2, 4].map((n) => <button key={n} className={mode === n ? 'on' : ''} onClick={() => setMode(n)}>{n === 2 ? '1v1' : '2v2'}</button>)}
      </div>
      <button className="big" onClick={create}>Create room</button>
      <div className="row">
        <input className="code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={4} placeholder="CODE" />
        <button onClick={enter}>Join</button>
      </div>
      <p className="err">{err}</p>
      <ul className="tiers">{TIERS.map((t, i) => <li key={i} className={'t' + i}>{t.name} <b>{t.dmg}</b></li>)}</ul>
      <p className="rules">Everyone gets the same prompt and 30 seconds. Lock in one valid answer and its tier is the damage your team deals. If both teams give the same answer, it clashes and does no damage. If teammates give the same answer, it only counts once. 7 rounds, then sudden death if the teams are tied.</p>
    </div>
  );

  const myTeam = team(s.me);
  const slotsOf = (tm) => s.names.map((_, i) => i).filter((i) => team(i) === tm);

  if (s.screen === 'wait') return (
    <div className="screen">
      <p className="tag">Room code · {s.size === 2 ? '1v1' : '2v2'}</p>
      <h1 className="logo code-big">{s.code}</h1>
      <button onClick={() => navigator.clipboard.writeText(`${location.origin}${location.pathname}?room=${s.code}`)}>Copy invite link</button>
      <div className="teams">
        {[0, 1].map((tm) => (
          <div key={tm} className="team-col"><h3>Team {tm ? 'B' : 'A'}</h3>
            {slotsOf(tm).map((i) => <div key={i} className="slot" style={{ borderColor: SLOT_COLORS[i] }}>{s.names[i] ?? 'Waiting...'}</div>)}
          </div>
        ))}
      </div>
      <p className="err">{err}</p>
    </div>
  );

  const Hud = ({ tm, side }) => {
    const pct = (s.hp[tm] / s.maxHp) * 100;
    const lostHp = s.reveal && s.prev ? s.prev[tm] - s.hp[tm] : 0;
    return (
      <div className={`hud ${side}`}>
        <div className="hud-names">{slotsOf(tm).map((i) => (
          <span key={i} style={{ color: SLOT_COLORS[i] }}>{s.names[i]}{i === s.me ? ' (you)' : ''}{s.locked[i] ? ' ✓' : ''}</span>
        ))}</div>
        <div className="hp-row"><b>HP</b><div className="hp-bar"><div className={`hp-fill ${pct < 25 ? 'red' : pct < 50 ? 'yellow' : ''}`} style={{ width: `${pct}%` }} /></div></div>
        <div className="hp-num">{s.hp[tm]} / {s.maxHp}</div>
        {lostHp > 0 && <div key={s.roundN} className="dmg-float">-{lostHp}</div>}
      </div>
    );
  };

  const mine = s.locked[s.me];
  const teammateLocks = slotsOf(myTeam).filter((i) => i !== s.me && typeof s.locked[i] === 'string');

  return (
    <div className="battle">
      <div className="stage">
        <Battle near={{ team: myTeam, slots: slotsOf(myTeam) }} far={{ team: 1 - myTeam, slots: slotsOf(1 - myTeam) }} anim={s.anim} hp={s.hp} />
        <Hud tm={1 - myTeam} side="foe" />
        <Hud tm={myTeam} side="ally" />
      </div>

      <div className="panel">
        {s.banner && <h2 className="banner">{s.banner}</h2>}
        {s.prompt && <>
          <p className="round">{s.sudden ? 'SUDDEN DEATH' : `Round ${s.roundN} of ${s.total}`}</p>
          <h2 className="prompt" key={s.roundN}>{s.prompt.split(' ').map((w, i) => <span key={i} style={{ animationDelay: `${i * 45}ms` }}>{w}&nbsp;</span>)}</h2>
          <div className="timer"><div className={left < 0.2 ? 'low' : ''} style={{ width: `${(s.reveal ? 0 : left) * 100}%` }} /></div>
        </>}

        {s.prompt && !s.reveal && (mine ? (
          <div className="locked-pill">LOCKED · {mine}{s.typed && <span className="typed"> (autocorrected from "{s.typed}")</span>}</div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); answer.trim() && send.current({ t: 'answer', text: answer.trim() }); }}>
            <input ref={inputRef} key={shake} className={shake ? 'answer shake' : 'answer'} value={answer} autoFocus
              onChange={(e) => setAnswer(e.target.value)} placeholder="Type an answer and press Enter" autoComplete="off" />
          </form>
        ))}
        {!s.reveal && <ul className="misses">{s.misses.map((m, i) => <li key={i}>{m}</li>)}</ul>}
        {!s.reveal && teammateLocks.map((i) => <p key={i} className="mate">{s.names[i]} locked: <b>{s.locked[i]}</b></p>)}

        {s.reveal && (
          <div className="reveal">
            <div className="cards">
              {s.names.map((n, i) => {
                const r = s.reveal.results[i];
                return (
                  <div key={i} className={`card t${r?.tier ?? 0} ${r?.tier === 4 ? 'mythic' : ''}`} style={{ animationDelay: `${i * 120}ms` }}>
                    <div className="card-who" style={{ color: SLOT_COLORS[i] }}>{n}</div>
                    <div className="card-ans">{r?.text ?? '-'}</div>
                    <div className="card-tier">{r ? TIERS[r.tier].name : 'No answer'}</div>
                    <div className="card-dmg">{r?.clash ? 'CLASH' : r?.dupe ? 'DUPLICATE' : `${r?.dmg ?? 0} dmg`}</div>
                  </div>
                );
              })}
            </div>
            <p className="tag">Mythic picks: {s.reveal.rarest.join(', ')}</p>
          </div>
        )}
      </div>

      {s.over && (
        <div className="over">
          <h1 className="logo">{s.over.winner === -1 ? 'DRAW' : s.over.winner === myTeam ? 'VICTORY' : 'DEFEAT'}</h1>
          <p className="tag">Your team {s.over.hp[myTeam]} HP · Opponents {s.over.hp[1 - myTeam]} HP</p>
          <button className="big" onClick={() => send.current({ t: 'rematch' })}>Rematch</button>
          <p className="tag">{s.ready.length ? `${s.ready.length}/${s.size} ready` : ''}</p>
        </div>
      )}
    </div>
  );
}
