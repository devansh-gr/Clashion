import { useEffect, useRef, useState } from 'react';
import { drawCreature, drawField, ELEMENT_INFO } from './sprites.js';

// Spots on the field, in % of the stage. Near team bottom-left, far team top-right.
const SPOTS = {
  near: [[27, 86], [16, 90], [38, 90]],
  far: [[73, 49], [64, 47], [82, 47]],
};
const spot = (side, k, n) => SPOTS[side][n === 1 ? 0 : k + 1];

function Creature({ element, size, blink }) {
  const ref = useRef();
  useEffect(() => drawCreature(ref.current, element, blink), [element, blink]);
  return <canvas ref={ref} width={16} height={16} className="sprite" style={{ width: size, height: size }} />;
}

// near/far: { team, slots: [slot...] }. els: element per slot. anim: { id, attackers: [slot], hit: [team] }.
export default function Battle2D({ near, far, els, anim, hp }) {
  const field = useRef();
  const [blink, setBlink] = useState(false);
  useEffect(() => drawField(field.current), []);
  useEffect(() => {
    const iv = setInterval(() => { setBlink(true); setTimeout(() => setBlink(false), 160); }, 3200);
    return () => clearInterval(iv);
  }, []);

  const where = {};
  near.slots.forEach((s, k) => (where[s] = { side: 'near', pos: spot('near', k, near.slots.length) }));
  far.slots.forEach((s, k) => (where[s] = { side: 'far', pos: spot('far', k, far.slots.length) }));
  const center = (side) => SPOTS[side][0];

  return (
    <div className="field">
      <canvas ref={field} width={192} height={108} className="field-bg" />
      {[...near.slots, ...far.slots].map((slot) => {
        const { side, pos } = where[slot];
        const tm = side === 'near' ? near.team : far.team;
        const cls = [
          'mon', side,
          anim.attackers.includes(slot) ? (side === 'near' ? 'lunge-near' : 'lunge-far') : '',
          anim.hit.includes(tm) ? 'hurt' : '',
          hp[tm] <= 0 ? 'faint' : '',
        ].join(' ');
        return (
          <div key={`${slot}-${anim.id}`} className={cls} style={{ left: `${pos[0]}%`, top: `${pos[1]}%` }}>
            <Creature element={els[slot]} size={side === 'near' ? 'min(150px, 22vh)' : 'min(104px, 15vh)'} blink={blink} />
          </div>
        );
      })}
      {anim.attackers.map((slot, i) => {
        const { side } = where[slot];
        const from = where[slot].pos, to = center(side === 'near' ? 'far' : 'near');
        const info = ELEMENT_INFO[els[slot]];
        return (
          <div key={`fx-${slot}-${anim.id}`}>
            <pre className="shot" style={{ color: info.color, '--x0': `${from[0]}%`, '--y0': `${from[1] - 14}%`, '--x1': `${to[0]}%`, '--y1': `${to[1] - 14}%`, animationDelay: `${i * 140}ms` }}>{info.shot}</pre>
            <pre className="hit-text" style={{ color: info.color, left: `${to[0]}%`, top: `${to[1] - 30 - i * 7}%`, animationDelay: `${380 + i * 140}ms` }}>{info.hit}</pre>
          </div>
        );
      })}
    </div>
  );
}
