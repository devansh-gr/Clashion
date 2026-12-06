import { useEffect, useRef, useState } from 'react';
import Battle2D from './Battle2D.jsx';
import { ELEMENT_INFO, drawCreature, drawSunset, drawClouds, CLOUDS } from './sprites.js';
import { connect } from './net.js';
import { TIERS, team, ELEMENTS } from './game/tiers.js';

const INITIAL = { screen: 'home', names: [], els: [], size: 2, me: 0, hp: [0, 0], maxHp: 300, locked: {}, note: null, reveal: null, over: null, ready: [], anim: { id: 0, attackers: [], hit: [] } };

// Pixel sunset behind the menus, with clouds drifting across.
function Backdrop() {
  const sky = useRef(), clouds = useRef();
  useEffect(() => { drawSunset(sky.current); drawClouds(clouds.current, CLOUDS.far, true); }, []);
  return (
    <div className="backdrop">
      <canvas ref={sky} width={192} height={108} />
      <canvas ref={clouds} width={192} height={108} className="drift" />
    </div>
  );
}

function Creature({ element, size, blink }) {
  const ref = useRef();
  useEffect(() => drawCreature(ref.current, element, blink), [element, blink]);
  return <canvas ref={ref} width={16} height={16} className="sprite" style={{ width: size, height: size }} />;
}

export default function App() {
  const [s, setS] = useState(INITIAL);
  const [name, setName] = useState(localStorage.getItem('name') || '');
  const [code, setCode] = useState(new URLSearchParams(location.search).get('room') || '');
  const [mode, setMode] = useState(2);
  const [el, setEl] = useState(localStorage.getItem('el') || 'fire');
  const [err, setErr] = useState('');
  const [answer, setAnswer] = useState('');
  const [shake, setShake] = useState(0);
  const [copied, setCopied] = useState(false);
  const [left, setLeft] = useState(1);
  const send = useRef(() => {});
  const inputRef = useRef();

  const recv = (m) => setS((p) => {
    switch (m.t) {
      case 'room': return { ...p, code: m.code, size: m.size, me: m.you, names: m.names, els: m.els, screen: m.names.includes(null) ? 'wait' : p.screen };
      case 'error': setErr(m.msg); return { ...p, screen: 'home' };
      case 'start': return { ...p, screen: 'battle', hp: m.hp, maxHp: m.maxHp, prompt: null, reveal: null, over: null, ready: [], locked: {}, banner: 'Get ready!' };
      case 'round': setAnswer(''); setTimeout(() => inputRef.current?.focus(), 50);
        return { ...p, note: null, prompt: m.prompt, roundN: m.n, total: m.total, sudden: m.sudden, endsAt: Date.now() + m.ms, ms: m.ms, locked: {}, reveal: null, banner: null, checking: false };
      case 'checking': return { ...p, checking: true };
      // Like Krillion: keep what they typed and say why, in quotes.
      case 'reject': setShake((k) => k + 1); return { ...p, checking: false, note: { kind: 'reject', text: m.text } };
      // A typo or AI correction is only suggested: Enter again confirms it.
      case 'suggest': setAnswer(m.answer); setTimeout(() => inputRef.current?.focus(), 50);
        return { ...p, checking: false, note: { kind: 'suggest', typed: m.typed, answer: m.answer } };
      case 'locked': return { ...p, ...(m.who === p.me && { checking: false }), locked: { ...p.locked, [m.who]: m.text ?? true } };
      case 'reveal': {
        const attackers = m.results.map((r, i) => (r?.dmg ? i : -1)).filter((i) => i >= 0);
        const hit = [...new Set(attackers.map((i) => 1 - team(i)))];
        return { ...p, reveal: m, hp: m.hp, prev: p.hp, anim: { id: p.anim.id + 1, attackers, hit } };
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

  const myName = () => { localStorage.setItem('name', name); localStorage.setItem('el', el); return name.trim() || 'Player'; };
  const create = () => { setErr(''); send.current = connect({ create: 1, size: mode, name: myName(), el }, recv, lost); };
  const enter = () => { setErr(''); if (code.trim()) send.current = connect({ code: code.toUpperCase().trim(), name: myName(), el }, recv, lost); };
  const invited = new URLSearchParams(location.search).get('room');
  const color = (i) => ELEMENT_INFO[s.els[i]]?.color ?? '#eee';

  const Picker = () => (
    <div className="picker">
      {ELEMENTS.map((e) => (
        <button key={e} className={`el-card ${el === e ? 'on' : ''}`} style={{ '--c': ELEMENT_INFO[e].color }} onClick={() => setEl(e)}>
          <Creature element={e} size={72} />
          <span className="el-name">{e.toUpperCase()}</span>
          <span className="el-move">{ELEMENT_INFO[e].hit}</span>
        </button>
      ))}
    </div>
  );

  const HowTo = () => (
    <div className="how">
      <div className="how-step"><b>1</b><p>Everyone gets the same prompt and 15 seconds to answer.</p></div>
      <div className="how-step"><b>2</b><p>The rarer your answer, the harder it hits.</p>
        <ul className="tiers">{TIERS.map((t, i) => <li key={i} className={'t' + i}>{t.name} <b>{t.dmg}</b></li>)}</ul></div>
      <div className="how-step"><b>3</b><p>Same answer as the other team? It clashes for 0. Seven rounds, then sudden death.</p></div>
    </div>
  );

  if (s.screen === 'home' && invited) return (
    <div className="screen home">
      <Backdrop />
      <div className="window">
        <h1 className="logo">CLASHION</h1>
        <p className="tag">You're invited to room <b className="code-chip">{invited.toUpperCase()}</b></p>
        <label className="label">YOUR NAME</label>
        <input className="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={16} placeholder="Type your name" autoFocus
          onKeyDown={(e) => e.key === 'Enter' && enter()} />
        <label className="label">PICK YOUR ELEMENT</label>
        <Picker />
        <button className="big" onClick={enter}>Join game</button>
        <p className="err">{err}</p>
        <a className="link" href={location.pathname}>Create your own room instead</a>
      </div>
      <HowTo />
    </div>
  );

  if (s.screen === 'home') return (
    <div className="screen home">
      <Backdrop />
      <div className="window">
        <h1 className="logo">CLASHION</h1>
        <p className="tag">Name the rarest answer. Rare answers hit harder.</p>
        <label className="label">YOUR NAME</label>
        <input className="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={16} placeholder="Type your name" />
        <label className="label">PICK YOUR ELEMENT</label>
        <Picker />
        <div className="actions">
          <div className="seg">
            {[2, 4].map((n) => <button key={n} className={mode === n ? 'on' : ''} onClick={() => setMode(n)}>{n === 2 ? '1v1' : '2v2'}</button>)}
          </div>
          <button className="big" onClick={create}>Create room</button>
        </div>
        <div className="divider"><span>or join a friend</span></div>
        <div className="row">
          <input className="code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={4} placeholder="CODE"
            onKeyDown={(e) => e.key === 'Enter' && enter()} />
          <button onClick={enter}>Join</button>
        </div>
        <p className="err">{err}</p>
      </div>
      <HowTo />
    </div>
  );

  const myTeam = team(s.me);
  const slotsOf = (tm) => s.names.map((_, i) => i).filter((i) => team(i) === tm);

  if (s.screen === 'wait') return (
    <div className="screen">
      <Backdrop />
      <div className="window">
        <p className="label">ROOM CODE · {s.size === 2 ? '1v1' : '2v2'}</p>
        <h1 className="logo code-big">{s.code}</h1>
        <button onClick={() => { navigator.clipboard.writeText(`${location.origin}${location.pathname}?room=${s.code}`); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
          {copied ? 'Copied!' : 'Copy invite link'}
        </button>
        <div className="teams">
          {[0, 1].map((tm) => (
            <div key={tm} className="team-col"><h3>{tm === myTeam ? 'Your team' : 'Opponents'}</h3>
              {slotsOf(tm).map((i) => (
                <div key={i} className={`slot ${s.names[i] ? 'filled' : ''}`} style={{ '--c': color(i) }}>
                  {s.names[i] ? <><Creature element={s.els[i]} size={40} /><span>{s.names[i]}</span></> : <span className="waiting">Waiting for player...</span>}
                </div>
              ))}
            </div>
          ))}
        </div>
        <p className="err">{err}</p>
      </div>
    </div>
  );

  const Hud = ({ tm, side }) => {
    const pct = (s.hp[tm] / s.maxHp) * 100;
    const lostHp = s.reveal && s.prev ? s.prev[tm] - s.hp[tm] : 0;
    return (
      <div className={`hud ${side}`}>
        <div className="hud-names">{slotsOf(tm).map((i) => (
          <span key={i} style={{ color: color(i) }}>{s.names[i]}{i === s.me ? ' (you)' : ''}{s.locked[i] ? ' ✓' : ''}</span>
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
        <Battle2D near={{ team: myTeam, slots: slotsOf(myTeam) }} far={{ team: 1 - myTeam, slots: slotsOf(1 - myTeam) }} els={s.els} anim={s.anim} hp={s.hp} />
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

        {s.prompt && !s.reveal && !mine && s.note && (s.note.kind === 'suggest' ? (
          <p className="note suggest">"{s.note.typed}" → "{s.note.answer}" <span>press Enter again to confirm, or edit</span></p>
        ) : (
          <p className="note reject">"{s.note.text}": not a valid answer, try again</p>
        ))}
        {s.prompt && !s.reveal && (mine ? (
          <div className="locked-pill">LOCKED · {mine}</div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); answer.trim() && send.current({ t: 'answer', text: answer.trim() }); }}>
            <input ref={inputRef} key={shake} className={shake ? 'answer shake' : 'answer'} value={answer} autoFocus
              onChange={(e) => { setAnswer(e.target.value); s.note?.kind === 'reject' && setS((p) => ({ ...p, note: null })); }} placeholder="Type an answer and press Enter" autoComplete="off" />
          </form>
        ))}
        {!s.reveal && s.checking && <p className="checking">Checking your answer with the judge...</p>}
        {!s.reveal && teammateLocks.map((i) => <p key={i} className="mate">{s.names[i]} locked: <b>{s.locked[i]}</b></p>)}

        {s.reveal && (
          <div className="reveal">
            <div className="cards">
              {s.names.map((n, i) => {
                const r = s.reveal.results[i];
                return (
                  <div key={i} className={`card t${r?.tier ?? 0} ${r?.tier === 4 ? 'mythic' : ''}`} style={{ animationDelay: `${i * 120}ms` }}>
                    <div className="card-who" style={{ color: color(i) }}>{n}</div>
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
