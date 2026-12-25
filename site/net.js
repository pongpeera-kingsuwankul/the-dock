// Tiny transport layer. Real play: PeerJS (WebRTC, peer-to-peer).
// Testing on one computer: add ?local=1 to both pages to use BroadcastChannel instead.
const PREFIX = 'cozyfish-v1-';
const LOCAL = new URLSearchParams(location.search).has('local');

export function isLocal() { return LOCAL; }

export function makeCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let s = '';
  for (let i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)];
  return s;
}

// Host side (game screen). onConn(conn) gets {id, send(msg), onMessage(fn), onClose(fn)}
export function host(code, { onReady, onConn, onError }) {
  if (LOCAL) {
    const bc = new BroadcastChannel(PREFIX + code);
    const conns = new Map();
    bc.onmessage = (e) => {
      const { from, to, msg, kind } = e.data;
      if (to !== 'host') return;
      if (kind === 'open') {
        const c = makeConn(from, (m) => bc.postMessage({ from: 'host', to: from, msg: m }));
        conns.set(from, c);
        bc.postMessage({ from: 'host', to: from, kind: 'accept' });
        onConn(c);
      } else if (kind === 'close') {
        conns.get(from)?._close();
        conns.delete(from);
      } else {
        conns.get(from)?._msg(msg);
      }
    };
    setTimeout(() => onReady(code), 0);
    return;
  }
  const peer = new window.Peer(PREFIX + code, { debug: 1 });
  peer.on('open', () => onReady(code));
  peer.on('error', (err) => onError && onError(err));
  peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
  peer.on('connection', (dc) => {
    const c = makeConn(dc.peer, (m) => { if (dc.open) dc.send(m); });
    dc.on('data', (d) => c._msg(d));
    dc.on('close', () => c._close());
    dc.on('error', () => c._close());
    dc.on('open', () => onConn(c));
  });
}

// Client side (phone). Returns {send, onMessage, onClose, onOpen}
export function join(code, { onOpen, onMessage, onClose, onError }) {
  if (LOCAL) {
    const me = 'p' + Math.random().toString(36).slice(2, 8);
    const bc = new BroadcastChannel(PREFIX + code);
    bc.onmessage = (e) => {
      const { to, kind, msg } = e.data;
      if (to !== me) return;
      if (kind === 'accept') onOpen();
      else onMessage(msg);
    };
    bc.postMessage({ from: me, to: 'host', kind: 'open' });
    addEventListener('pagehide', () => bc.postMessage({ from: me, to: 'host', kind: 'close' }));
    return { send: (m) => bc.postMessage({ from: me, to: 'host', msg: m }) };
  }
  const peer = new window.Peer({ debug: 1 });
  let dc = null;
  peer.on('error', (err) => onError && onError(err));
  peer.on('open', () => {
    dc = peer.connect(PREFIX + code, { reliable: true });
    dc.on('open', onOpen);
    dc.on('data', onMessage);
    dc.on('close', onClose);
    dc.on('error', onClose);
  });
  return { send: (m) => { if (dc && dc.open) dc.send(m); } };
}

function makeConn(id, sendFn) {
  let msgFn = () => {}, closeFn = () => {};
  return {
    id,
    send: sendFn,
    onMessage(f) { msgFn = f; },
    onClose(f) { closeFn = f; },
    _msg(m) { msgFn(m); },
    _close() { closeFn(); },
  };
}
