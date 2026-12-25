import { join } from './net.js';
import { FISH, RARITY, RARITY_COL, fishSprite } from './fish.js';
import { RODS, REELS, BAITS } from './gear.js';
import { SCENES, sceneFish, isOpen, unlockHint } from './scenes.js';
import { STATIONS } from './radio.js';

const $ = (id) => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- settings ----------
const DEF = { difficulty: 'normal', castBy: 'flick', sens: 1, aimSens: 1, zone: 'tilt', tiltAxis: 'pitch', invAim: false, invTilt: false, vib: 'on', share: 'on', name: '' };
let S = { ...DEF };
try { S = { ...DEF, ...JSON.parse(localStorage.getItem('cozyfish-phone2') || '{}') }; } catch (e) {}
const save = () => { try { localStorage.setItem('cozyfish-phone2', JSON.stringify(S)); } catch (e) {} };
// °/s thresholds. Tilting to aim stays under ~150°/s; a deliberate wrist flick is 300-600°/s.
// A flick has to stay over the line for 3 sensor readings in a row (~50 ms), so aiming wobbles don't count.
const DIFF = { easy: { flick: 230, snap: 160 }, normal: { flick: 290, snap: 200 }, hard: { flick: 350, snap: 250 } };

// ---------- join ----------
$('code').value = (qs.get('room') || '').toUpperCase();
$('name').value = S.name;
let link = null, connected = false;
const send = (m) => link && link.send(m);

$('joinBtn').onclick = async () => {
  const code = $('code').value.trim().toUpperCase();
  if (code.length !== 4) { $('err').textContent = 'Enter the 4-letter room code from the big screen.'; return; }
  S.name = $('name').value.trim() || 'Angler'; save();
  const perm = await askSensors(); // must start inside this tap
  if (perm !== 'granted' && perm !== 'n/a') $('err').textContent = 'Motion access: ' + perm;
  unlockAudio(); wake();
  sens.perm = perm;
  $('join').classList.remove('on'); $('play').classList.add('on');
  setTimeout(checkSensors, 1500);
  setPhase('Connecting…', 'Looking for the pond ' + code);
  link = join(code, {
    onOpen() { connected = true; send({ type: 'hello', name: S.name }); sendSettings(); },
    onMessage: handle,
    onClose() { connected = false; setPhase('Disconnected', 'Reload this page to rejoin.'); },
    onError(e) { setPhase('Could not connect', e.type === 'peer-unavailable' ? 'No pond with code ' + code + '. Check the big screen.' : String(e.type || e)); },
  });
};
// iPhone: ask for motion AND orientation in the same tap, at the same time.
// (Asking one after the other loses the tap, and iOS then silently refuses the second.)
async function askSensors() {
  const asks = [];
  if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) asks.push(DeviceMotionEvent.requestPermission());
  if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) asks.push(DeviceOrientationEvent.requestPermission());
  if (!asks.length) return 'n/a';
  try { const r = await Promise.all(asks); return r.every((x) => x === 'granted') ? 'granted' : r.join('/'); }
  catch (e) { return 'error: ' + (e.message || e); }
}
async function wake() { try { if ('wakeLock' in navigator) await navigator.wakeLock.request('screen'); } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && connected) wake(); });

// ---------- audio + vibration ----------
let ac = null;
function unlockAudio() { try { ac = new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); g.gain.value = 0; o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.01); } catch (e) {} }
function blip(freq = 880, dur = 0.12, vol = 0.35, type = 'square') {
  if (!ac || S.muted) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, ac.currentTime); o.frequency.exponentialRampToValueAtTime(freq * 1.5, ac.currentTime + dur);
  g.gain.setValueAtTime(vol, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
}
const vibrate = (p) => { if (S.vib === 'on' && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} };

// ---------- sensors ----------
const motion = { rr: { a: 0, b: 0, g: 0 } };
const orient = { beta: 0, gamma: 0 };
let crankAngle = null, crankHist = [];
const sens = { motion: 0, orient: 0, lastOrient: 0, perm: '' };
addEventListener('devicemotion', (e) => {
  const rr0 = e.rotationRate, ag0 = e.accelerationIncludingGravity;
  if ((rr0 && rr0.beta != null) || (ag0 && ag0.z != null)) sens.motion++; // empty events don't count
  // No orientation events (refused, or unsupported)? Work out tilt from gravity instead.
  const gr = e.accelerationIncludingGravity;
  if (gr && gr.z != null && performance.now() - sens.lastOrient > 500) {
    const gx = gravSign * gr.x, gy = gravSign * gr.y, gz = gravSign * gr.z;
    feedOrient(Math.atan2(gy, gz) * 180 / Math.PI, Math.atan2(-gx, Math.hypot(gy, gz)) * 180 / Math.PI);
  }
  const r = e.rotationRate || {};
  motion.rr = { a: r.alpha || 0, b: r.beta || 0, g: r.gamma || 0 };
  const a = e.acceleration;
  if (a && a.x != null) {
    if (Math.hypot(a.x, a.y) > 1.0) {
      const th = Math.atan2(a.y, a.x);
      if (crankAngle != null) {
        let d = th - crankAngle;
        while (d > Math.PI) d -= 2 * Math.PI;
        while (d < -Math.PI) d += 2 * Math.PI;
        if (Math.abs(d) < 2.0) crankHist.push([performance.now(), d]);
      }
      crankAngle = th;
    } else crankAngle = null;
  }
  onMotion();
});
let betaHist = [], hasOrient = false;
function feedOrient(beta, gamma) {
  hasOrient = true; orient.beta = beta; orient.gamma = gamma || 0;
  const now = performance.now(); betaHist.push([now, beta]); while (betaHist.length && now - betaHist[0][0] > 350) betaHist.shift();
}
// iPhone and Android report gravity with opposite signs
const gravSign = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? -1 : 1;
addEventListener('deviceorientation', (e) => {
  if (e.beta == null) return;
  sens.orient++; sens.lastOrient = performance.now();
  feedOrient(e.beta, e.gamma);
});
// Wrist up = the rod tip rises: the phone's top tips back toward you (beta goes up) fast.
// Needs both a big rise in angle in the last ~0.3 s and a fast rotation, so a downward or sideways flick doesn't count.
const RISE = { easy: 12, normal: 18, hard: 24 };
function wristUp(minSpeed) {
  if (!betaHist.length) return false;
  const lo = Math.min(...betaHist.map((h) => h[1]));
  return orient.beta - lo > RISE[S.difficulty] && rotSpeed() > minSpeed;
}
const rotSpeed = () => Math.hypot(motion.rr.a, motion.rr.b, motion.rr.g);
function motionCrank() {
  const now = performance.now();
  crankHist = crankHist.filter((h) => now - h[0] < 600);
  return Math.abs(crankHist.reduce((s, h) => s + h[1], 0)) / (2 * Math.PI) / 0.6;
}

// ---------- state ----------
let phase = 'connecting', phaseT = 0, profile = null;
const pad = $('pad');
function setPhase(t, sub = '') { $('phaseText').textContent = t; $('phaseSub').textContent = sub; }
let padSaved = ['Hold here', ''];
function padUI(label, hint = '') { padSaved = [label, hint]; if (panelOpen) return; $('padLabel').textContent = label; $('padHint').textContent = hint; }

function handle(m) {
  if (m.type === 'panel') { panelOpen = m.open; showPanelPad(); return; }
  if (m.type === 'state') {
    phase = m.phase; phaseT = performance.now();
    pad.classList.remove('bite'); $('fishCard').style.display = 'none'; $('aimDot').style.display = 'none';
    $('meters').style.display = phase === 'reel' ? 'flex' : 'none';
    if (phase === 'ready') { setPhase('Ready to cast', m.text || ''); padUI('Hold here', 'hold · tilt (or slide your thumb) to aim · flick your wrist to cast'); }
    else if (phase === 'flying') { setPhase('Whoosh…'); padUI(''); }
    else if (phase === 'waiting') { setPhase('Waiting…', m.text || 'Relax. When it bites, flick your wrist up.'); padUI('〰️', 'tap here to reel in and recast'); }
    else if (phase === 'reel') { setPhase('Reel it in!', S.zone === 'tilt' ? 'Tilt to keep the fish in the zone · circle to reel' : 'Hold the pad to lift the zone · circle to reel'); padUI(S.zone === 'hold' ? 'Hold to lift' : '⟳', 'circle the phone, or your thumb here, to crank'); reelStart(); }
    else if (phase === 'lost') { setPhase(m.text || 'It got away', m.sub || ''); padUI('Tap to cast again'); vibrate([60, 40, 60]); }
    else if (phase === 'scared') { setPhase('Splash! It swam off', 'Wait for the bite before flicking up.'); padUI('Tap to cast again'); }
  } else if (m.type === 'nibble') vibrate(25);
  else if (m.type === 'bite') {
    phase = 'bite'; phaseT = performance.now();
    setPhase('BITE! Wrist up!', hasOrient ? 'flick the rod tip up toward you' : 'tap the pad (no motion sensor found)'); padUI(hasOrient ? '⬆ WRIST UP!' : 'TAP!'); pad.classList.add('bite');
    vibrate([200, 60, 200, 60, 300]); blip(660, 0.15); setTimeout(() => blip(990, 0.18), 160);
  } else if (m.type === 'tension') {
    $('tens').firstChild.style.width = (m.t * 100).toFixed(0) + '%';
    $('prog').firstChild.style.width = (m.p * 100).toFixed(0) + '%';
    $('tensTxt').textContent = m.t > 0.8 ? 'Careful!' : '';
    $('progTxt').textContent = Math.round(m.p * 100) + '%';
    if (m.t > 0.75 && performance.now() - lastBuzz > 280) { vibrate(30); lastBuzz = performance.now(); }
  } else if (m.type === 'caught') {
    phase = 'caught'; $('meters').style.display = 'none';
    const f = FISH.find((x) => x.id === m.id);
    const g = $('fishCan').getContext('2d'); g.clearRect(0, 0, 32, 16); g.drawImage(fishSprite(f), 0, 0);
    $('fishName').textContent = f.name + (m.isNew ? '  ✨NEW' : ''); $('fishName').style.color = RARITY_COL[f.r];
    $('fishInfo').textContent = `${RARITY[f.r]} · ${m.size} cm${m.record ? ' · new record!' : ''}`;
    $('fishCoins').textContent = `worth 🪙 ${m.value} · added to your creel`;
    $('fishCard').style.display = 'flex';
    setPhase('Caught!', 'Tap to cast again');
    vibrate([40, 30, 40, 30, 120]);
    blip(523, 0.1, 0.25, 'triangle'); setTimeout(() => blip(659, 0.1, 0.25, 'triangle'), 110); setTimeout(() => blip(784, 0.2, 0.25, 'triangle'), 220);
  } else if (m.type === 'radioState') { radioState = m; $('silentNote').style.display = m.audioOn === false ? 'block' : 'none'; $('silentNote').textContent = m.started === false ? '▶ Press "Play now" on the big screen to start (that also turns its sound on).' : '🔇 The big screen is silent: click it once to turn its sound on.'; if (m.muted != null) { S.muted = m.muted; save(); paintMute(); } renderRadio();
  } else if (m.type === 'profile') { profile = m.p; renderProfile(); if ($('places').classList.contains('on')) renderPlaces(); }
  else if (m.type === 'toast') { setPhase($('phaseText').textContent, m.text); }
  else if (m.type === 'spectate') { phase = 'idle'; setPhase('Someone else is fishing', 'Multiplayer on one screen is coming. Hang tight!'); padUI(''); }
}
let lastBuzz = 0;

// ---------- casting: hold → aim → flick ----------
let held = false, aim = null; // {base, x0, y0, d, s, hist, t0}
let touchPrev = null, touchHist = [];
function aimTick() {
  if (!aim) return;
  const k = S.aimSens, inv = S.invAim ? -1 : 1;
  let d = 0.45 + ((aim.base.beta - orient.beta) * k) / 35 - (aim.y - aim.y0) / 220;
  let s = (((orient.gamma - aim.base.gamma) * k) / 30 + (aim.x - aim.x0) / 140) * inv;
  aim.d += (clamp(d, 0, 1) - aim.d) * 0.35; aim.s += (clamp(s, -1, 1) - aim.s) * 0.35; // smoothed so the ring doesn't jitter
  const now = performance.now();
  aim.hist.push([now, aim.d, aim.s]); aim.hist = aim.hist.filter((h) => now - h[0] < 600);
  send({ type: 'aim', d: aim.d, s: aim.s });
  const r = pad.getBoundingClientRect(), dot = $('aimDot');
  dot.style.display = 'block'; dot.style.left = (50 + aim.s * 38) + '%'; dot.style.top = (88 - aim.d * 76) + '%';
  const bars = Math.min(9, Math.round(aim.meter * 10));
  $('readout').textContent = `distance ${Math.round(4 + aim.d * 26)} m · aim ${Math.round(aim.s * 40)}°` + (S.castBy === 'flick' ? `\nflick ${'▮'.repeat(bars)}${'▯'.repeat(10 - bars)} (full = cast)` : '');
}
function castNow(q, label) {
  if (!aim) return;
  const now = performance.now();
  const past = aim.hist.find((h) => now - h[0] < 200) || [0, aim.d, aim.s]; // aim from just before the flick
  clearInterval(aim.timer); aim = null; $('aimDot').style.display = 'none';
  send({ type: 'cast', d: past[1], s: past[2], q });
  phase = 'casting';
  setPhase(label, `${Math.round(4 + past[1] * 26)} m`);
  padUI('');
}
let over = 0, peak = 0;
function onMotion() {
  const m = rotSpeed(), D = DIFF[S.difficulty], thr = D.flick / S.sens;
  if (phase === 'ready' && aim) {
    aim.meter = Math.max(aim.meter * 0.9, m / thr);
    over = m > thr ? over + 1 : 0; peak = over ? Math.max(peak, m) : 0;
    if (S.castBy === 'flick' && over >= 3 && performance.now() - aim.t0 > 400) {
      const q = clamp((peak - thr) / (thr * 1.5), 0, 1);
      over = 0; castNow(0.4 + q * 0.6, q > 0.6 ? 'Perfect flick!' : 'Nice flick!');
    }
  } else if (phase === 'bite' && wristUp(D.snap / S.sens)) hook();
  else if (phase === 'waiting' && performance.now() - phaseT > 1500 && wristUp((D.snap * 1.8) / S.sens)) { phase = 'scaring'; send({ type: 'hook', early: true }); }
}
function hook() { phase = 'hooking'; pad.classList.remove('bite'); send({ type: 'hook' }); setPhase('Hooked!'); }

// While the Book or Friends panel is open on the big screen, the pad is a scroll pad.
let panelOpen = null, scrollY0 = null, scrollHist = [], scrollAcc = 0, scrollTimer = null;
function showPanelPad() {
  if (panelOpen) { $('padLabel').textContent = '↕'; $('padHint').textContent = `Swipe up and down to scroll the ${panelOpen === 'book' ? '📖 Book' : '👥 Friends'} · tap ${panelOpen === 'book' ? 'Book' : 'Friends'} again to close`; pad.classList.add('scrollpad'); }
  else { pad.classList.remove('scrollpad'); $('padLabel').textContent = padSaved[0]; $('padHint').textContent = padSaved[1]; }
}
pad.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  try { pad.setPointerCapture(e.pointerId); } catch (_) {}
  if (panelOpen) { scrollY0 = e.clientY; scrollHist = [[performance.now(), e.clientY]]; return; }
  held = true; pad.classList.add('held'); touchPrev = null;
  if (phase === 'ready') {
    aim = { base: { ...orient }, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, d: 0.45, s: 0, hist: [], t0: performance.now(), meter: 0 }; over = 0;
    aim.timer = setInterval(aimTick, 50); aimTick();
    send({ type: 'grip' });
    setPhase('Aim…', S.castBy === 'flick' ? 'tilt or slide to aim · flick your wrist (or let go) to cast' : 'tilt or slide to aim · let go to cast');
    padUI('');
  } else if (phase === 'bite') { if (!hasOrient) hook(); else setPhase('BITE! Wrist up!', 'lift the rod tip up with a flick, tapping won\'t hook it'); }
  else if (phase === 'waiting') send({ type: 'recall' });
  else if (phase === 'lost' || phase === 'scared' || phase === 'caught') send({ type: 'again' });
});
pad.addEventListener('pointermove', (e) => {
  if (panelOpen && scrollY0 != null) {
    scrollAcc += scrollY0 - e.clientY; scrollY0 = e.clientY; // finger up = scroll down, like a phone
    scrollHist.push([performance.now(), e.clientY]); if (scrollHist.length > 6) scrollHist.shift();
    if (!scrollTimer) scrollTimer = setTimeout(() => { scrollTimer = null; if (scrollAcc) send({ type: 'scroll', dy: scrollAcc }); scrollAcc = 0; }, 33);
    return;
  }
  if (!held) return;
  if (aim) { aim.x = e.clientX; aim.y = e.clientY; return; }
  if (phase !== 'reel') return;
  const r = pad.getBoundingClientRect();
  const th = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2));
  if (touchPrev != null) { let d = th - touchPrev; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; touchHist.push([performance.now(), d]); }
  touchPrev = th;
});
const release = () => {
  if (panelOpen && scrollY0 != null) {
    clearTimeout(scrollTimer); scrollTimer = null; if (scrollAcc) send({ type: 'scroll', dy: scrollAcc }); scrollAcc = 0; // flush, then fling
    const b = scrollHist[scrollHist.length - 1], recent = scrollHist.filter((h) => b[0] - h[0] <= 120), a = recent.length > 1 ? recent[0] : scrollHist[Math.max(0, scrollHist.length - 2)], dt = (b[0] - a[0]) / 1000;
    if (dt > 0 && performance.now() - b[0] < 150) send({ type: 'scroll', fling: (a[1] - b[1]) / dt });
    scrollY0 = null; return;
  }
  if (!held) return;
  held = false; pad.classList.remove('held'); touchPrev = null;
  if (aim && phase === 'ready') castNow(0.3, 'Gentle lob'); // letting go casts too: no flick needed
};
pad.addEventListener('pointerup', release);
pad.addEventListener('pointercancel', release);
pad.addEventListener('lostpointercapture', release);

// ---------- reeling ----------
let base = 0, reelTimer = null;
function reelStart() {
  base = S.tiltAxis === 'pitch' ? orient.beta : orient.gamma;
  crankHist = []; touchHist = [];
  clearInterval(reelTimer);
  reelTimer = setInterval(() => {
    if (phase !== 'reel') { clearInterval(reelTimer); return; }
    const raw = (S.tiltAxis === 'pitch' ? orient.beta : orient.gamma) - base;
    let tilt = Math.abs(raw) < 3 ? 0 : (raw - Math.sign(raw) * 3) / 27;
    tilt = clamp(tilt, -1, 1) * (S.invTilt ? -1 : 1) * (S.tiltAxis === 'pitch' ? -1 : 1);
    const now = performance.now();
    touchHist = touchHist.filter((h) => now - h[0] < 500);
    const tc = Math.abs(touchHist.reduce((s, h) => s + h[1], 0)) / (2 * Math.PI) / 0.5;
    const crank = Math.max(motionCrank(), tc);
    send({ type: 'reel', tilt, crank, hold: held, mode: S.zone });
    $('readout').textContent = `tilt ${tilt.toFixed(2)} · crank ${crank.toFixed(2)} rev/s`;
  }, 50);
}

// ---------- radio ----------
let radioState = null;
function renderRadio() {
  const el = $('stationList'); el.innerHTML = '';
  const cur = radioState ? radioState.station : null;
  for (const s of STATIONS) {
    const d = document.createElement('div'); d.className = 'item' + (s.id === cur ? ' eq' : '');
    const blurb = { off: 'Just the sounds of the place you are in.', lofi: 'Soft beats and warm keys. Never the same twice.', night: 'Slow, dreamy, sparkly. Lovely after dark.', fm: 'Lo-fi music, plus a host with fishing forecasts, weather and shout-outs for your friends.' }[s.id];
    d.innerHTML = `<div><b>${s.name}</b><span>${blurb}</span></div>`;
    const b = document.createElement('button');
    if (s.id === cur) { b.textContent = 'Playing'; b.disabled = true; } else { b.textContent = 'Tune in'; b.className = 'buy'; b.onclick = () => send({ type: 'radio', station: s.id }); }
    d.appendChild(b); el.appendChild(d);
  }
  if (radioState) {
    for (const [id, v] of [['masterVol', radioState.master], ['sfxVol', radioState.nature], ['radioVol', radioState.vol]]) if (v != null && document.activeElement !== $(id)) $(id).value = v;
    $('masterPct').textContent = Math.round((radioState.master ?? 0.8) * 100) + '%'; $('sfxPct').textContent = Math.round((radioState.nature ?? 0.5) * 100) + '%'; $('radioPct').textContent = Math.round(radioState.vol * 100) + '%';
  }
  if (radioState) { $('voiceSeg').querySelectorAll('button').forEach((b) => b.classList.toggle('sel', (b.dataset.v === '1') === !!radioState.voice)); }
}
$('radioVol').oninput = () => { send({ type: 'radio', vol: +$('radioVol').value }); $('radioPct').textContent = Math.round($('radioVol').value * 100) + '%'; };
$('masterVol').oninput = () => { send({ type: 'volume', master: +$('masterVol').value }); $('masterPct').textContent = Math.round($('masterVol').value * 100) + '%'; };
$('sfxVol').oninput = () => { send({ type: 'volume', nature: +$('sfxVol').value }); $('sfxPct').textContent = Math.round($('sfxVol').value * 100) + '%'; };
$('voiceSeg').querySelectorAll('button').forEach((b) => (b.onclick = () => send({ type: 'radio', voice: b.dataset.v === '1' })));

// ---------- places ----------
function renderPlaces() {
  const el = $('placeList'); el.innerHTML = '';
  if (!profile) { el.innerHTML = '<span class="sub">Connecting…</span>'; return; }
  const book = profile.book, here = profile.scene || 'lake';
  for (const s of SCENES) {
    const open = isOpen(s, book), list = sceneFish(s.id), got = list.filter((f) => book[f.id]).length;
    const d = document.createElement('div'); d.className = 'item' + (s.id === here ? ' eq' : '');
    let info;
    if (!open) info = `<b>🔒 ???</b><span>${unlockHint(s, book)}</span>`;
    else if (!s.built) info = `<b>${s.icon} ${s.name}</b><span>Discovered! Coming in a future update.</span>`;
    else info = `<b>${s.icon} ${s.name}</b><span>${s.blurb} · ${got}/${list.length} fish</span>`;
    d.innerHTML = `<div>${info}</div>`;
    if (open && s.built) {
      const b = document.createElement('button');
      if (s.id === here) { b.textContent = 'You\'re here'; b.disabled = true; }
      else { b.textContent = 'Go'; b.className = 'buy'; b.onclick = () => { send({ type: 'travel', id: s.id }); $('places').classList.remove('on'); }; }
      d.appendChild(b);
    }
    el.appendChild(d);
  }
}

// ---------- shop ----------
function renderProfile() {
  if (!profile) return;
  const P = profile;
  $('coins').textContent = '🪙 ' + P.coins; $('shopCoins').textContent = '🪙 ' + P.coins;
  const bait = BAITS.find((b) => b.id === P.baitSel);
  $('gearTxt').textContent = `${RODS.find((r) => r.id === P.rod).name} · ${bait.name}${bait.pack ? ' ×' + (P.bait[bait.id] || 0) : ''}`;
  const total = P.creel.reduce((a, c) => a + c.v, 0);
  $('coins').textContent = '🪙 ' + P.coins + (P.creel.length ? `  ·  🪣 ${total} to sell` : '');
  $('quickSell').textContent = P.creel.length ? `🪙 Sell ${P.creel.length} fish for ${total}` : '✓ Sold!';
  $('quickSell').disabled = !P.creel.length;
  const cr = $('creel'); cr.innerHTML = '';
  if (!P.creel.length) cr.innerHTML = '<span class="sub">Empty. Go catch something!</span>';
  for (const c of P.creel.slice(-40)) { const f = FISH.find((x) => x.id === c.id); const s = fishSprite(f); s.title = `${f.name} ${c.size} cm · 🪙${c.v}`; cr.appendChild(s); }
  $('sellBtn').textContent = P.creel.length ? `Sell all ${P.creel.length} for 🪙${total}` : 'Nothing to sell';
  $('sellBtn').disabled = !P.creel.length;
  const list = (el, items, kind) => {
    el.innerHTML = '';
    for (const it of items) {
      const owned = P.owned.includes(it.id), eq = P[kind] === it.id;
      const d = document.createElement('div'); d.className = 'item' + (eq ? ' eq' : '');
      d.innerHTML = `<div><b>${it.name}</b><span>${it.desc}</span></div>`;
      const b = document.createElement('button');
      if (eq) { b.textContent = 'Equipped'; b.disabled = true; }
      else if (owned) { b.textContent = 'Equip'; b.onclick = () => send({ type: 'equip', kind, id: it.id }); }
      else { b.textContent = '🪙 ' + it.price; b.className = 'buy'; b.disabled = P.coins < it.price; b.onclick = () => send({ type: 'buy', kind, id: it.id }); }
      d.appendChild(b); el.appendChild(d);
    }
  };
  list($('rodList'), RODS, 'rod'); list($('reelList'), REELS, 'reel');
  const bl = $('baitList'); bl.innerHTML = '';
  for (const it of BAITS) {
    const d = document.createElement('div'); d.className = 'item' + (P.baitSel === it.id ? ' eq' : '');
    const have = it.pack ? ` · you have ${P.bait[it.id] || 0}` : '';
    d.innerHTML = `<div><b>${it.name}</b><span>${it.desc}${have}</span></div>`;
    if (it.pack) { const b = document.createElement('button'); b.className = 'buy'; b.textContent = '🪙 ' + it.price; b.disabled = P.coins < it.price; b.onclick = () => send({ type: 'buy', kind: 'bait', id: it.id }); d.appendChild(b); }
    const u = document.createElement('button');
    u.textContent = P.baitSel === it.id ? 'Using' : 'Use'; u.disabled = P.baitSel === it.id || (it.pack && !(P.bait[it.id] > 0));
    u.onclick = () => send({ type: 'baitSel', id: it.id }); d.appendChild(u);
    bl.appendChild(d);
  }
}


// ---------- settings UI ----------
function sendSettings() { send({ type: 'settings', difficulty: S.difficulty, zone: S.zone, share: S.share === 'on' }); }
function seg(id, key) {
  const btns = $(id).querySelectorAll('button');
  const paint = () => btns.forEach((b) => b.classList.toggle('sel', b.dataset.v === S[key]));
  btns.forEach((b) => (b.onclick = () => { S[key] = b.dataset.v; paint(); save(); sendSettings(); }));
  paint();
}
seg('diffSeg', 'difficulty'); seg('castSeg', 'castBy'); seg('zoneSeg', 'zone'); seg('tiltSeg', 'tiltAxis'); seg('vibSeg', 'vib'); seg('shareSeg', 'share');
const paintInv = () => { $('invAim').textContent = 'Aim left/right: ' + (S.invAim ? 'inverted' : 'normal'); $('invTilt').textContent = 'Reel tilt: ' + (S.invTilt ? 'inverted' : 'normal'); };
$('invAim').onclick = () => { S.invAim = !S.invAim; paintInv(); save(); };
$('invTilt').onclick = () => { S.invTilt = !S.invTilt; paintInv(); save(); };
paintInv();
const slider = (id, key, lbl) => { $(id).value = S[key]; $(lbl).textContent = '×' + (+S[key]).toFixed(2); $(id).oninput = () => { S[key] = +$(id).value; $(lbl).textContent = '×' + S[key].toFixed(2); save(); }; };
slider('sens', 'sens', 'sensVal'); slider('aimSens', 'aimSens', 'aimVal');
$('setBtn').onclick = () => $('settings').classList.add('on');
$('shopBtn').onclick = () => { renderProfile(); $('shop').classList.add('on'); };
document.querySelectorAll('.closeBtn').forEach((b) => (b.onclick = () => b.closest('.overlay').classList.remove('on')));
$('sellBtn').onclick = () => send({ type: 'sell' });
// the Sell button on the catch card must not also count as a tap on the pad
['pointerdown', 'pointerup'].forEach((ev) => $('quickSell').addEventListener(ev, (e) => e.stopPropagation()));
$('quickSell').onclick = (e) => { e.stopPropagation(); send({ type: 'sell' }); };
$('radioBtn').onclick = () => { renderRadio(); $('radio').classList.add('on'); };
$('placesBtn').onclick = () => { renderPlaces(); $('places').classList.add('on'); };
$('bookBtn').onclick = () => send({ type: 'book' });
$('clubBtn').onclick = () => send({ type: 'club' });
const paintMute = () => ($('muteBtn').textContent = S.muted ? '🔇 Sound off (tap to turn on)' : '🔊 Sound on (tap to mute)');
$('muteBtn').onclick = () => { S.muted = !S.muted; save(); paintMute(); send({ type: 'mute', on: !!S.muted }); };
paintMute();

// ---------- sensor check ----------
function checkSensors() {
  const ok = sens.motion > 0;
  $('sensorFix').style.display = ok ? 'none' : 'block';
}
$('sensorFix').onclick = async () => {
  const perm = await askSensors(); sens.perm = perm;
  setTimeout(() => {
    checkSensors();
    if (!sens.motion) $('sensorFix').innerHTML = '⚠️ Still no motion data.<small>iPhone: use Safari, or allow Motion &amp; Orientation for this site. Brave: turn Shields off for this site. Android: allow Motion sensors in the site settings. Then reload.</small>';
  }, 1200);
};
setInterval(() => {
  if (!$('settings').classList.contains('on')) return;
  const ago = (t) => (t ? Math.round((performance.now() - t) / 100) / 10 + 's ago' : 'never');
  $('sensorLive').textContent = `motion events: ${sens.motion}${sens.motion ? ' ✓' : ' ✗'}\ntilt events: ${sens.orient}${sens.orient ? ' ✓' : ' (using motion instead)'}\ntilt now: ${orient.beta.toFixed(0)}° / ${orient.gamma.toFixed(0)}° · spin ${rotSpeed().toFixed(0)}°/s\npermission: ${sens.perm || 'not asked'}`;
}, 200);
