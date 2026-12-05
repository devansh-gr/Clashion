// WebSocket to the game server. The server runs the match; this tab only sends answers.
const PROD_SERVER = 'wss://clashion.clashion.workers.dev';
const SERVER = import.meta.env.VITE_SERVER || (['localhost', '127.0.0.1'].includes(location.hostname) ? 'ws://localhost:8787' : PROD_SERVER);

// params: { create: 1, size, name } or { code, name }. Returns send(msg).
export function connect(params, recv, lost) {
  const ws = new WebSocket(`${SERVER}/ws?${new URLSearchParams(params)}`);
  let rejected = false;
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'error') rejected = true; recv(m); };
  ws.onclose = () => !rejected && lost('Lost connection to the game server.');
  return (msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg));
}
