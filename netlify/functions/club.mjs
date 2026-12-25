// Pond Club: friends see each other's catches.
// One record per player device (p/<id>), written only by that player's game, so no shared counters.
import { getStore } from '@netlify/blobs';

const clip = (s, n) => String(s ?? '').replace(/[<>]/g, '').slice(0, n);
const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));

export default async (req) => {
  const store = getStore({ name: 'pond-club', consistency: 'strong' });
  if (req.method === 'GET') {
    const { blobs } = await store.list({ prefix: 'p/' });
    const players = (await Promise.all(blobs.slice(0, 200).map((b) => store.get(b.key, { type: 'json' })))).filter(Boolean);
    players.sort((a, b) => b.updated - a.updated);
    return Response.json({ players }, { headers: { 'cache-control': 'no-store' } });
  }
  if (req.method === 'POST') {
    let p;
    try { p = await req.json(); } catch { return new Response('Bad JSON', { status: 400 }); }
    const id = clip(p.id, 24);
    if (!/^[a-z0-9]{8,24}$/.test(id)) return new Response('Bad id', { status: 400 });
    if (p.share === false) { await store.delete('p/' + id); return Response.json({ ok: true, removed: true }); }
    const best = {};
    for (const [k, v] of Object.entries(p.best || {}).slice(0, 40)) if (/^[a-z]{2,12}$/.test(k)) best[k] = num(v, 0, 1000);
    const recent = (Array.isArray(p.recent) ? p.recent : []).slice(0, 15)
      .filter((c) => c && /^[a-z]{2,12}$/.test(c.fish))
      .map((c) => ({ fish: c.fish, size: num(c.size, 0, 1000), t: num(c.t, 0, 9e15) }));
    const rec = { id, name: clip(p.name, 14) || 'Angler', found: num(p.found, 0, 100), total: num(p.total, 0, 1e7), coins: num(p.coins, 0, 1e9), rod: clip(p.rod, 12), best, recent, updated: Date.now() };
    await store.setJSON('p/' + id, rec);
    return Response.json({ ok: true });
  }
  return new Response('Method not allowed', { status: 405 });
};

export const config = { path: '/api/club' };
