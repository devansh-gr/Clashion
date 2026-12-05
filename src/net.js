// PeerJS transport. The host's tab runs the engine; guests talk only to the host.
import Peer from 'peerjs';
import { createRoom } from './game/engine.js';

const PREFIX = 'clashion-room-';
const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join('');

// Returns send(msg). recv(msg) gets every engine message, lost(text) any fatal error.
export function host(name, size, recv, lost) {
  const code = newCode();
  const peer = new Peer(PREFIX + code);
  const conns = new Map(); // slot -> connection
  const room = createRoom(code, size, (idx, msg) => (idx === 0 ? recv(msg) : conns.get(idx)?.open && conns.get(idx).send(msg)));
  peer.on('open', () => room.join(0, name));
  peer.on('error', (e) => lost(`Connection error: ${e.type}`));
  peer.on('connection', (c) => {
    let slot = -1;
    c.on('data', (m) => {
      if (m.t !== 'join') return slot >= 0 && room.handle(slot, m);
      slot = room.freeSlot();
      if (slot < 0) return c.send({ t: 'error', msg: 'Room is full.' });
      conns.set(slot, c);
      room.join(slot, m.name);
    });
    c.on('close', () => { if (slot >= 0 && conns.get(slot) === c) { conns.delete(slot); room.leave(slot); } });
  });
  return (msg) => room.handle(0, msg);
}

export function join(name, code, recv, lost) {
  const peer = new Peer();
  let conn = null;
  peer.on('error', (e) => lost(e.type === 'peer-unavailable' ? 'No room with that code.' : `Connection error: ${e.type}`));
  peer.on('open', () => {
    conn = peer.connect(PREFIX + code, { reliable: true });
    conn.on('open', () => conn.send({ t: 'join', name }));
    conn.on('data', recv);
    conn.on('close', () => lost('Host left the game.'));
  });
  return (msg) => conn?.open && conn.send(msg);
}
