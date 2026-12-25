import * as THREE from 'three';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import { loadCharacter, SEAT } from './character.js';
import { RODS, REELS, BAITS, sellValue, newProfile } from './gear.js';
import { SCENES, sceneFish, foundCount, isOpen, unlockHint } from './scenes.js';
import { buildWorld, waveY, LAKE, DOCK_END } from './world.js';
import { FISH, RARITY, RARITY_COL, pickFish, rollSize, fishSprite, timeOfDay, available } from './fish.js';
import { Sound } from './sound.js';
import { Radio, STATIONS } from './radio.js';
import { host, makeCode, isLocal } from './net.js';

const $ = (id) => document.getElementById(id);
const QS = new URLSearchParams(location.search);

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, preserveDrawingBuffer: QS.has('test') });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
const effect = new OutlineEffect(renderer, { defaultThickness: 0.0035, defaultColor: [0.06, 0.04, 0.09], defaultAlpha: 1 });
const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#f0c89a', 30, 170);
const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 900);
const CAM_HOME = new THREE.Vector3(2.3, 3.5, 19.6), LOOK_HOME = new THREE.Vector3(-0.5, 0.4, 0);
camera.position.copy(CAM_HOME); camera.lookAt(LOOK_HOME);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

const hemi = new THREE.HemisphereLight('#bcd4ff', '#8a6a4a', 1.0); scene.add(hemi);
const sunL = new THREE.DirectionalLight('#ffd9a0', 1.3); scene.add(sunL); scene.add(sunL.target);
const W = buildWorld(scene);
const sound = new Sound();

// ---------- save ----------
let SAVE = { minutes: 17 * 60, day: 1, players: {}, ids: {} };
try { SAVE = { ...SAVE, ...JSON.parse(localStorage.getItem('cozyfish-save') || '{}') }; } catch (e) {}
if (QS.has('hour')) SAVE.minutes = +QS.get('hour') * 60;
const persist = () => { try { localStorage.setItem('cozyfish-save', JSON.stringify(SAVE)); } catch (e) {} };
setInterval(persist, 5000);

// ---------- time, season, weather ----------
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const realSeason = [3, 3, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3][new Date().getMonth()];
const seasonOf = (day) => SEASONS[(realSeason + Math.floor((day - 1) / 3)) % 4]; // a season lasts 3 in-game days
const GAME_MIN_PER_SEC = 2; // 24h = 12 real minutes
let weather = { kind: QS.get('weather') || 'clear', next: 200, upcoming: null };
const envMix = { wet: 0, rain: 0, snow: 0, fog: 0, cloud: 0, wind: 0.2, night: 0, dusk: 0, mist: 0 };
function pickWeather() {
  const winter = seasonOf(SAVE.day) === 'winter', r = Math.random();
  return r < 0.42 ? 'clear' : r < 0.67 ? 'cloudy' : r < 0.86 ? (winter ? 'snow' : 'rain') : 'fog';
}
function rollWeather() {
  weather.kind = weather.upcoming || pickWeather();
  weather.upcoming = pickWeather(); // known ahead, so Dock FM can forecast it
  weather.next = 120 + Math.random() * 240;
  toast(({ clear: '☀️ The sky clears', cloudy: '☁️ Clouds roll in', rain: '🌧️ It starts to rain', snow: '❄️ It starts to snow', fog: '🌫️ Fog settles on the water' })[weather.kind]);
}

const KEYS = [
  [0, '#0b1030', '#1d2550', '#8fa0d8', 0.35, 0.35],
  [4.5, '#151a42', '#3a3460', '#9aa0d0', 0.3, 0.35],
  [6, '#4a5a9a', '#f0a080', '#ffb38a', 0.7, 0.6],
  [7.5, '#6fa3d8', '#f3d2a8', '#ffe0b0', 1.1, 0.9],
  [12, '#5b9be0', '#c4e2f2', '#fff6e0', 1.4, 1.05],
  [16.5, '#6a9ad0', '#f6d6a0', '#ffd9a0', 1.25, 0.95],
  [18.6, '#5a5aa0', '#ff9a5a', '#ff9a50', 1.0, 0.8],
  [20, '#252a60', '#8a4a6a', '#c07a80', 0.4, 0.5],
  [21.5, '#0b1030', '#1d2550', '#8fa0d8', 0.35, 0.35],
  [24, '#0b1030', '#1d2550', '#8fa0d8', 0.35, 0.35],
];
const cA = new THREE.Color(), cB = new THREE.Color(), cTop = new THREE.Color(), cHor = new THREE.Color(), cSun = new THREE.Color();
function lerpKeys(h) {
  let i = 0; while (KEYS[i + 1][0] <= h) i++;
  const a = KEYS[i], b = KEYS[i + 1], u = (h - a[0]) / (b[0] - a[0]);
  cTop.set(a[1]).lerp(cB.set(b[1]), u); cHor.set(a[2]).lerp(cB.set(b[2]), u); cSun.set(a[3]).lerp(cB.set(b[3]), u);
  return { sunI: a[4] + (b[4] - a[4]) * u, hemiI: a[5] + (b[5] - a[5]) * u };
}
const grey = new THREE.Color('#8a90a0'), fogGrey = new THREE.Color('#b8bfc8'), skyTmp = new THREE.Color();
let skyTimer = 0;
function updateEnv(dt) {
  SAVE.minutes += dt * GAME_MIN_PER_SEC;
  if (SAVE.minutes >= 1440) { SAVE.minutes -= 1440; SAVE.day++; toast(`🌅 Day ${SAVE.day} · ${cap(seasonOf(SAVE.day))}`); }
  weather.next -= dt * GAME_MIN_PER_SEC; if (weather.next <= 0) rollWeather();
  const h = SAVE.minutes / 60;
  const k = weather.kind, ap = (cur, tgt, s = 0.25) => cur + (tgt - cur) * Math.min(1, dt * s);
  envMix.rain = ap(envMix.rain, k === 'rain' ? 1 : 0);
  envMix.snow = ap(envMix.snow, k === 'snow' ? 1 : 0);
  envMix.fog = ap(envMix.fog, k === 'fog' ? 1 : 0);
  envMix.cloud = ap(envMix.cloud, k === 'cloudy' ? 0.6 : k === 'rain' || k === 'snow' ? 0.85 : k === 'fog' ? 0.5 : 0);
  envMix.wet = Math.max(envMix.rain, envMix.snow);
  envMix.wind = 0.2 + envMix.rain * 0.8 + envMix.cloud * 0.3;
  envMix.night = h < 5 || h > 21 ? 1 : h < 6.5 ? 1 - (h - 5) / 1.5 : h > 19.8 ? (h - 19.8) / 1.2 : 0;
  envMix.dusk = Math.max(0, 1 - Math.abs(h - 18.8) / 1.5);
  const morning = Math.max(0, 1 - Math.abs(h - 6.5) / 2);
  envMix.mist = Math.min(1, 0.25 + morning * 0.8 + envMix.fog + envMix.night * 0.3);

  const L = lerpKeys(h);
  const gloom = envMix.cloud;
  cTop.lerp(grey, gloom * 0.7); cHor.lerp(fogGrey, gloom * 0.6 + envMix.fog * 0.4);
  if (envMix.night > 0.5) { cTop.lerp(new THREE.Color('#0b1030'), 0); }
  skyTimer -= dt; if (skyTimer <= 0) { W.setSky(cTop, cHor); skyTimer = 0.25; }
  scene.fog.color.copy(cHor);
  W.water.material.color.set('#ffffff').lerp(cHor, 0.35).multiplyScalar(0.55 + L.hemiI * 0.45);
  scene.fog.near = 30 - envMix.fog * 26 - envMix.wet * 12;
  scene.fog.far = 170 - envMix.fog * 125 - envMix.wet * 70;
  if (W.scene === 'marsh') { scene.fog.color.lerp(marshFog, 0.45); scene.fog.near = Math.max(3, scene.fog.near - 14); scene.fog.far *= 0.5; }
  sunL.color.copy(cSun); sunL.intensity = L.sunI * (1 - gloom * 0.55);
  hemi.intensity = L.hemiI * (1 - gloom * 0.15) + 0.15;
  hemi.color.copy(skyTmp.copy(cTop).lerp(new THREE.Color('#ffffff'), 0.5));
  // sun & moon path
  const ang = ((h - 6) / 12) * Math.PI;
  const sx = Math.cos(ang) * -300, sy = Math.sin(ang) * 220, sz = -200;
  W.sun.position.set(sx, sy, sz); W.moon.position.set(-sx * 0.8, -sy, sz);
  W.sun.material.opacity = Math.max(0, Math.min(1, sy / 40)) * (1 - gloom);
  W.moon.material.opacity = Math.max(0, Math.min(1, -sy / 40)) * (1 - gloom);
  const lightSrc = sy > -10 ? W.sun.position : W.moon.position;
  sunL.position.copy(lightSrc).normalize().multiplyScalar(60); sunL.target.position.set(0, 0, 0);
  W.stars.material.opacity = envMix.night * (1 - gloom);
  // HUD clock
  const hh = Math.floor(h), mm = Math.floor((SAVE.minutes % 60) / 10) * 10;
  const icon = { clear: envMix.night > 0.5 ? '🌙' : '☀️', cloudy: '☁️', rain: '🌧️', snow: '❄️', fog: '🌫️' }[k];
  $('clock').innerHTML = `${icon} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}<small>Day ${SAVE.day} · ${cap(seasonOf(SAVE.day))} · ${cap(k)}</small><span class="coins">🪙 ${P().coins}${P().creel.length ? `<em>🪣 ${P().creel.length} fish · 🪙${P().creel.reduce((a, c) => a + c.v, 0)} to sell</em>` : ''}</span>`;
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const marshFog = new THREE.Color('#8a9a7a');
function fishCtx(spot, bubbles, luck, rare = 1) { return { tod: timeOfDay(SAVE.minutes / 60), weather: weather.kind, season: seasonOf(SAVE.day), spot, bubbles, luck, rare, scene: W.scene }; }

// ---------- players: each name has its own coins, gear, creel and fish book ----------
const player = { name: 'Guest' };
function P() {
  const n = player.name;
  if (!SAVE.players[n]) {
    SAVE.players[n] = newProfile(n);
    if (SAVE.book && Object.keys(SAVE.book).length) { SAVE.players[n].book = SAVE.book; SAVE.players[n].total = SAVE.total || 0; delete SAVE.book; delete SAVE.total; } // older save
  }
  const p = SAVE.players[n];
  if (!SAVE.ids[n]) SAVE.ids[n] = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join('') + Date.now().toString(36);
  return p;
}
const gear = () => { const p = P(); return { rod: RODS.find((r) => r.id === p.rod) || RODS[0], reel: REELS.find((r) => r.id === p.reel) || REELS[0], bait: BAITS.find((b) => b.id === p.baitSel) || BAITS[0] }; };
function coinPop(v) { const el = $('coinPop'); el.textContent = `+🪙 ${v}`; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
function sendProfile() { sendP({ type: 'profile', p: P() }); persist(); }

// ---------- character ----------
let char = null;
loadCharacter(scene).then((c) => (char = c)).catch((e) => console.warn('character failed to load', e));

// ---------- rod, line, bobber, aim marker ----------
const ROD_L = 2.5;
const rod = new THREE.Group();
{
  const blank = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, ROD_L, 5), new THREE.MeshLambertMaterial({ color: '#3a2a20' }));
  blank.position.y = ROD_L / 2; rod.add(blank);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.4, 6), new THREE.MeshLambertMaterial({ color: '#c49a6a' }));
  grip.position.y = 0.2; rod.add(grip);
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 8), new THREE.MeshLambertMaterial({ color: '#9aa4b0' }));
  reel.rotation.z = Math.PI / 2; reel.position.set(0.06, 0.36, 0); rod.add(reel); rod.userData.reel = reel;
  rod.rotation.order = 'YXZ';
  scene.add(rod);
}
const lineGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 24 }, () => new THREE.Vector3()));
const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: '#f4f0e8', transparent: true, opacity: 0.75 }));
line.material.userData.outlineParameters = { visible: false }; line.frustumCulled = false; scene.add(line);
const bobber = new THREE.Group();
{
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#e8423a', flatShading: true }));
  const bot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#f6f2ea', flatShading: true }));
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 4), new THREE.MeshLambertMaterial({ color: '#e8423a' })); stick.position.y = 0.18;
  bobber.add(top, bot, stick); bobber.visible = false; scene.add(bobber);
}
// where the cast will land: a ring on the water plus a dotted arc
const marker = new THREE.Group();
{
  const ringM = new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.9, depthWrite: false });
  ringM.userData.outlineParameters = { visible: false };
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 24).rotateX(-Math.PI / 2), ringM);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.15, 10).rotateX(-Math.PI / 2), ringM);
  marker.add(ring, dot); marker.visible = false; scene.add(marker);
  marker.userData.ring = ring;
}
const arcDots = [];
{
  const m = new THREE.MeshBasicMaterial({ color: '#fff6d0', transparent: true, opacity: 0.75, depthWrite: false }); m.userData.outlineParameters = { visible: false };
  for (let i = 0; i < 18; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.06, 5, 3), m); d.visible = false; scene.add(d); arcDots.push(d); }
}
const tipPos = new THREE.Vector3();
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- fishing state ----------
const DIFF = { easy: { window: 1.6, zone: 0.34, prog: 1.3, tens: 0.7 }, normal: { window: 1.1, zone: 0.27, prog: 1.0, tens: 1.0 }, hard: { window: 0.75, zone: 0.21, prog: 0.85, tens: 1.3 } };
const G = {
  phase: 'ready', t: 0, rodPitch: 0.75, rodYaw: 0, aimD: 0.45, aimS: 0,
  bob: V3(), from: V3(), to: V3(), flyT: 0, flyDur: 1, power: 0.5,
  biteAt: 0, nibbles: [], spot: 'mid', bubbles: false, luck: 0, dip: 0, rare: 1,
  mini: null, difficulty: 'normal', zoneMode: 'tilt', share: true, input: { tilt: 0, crank: 0, hold: false, t: 0 },
};
let controller = null;
const sendP = (m) => controller && controller.send(m);
function setPhase(p, extra = {}) { G.phase = p; G.t = 0; sendP({ type: 'state', phase: p, ...extra }); updateHint(); }

function updateHint() {
  const hasPhone = !!controller;
  const H = {
    ready: hasPhone ? ['Hold the pad to aim', 'Tilt or slide your thumb to aim · flick your wrist to cast'] : ['Hold Space to aim', '←→ to aim sideways · let go to cast · or scan the code to use your phone'],
    grip: hasPhone ? ['Aim at a spot', 'flick your wrist (or let go) to cast'] : ['Let go to cast', '←→ to aim sideways'],
    flying: ['', ''], waiting: ['Waiting for a bite…', controller ? 'Wait for the bite, then flick your wrist up' : 'Press Space when it bites'],
    bite: ['BITE! Wrist up!', controller ? 'Flick the rod tip up' : 'Press Space'], reel: [hasPhone ? 'Keep the fish in the green zone' : 'Hold Space to lift the zone', hasPhone ? (G.zoneMode === 'tilt' ? 'Tilt to move it · circle the phone to reel' : 'Hold the pad to lift it · circle to reel') : ''],
    caught: ['', ''], lost: ['', ''], scared: ['The fish swam off', 'Wait for the bite before flicking'],
  }[G.phase] || ['', ''];
  if (G.phase === 'lost') { H[0] = G.lostMsg || 'It got away'; H[1] = hasPhone ? 'Tap the pad to cast again' : 'Press Space to cast again'; }
  $('hint').style.display = H[0] ? 'block' : 'none';
  $('hint').innerHTML = H[0] + (H[1] ? `<small>${H[1]}</small>` : '');
}

function rodTip() { rod.updateMatrixWorld(true); return rod.localToWorld(tipPos.set(0, ROD_L, 0)); }

// aim (d: 0 near .. 1 far, s: -1 left .. 1 right) -> point on the water
function aimPoint(d, s) {
  const dist = 4 + d * 26, ang = THREE.MathUtils.degToRad(s * 40);
  const to = DOCK_END.clone().add(V3(Math.sin(ang) * dist, 0, -Math.cos(ang) * dist)); to.y = 0;
  const dx = to.x - LAKE.cx, dz = to.z - LAKE.cz, r = Math.hypot(dx, dz);
  if (r > LAKE.r - 1.5) { to.x = LAKE.cx + (dx / r) * (LAKE.r - 1.5); to.z = LAKE.cz + (dz / r) * (LAKE.r - 1.5); }
  return to;
}
function doCast(d, s, q) {
  if (G.phase !== 'ready' && G.phase !== 'grip') return;
  G.aimD = d = Math.max(0, Math.min(1, d)); G.aimS = s = Math.max(-1, Math.min(1, s));
  G.luck = q;
  // bait: one per cast
  const p = P(); let bait = gear().bait;
  if (bait.pack) {
    if ((p.bait[bait.id] || 0) > 0) p.bait[bait.id]--;
    if (!p.bait[bait.id]) { p.baitSel = 'worm'; toast(`🪱 Out of ${bait.name}. Back to worms.`); }
    sendProfile();
  }
  G.rare = bait.rare; G.waitMul = bait.wait;
  const to = aimPoint(d, s);
  const scatter = (1 - q) * 0.7; // a sloppy cast drifts a little, never far
  to.x += (Math.random() - 0.5) * scatter * 2; to.z += (Math.random() - 0.5) * scatter * 2;
  G.to.copy(to); G.from.copy(rodTip());
  G.power = d; G.flyDur = 0.55 + d * 0.8; G.flyT = 0;
  bobber.visible = true; marker.visible = false; arcDots.forEach((a) => (a.visible = false));
  setPhase('flying');
  sound.whoosh(0.5 + d);
}
function landed() {
  const d = G.to.distanceTo(V3(DOCK_END.x, 0, DOCK_END.z));
  const fromCenter = Math.hypot(G.to.x - LAKE.cx, G.to.z - LAKE.cz);
  G.spot = d < 11 || fromCenter > LAKE.r - 6 ? 'shore' : d > 19 ? 'deep' : 'mid';
  const bs = W.bubbleSpot;
  G.bubbles = !!bs && Math.hypot(G.to.x - bs.x, G.to.z - bs.z) < 3.2;
  W.splash(G.to.x, G.to.z, 12, 0.6 + G.power * 0.5); sound.splash(0.5 + G.power * 0.5);
  let wait = QS.has('fastbite') ? 1.5 : (G.bubbles ? 2 + Math.random() * 3 : 3 + Math.random() * 8) * (G.waitMul || 1);
  G.biteAt = wait;
  G.nibbles = []; const n = Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) G.nibbles.push(Math.random() * (wait - 0.6));
  G.nibbles.sort((a, b) => a - b);
  setPhase('waiting', { text: G.bubbles ? 'Bubbles! Something big is down there.' : '' });
  if (G.bubbles) toast('✨ You cast into the bubbles!');
}
// every fish shows as the same dark shape while you reel: you never know if it's a koi or a boot
const MYSTERY = (() => { const c = fishSprite({ shape: 'long', col: ['#203040', '#2a3a4c', '#16222e', '#203040'] }); return c; })();
function hook() {
  if (G.phase === 'waiting') { W.splash(G.bob.x, G.bob.z, 8, 0.5); sound.plop(); bobber.visible = false; setPhase('scared'); return; }
  if (G.phase !== 'bite') return;
  const f = (window.__forceFish && FISH.find((x) => x.id === window.__forceFish)) || pickFish(fishCtx(G.spot, G.bubbles, G.luck, G.rare));
  const size = rollSize(f);
  const D = DIFF[G.difficulty], g = gear();
  // junk fights like a modest fish so it doesn't give itself away
  const diff = f.r === 0 ? 0.18 + Math.random() * 0.2 : f.diff;
  const beh = f.r === 0 ? ['calm', 'sinker', 'mixed'][Math.floor(Math.random() * 3)] : f.beh;
  const zone = Math.max(0.14, D.zone * (1 + g.rod.zone) - diff * 0.07);
  G.mini = { f, size, diff, beh, fish: 0.3, fishV: 0, target: 0.3, zoneC: 0.25, zoneV: 0, zone, prog: 0.3, tension: 0, nextMove: 0, burst: 0, tickT: 0 };
  const ic = $('fishIcon').getContext('2d'); ic.clearRect(0, 0, 32, 16); ic.drawImage(MYSTERY, 0, 0);
  W.splash(G.bob.x, G.bob.z, 16, 0.9); sound.splash(0.8);
  $('mini').style.display = 'flex';
  setPhase('reel');
}
function endMini(won) {
  $('mini').style.display = 'none';
  const m = G.mini; G.mini = null;
  bobber.visible = false;
  if (won) {
    const p = P();
    const e = p.book[m.f.id] || { n: 0, best: 0 };
    const isNew = e.n === 0, record = !isNew && m.size > e.best;
    e.n++; e.best = Math.max(e.best, m.size); p.book[m.f.id] = e; p.total++;
    const value = sellValue(m.f, m.size);
    p.creel.push({ id: m.f.id, size: m.size, v: value });
    p.recent = [{ fish: m.f.id, size: m.size, t: Date.now() }, ...(p.recent || [])].slice(0, 15);
    showCard(m.f, m.size, isNew, record, value);
    W.splash(DOCK_END.x, DOCK_END.z - 1.5, 10, 0.6);
    sound.jingle(m.f.r >= 3);
    G.phase = 'caught'; G.t = 0; updateHint();
    sendP({ type: 'caught', id: m.f.id, size: m.size, isNew, record, value });
    checkDiscoveries(p);
    sendProfile(); clubPush();
  } else {
    sound.snap();
    G.lostMsg = m.tension >= 1 ? 'Snap! The line broke' : 'It got away…';
    setPhase('lost', { text: G.lostMsg, sub: m.tension >= 1 ? 'Ease off the crank when the fish leaves the zone' : 'Keep the fish inside the green zone' });
  }
}
function again() {
  $('card').classList.remove('on'); bobber.visible = false; G.mini = null; $('mini').style.display = 'none';
  setPhase('ready');
}

function updateMini(dt) {
  const m = G.mini, D = DIFF[G.difficulty], g = gear();
  const inp = G.input, kbd = !controller;
  m.nextMove -= dt;
  const agil = 0.3 + m.diff * 1.4;
  if (m.nextMove <= 0) {
    const b = m.beh === 'mixed' ? ['calm', 'dart', 'sinker', 'floater'][Math.floor(Math.random() * 4)] : m.beh;
    let tgt = Math.random();
    if (b === 'sinker') tgt = Math.random() * 0.45;
    if (b === 'floater') tgt = 0.55 + Math.random() * 0.45;
    if (b === 'dart' && Math.random() < 0.5) m.burst = 0.5;
    m.target = tgt;
    m.nextMove = (b === 'calm' ? 1.4 : 0.6) + Math.random() * (1.6 - m.diff);
  }
  const spd = (m.burst > 0 ? 2.8 : 1) * agil;
  m.burst -= dt;
  m.fishV += ((m.target - m.fish) * 6 * spd - m.fishV * 3.5) * dt;
  m.fish = Math.max(0.03, Math.min(0.97, m.fish + m.fishV * dt));
  const half = m.zone / 2;
  if (kbd || G.zoneMode === 'hold') {
    m.zoneV += (inp.hold ? 2.6 : -2.2) * dt; m.zoneV *= Math.pow(0.25, dt);
    m.zoneC += m.zoneV * dt;
    if (m.zoneC < half) { m.zoneC = half; m.zoneV = Math.max(0, m.zoneV) * -0.3; }
    if (m.zoneC > 1 - half) { m.zoneC = 1 - half; m.zoneV = Math.min(0, m.zoneV); }
  } else {
    const tgt = half + (inp.tilt * 0.5 + 0.5) * (1 - 2 * half);
    m.zoneC += (tgt - m.zoneC) * Math.min(1, dt * 9);
  }
  const inZone = Math.abs(m.fish - m.zoneC) < half;
  const stale = performance.now() - inp.t > 400;
  const crank = kbd ? 1.1 : stale ? 0 : inp.crank;
  const cf = Math.min(1.3, crank / 1.4);
  if (inZone) m.prog += (0.07 + 0.2 * cf) * D.prog * (1 + g.reel.speed) * (1 - m.diff * 0.35) * dt;
  else m.prog -= (0.1 + m.diff * 0.06) * dt;
  let dT = -0.4;
  if (!inZone && crank > 0.25) dT = 0.65 * cf * (0.6 + m.diff);
  else if (inZone && m.burst > 0 && crank > 0.25) dT = 0.35 * m.diff;
  m.tension = Math.max(0, Math.min(1, m.tension + dT * D.tens * (dT > 0 ? 1 - g.rod.tens : 1) * dt));
  m.tickT += crank * dt * 6; if (m.tickT > 1) { m.tickT = 0; sound.tick(); }
  rod.userData.reel.rotation.x += crank * dt * 12;
  $('zone').style.height = (m.zone * 100) + '%';
  $('zone').style.bottom = ((m.zoneC - half) * 100) + '%';
  $('zone').classList.toggle('out', !inZone);
  $('fishIcon').style.top = ((1 - m.fish) * 100) + '%';
  $('fishIcon').style.transform = `translate(-50%,-50%) rotate(${Math.sin(G.t * 12) * (m.burst > 0 ? 18 : 6)}deg)`;
  $('progBar').firstChild.style.height = (Math.max(0, m.prog) * 100) + '%';
  $('tensBar').firstChild.style.height = (m.tension * 100) + '%';
  m.sendT = (m.sendT || 0) - dt; if (m.sendT <= 0) { m.sendT = 0.1; sendP({ type: 'tension', t: m.tension, p: Math.max(0, m.prog) }); }
  const home = V3(DOCK_END.x + 0.3, 0, DOCK_END.z - 1.5);
  G.bob.lerpVectors(G.to, home, Math.max(0, Math.min(1, m.prog)) * 0.85);
  G.bob.x += Math.sin(G.t * (3 + m.diff * 6)) * 0.25 * (m.fish - 0.5);
  if (Math.random() < dt * 4) W.ripple(G.bob.x, G.bob.z, 0.5, 0.8);
  if (m.burst > 0 && Math.random() < dt * 10) W.splash(G.bob.x, G.bob.z, 3, 0.4);
  if (m.prog >= 1) endMini(true);
  else if (m.prog <= 0 || m.tension >= 1) endMini(false);
}

// ---------- per frame ----------
let bubbleTimer = 40 + Math.random() * 60, kbAim = null;
function updateFishing(dt, t) {
  G.t += dt;
  // keyboard aiming: distance slowly ping-pongs while Space is held
  if (G.phase === 'grip' && kbAim != null) { kbAim += dt; G.aimD = 1 - Math.abs(((kbAim / 2.2) % 2) - 1); }
  // rod pose: lift = how far the rod is raised back over the shoulder
  let pitch = 0.75, yaw = G.aimS * 0.5, lift = 0;
  if (G.phase === 'grip') { pitch = 1.65; lift = 1; }
  else if (G.phase === 'flying') { const u = Math.min(1, G.t / 0.2); pitch = 1.65 - u * 1.45 + Math.max(0, G.t - 0.2) * 0.5; lift = 1 - u; pitch = Math.min(pitch, 1.65); }
  else if (G.phase === 'waiting') pitch = 0.5;
  else if (G.phase === 'bite') pitch = 0.42 + Math.sin(G.t * 26) * 0.05;
  else if (G.phase === 'reel') { pitch = 0.85 + Math.sin(t * 20) * 0.03 * (G.mini ? G.mini.tension * 2 + 0.3 : 0); yaw += G.mini ? (G.mini.fish - 0.5) * 0.25 : 0; }
  else if (G.phase === 'ready' || G.phase === 'caught' || G.phase === 'lost' || G.phase === 'scared') { pitch = 0.95; yaw = 0; }
  if (G.phase === 'flying' || G.phase === 'waiting' || G.phase === 'bite' || G.phase === 'reel') yaw = Math.atan2(G.to.x - SEAT.x, -(G.to.z - SEAT.z)) * 0.8;
  G.rodPitch = THREE.MathUtils.lerp(G.rodPitch, pitch, Math.min(1, dt * (G.phase === 'flying' ? 30 : 6)));
  G.rodYaw = THREE.MathUtils.lerp(G.rodYaw, yaw, Math.min(1, dt * 5));
  G.lift = THREE.MathUtils.lerp(G.lift || 0, lift, Math.min(1, dt * (G.phase === 'flying' ? 25 : 6)));
  const base = SEAT.clone().add(V3(0.08, 0.16 + G.lift * 0.4, -0.24 + G.lift * 0.1));
  rod.rotation.set(-(Math.PI / 2 - G.rodPitch), -G.rodYaw, 0);
  rod.updateMatrixWorld(true);
  const dir = V3(0, 1, 0).applyQuaternion(rod.quaternion);
  rod.position.copy(base).addScaledVector(dir, -0.08);
  rod.updateMatrixWorld(true);
  if (char) {
    const right = rod.position.clone().addScaledVector(dir, 0.12);
    let left = rod.position.clone().addScaledVector(dir, 0.33);
    if (G.phase === 'reel') { // right hand turns the reel crank
      const ph = (rod.userData.reel.rotation.x) % (Math.PI * 2);
      const side = V3(1, 0, 0).applyQuaternion(rod.quaternion), up = V3(0, 0, 1).applyQuaternion(rod.quaternion);
      right.copy(rod.position).addScaledVector(dir, 0.28).addScaledVector(side, 0.1).addScaledVector(up, Math.sin(ph) * 0.06).addScaledVector(dir, Math.cos(ph) * 0.06);
      left = rod.position.clone().addScaledVector(dir, 0.42);
    }
    const lookAt = bobber.visible ? bobber.position : G.phase === 'grip' ? marker.position : V3(0, 0, 0);
    char.update({ t, rightHand: right, leftHand: left, rodDir: dir, look: lookAt, lean: G.phase === 'reel' ? -0.12 : G.phase === 'bite' ? 0.08 : 0, kick: G.phase === 'reel' || G.phase === 'bite' ? 0.2 : 1 });
  }
  // aim marker + arc preview
  if (G.phase === 'grip') {
    const p = aimPoint(G.aimD, G.aimS);
    marker.visible = true; marker.position.set(p.x, waveY(p.x, p.z, t) + 0.05, p.z);
    marker.userData.ring.scale.setScalar(1 + Math.sin(t * 6) * 0.12);
    const tip = rodTip();
    arcDots.forEach((a, i) => { const u = (i + 1) / (arcDots.length + 1); a.visible = true; a.position.lerpVectors(tip, marker.position, u); a.position.y += Math.sin(u * Math.PI) * (2 + G.aimD * 5) - u * 0; });
    const bs = W.bubbleSpot; marker.userData.ring.material.color.set(bs && Math.hypot(p.x - bs.x, p.z - bs.z) < 3.2 ? '#9affc0' : '#ffe27a');
  } else if (marker.visible) { marker.visible = false; arcDots.forEach((a) => (a.visible = false)); }

  if (G.phase === 'flying') {
    G.flyT += dt; const u = Math.min(1, G.flyT / G.flyDur);
    G.bob.lerpVectors(G.from, G.to, u); G.bob.y = THREE.MathUtils.lerp(G.from.y, 0, u) + Math.sin(u * Math.PI) * (2 + G.power * 5);
    if (u >= 1) landed();
  } else if (G.phase === 'waiting') {
    if (W.scene === 'river' && G.t < 6) G.to.x += dt * 0.35; // the current carries the bobber downstream
    G.bob.copy(G.to);
    for (let i = 0; i < G.nibbles.length; i++) if (G.nibbles[i] > 0 && G.t >= G.nibbles[i]) { G.dip = 0.08; W.ripple(G.bob.x, G.bob.z, 0.4, 0.8); sendP({ type: 'nibble' }); sound.plop(); G.nibbles[i] = -1; }
    if (G.t >= G.biteAt) { radio.setDuck(true, 0.3); setTimeout(() => radio.setDuck(false), 2500); G.phase = 'bite'; G.t = 0; G.dip = 0.35; W.splash(G.bob.x, G.bob.z, 10, 0.6); sound.plop(); sendP({ type: 'bite' }); updateHint(); }
  } else if (G.phase === 'bite') {
    G.bob.copy(G.to); G.dip = 0.3 + Math.sin(G.t * 30) * 0.06;
    if (Math.random() < dt * 8) W.ripple(G.bob.x, G.bob.z, 0.5, 0.6);
    if (G.t > DIFF[G.difficulty].window + gear().rod.window) { G.lostMsg = 'Too slow! It got away'; bobber.visible = false; sound.sad(); setPhase('lost', { text: G.lostMsg, sub: 'Flick your wrist up as soon as it bites' }); }
  } else if (G.phase === 'reel' && G.mini) updateMini(dt);
  G.dip = Math.max(0, G.dip - dt * (G.phase === 'bite' ? 0 : 0.5));
  if (bobber.visible) {
    bobber.position.set(G.bob.x, G.phase === 'flying' ? G.bob.y : waveY(G.bob.x, G.bob.z, t) + 0.02 - G.dip, G.bob.z);
    bobber.rotation.z = Math.sin(t * 2) * 0.1;
  }
  // line
  const tip = rodTip(), pos = lineGeo.attributes.position;
  const end = bobber.visible ? bobber.position : tip.clone().add(V3(0, -0.6, 0));
  const tight = G.phase === 'reel' ? 0.1 : G.phase === 'flying' ? 0.05 : 1;
  for (let i = 0; i < pos.count; i++) {
    const u = i / (pos.count - 1);
    const x = THREE.MathUtils.lerp(tip.x, end.x, u), z = THREE.MathUtils.lerp(tip.z, end.z, u);
    let y = THREE.MathUtils.lerp(tip.y, end.y, u) - Math.sin(u * Math.PI) * tip.distanceTo(end) * 0.12 * tight;
    if (bobber.visible && G.phase !== 'flying') y = Math.max(y, waveY(x, z, t) + 0.01);
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  // bubble spots: always within casting range
  bubbleTimer -= dt;
  if (!W.bubbleSpot && bubbleTimer <= 0) {
    const p = aimPoint(0.1 + Math.random() * 0.85, Math.random() * 1.6 - 0.8);
    W.bubbleSpot = { x: p.x, z: p.z, until: 55 };
    toast('🫧 Bubbles are rising somewhere on the lake…');
  }
  if (W.bubbleSpot) { W.bubbleSpot.until -= dt; if (W.bubbleSpot.until <= 0) { W.bubbleSpot = null; bubbleTimer = 60 + Math.random() * 80; } }
  // camera
  const look = LOOK_HOME.clone(), cpos = CAM_HOME.clone();
  if (G.phase === 'reel' || G.phase === 'bite' || G.phase === 'waiting') { look.lerp(G.bob, 0.35); cpos.lerp(V3(G.bob.x * 0.15 + 2, 3.1, 18.4), 0.4); }
  if (G.phase === 'grip') look.lerp(marker.position, 0.3);
  cpos.x += Math.sin(t * 0.13) * 0.25; cpos.y += Math.sin(t * 0.21) * 0.08;
  camera.position.lerp(cpos, Math.min(1, dt * 1.5));
  camLook.lerp(look, Math.min(1, dt * 1.5));
  camera.lookAt(camLook);
  if (window.__forceCam) { camera.position.set(...window.__forceCam.cam); camera.lookAt(...window.__forceCam.look); }
  if (QS.get('cam') === 'side') { camera.position.set(2.6, 1.7, 12.6); camera.lookAt(SEAT.x, SEAT.y - 0.1, SEAT.z - 0.3); }
  if (QS.get('cam') === 'front') { camera.position.set(0.6, 1.5, 11.6); camera.lookAt(SEAT.x, SEAT.y + 0.1, SEAT.z); }
}
const camLook = LOOK_HOME.clone();

// ---------- places ----------
function applyScene() {
  const p = P();
  const s = SCENES.find((x) => x.id === p.scene && x.built) || SCENES[0];
  p.scene = s.id; W.setScene(s.id); envMix.scene = s.id;
  W.bubbleSpot = null;
}
function travel(id) {
  const s = SCENES.find((x) => x.id === id), p = P();
  if (!s || !s.built || !isOpen(s, p.book) || W.scene === id) return;
  if (!['ready', 'caught', 'lost', 'scared'].includes(G.phase)) { toast('Finish this catch first'); return; }
  const f = $('fade'); f.classList.add('on');
  setTimeout(() => {
    p.scene = id; applyScene(); again(); sendProfile();
    f.classList.remove('on');
    toast(`${s.icon} Welcome to ${s.name}`);
  }, 700);
}
function checkDiscoveries(p) {
  p.discovered = p.discovered || [];
  for (const s of SCENES) {
    if (s.id === 'lake' || s.id === 'beach' || p.discovered.includes(s.id) || !isOpen(s, p.book)) continue;
    p.discovered.push(s.id);
    const el = $('discover');
    el.innerHTML = `<small>A new place has been discovered</small>${s.icon} ${s.name}<small>${s.built ? 'Travel there from 🗺️ Places on your phone' : 'Coming in a future update!'}</small>`;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    sound.jingle(true);
    break;
  }
}

// ---------- catch card + book ----------
function showCard(f, size, isNew, record, value) {
  const g = $('cardCan').getContext('2d'); g.clearRect(0, 0, 32, 16); g.drawImage(fishSprite(f), 0, 0);
  $('cardNew').textContent = isNew ? '✨ NEW! ✨' : record ? '🏆 New record!' : '';
  $('cardName').textContent = f.name; $('cardName').style.color = RARITY_COL[f.r];
  $('cardInfo').textContent = `${'★'.repeat(f.r)}${'☆'.repeat(4 - f.r)}  ${RARITY[f.r]} · ${size} cm · 🪙 ${value}`;
  $('cardDesc').textContent = f.desc;
  $('cardCreel').textContent = controller ? '🪣 Added to your creel. Sell it on your phone for coins.' : '🪣 Added to your creel. Press S to sell for coins.';
  $('card').classList.remove('on'); void $('card').offsetWidth; $('card').classList.add('on');
}
function renderBook() {
  const p = P();
  $('bookTitle').textContent = `📖 ${p.name}'s Fish Book`;
  $('bookSub').textContent = `${foundCount(p.book)} / ${FISH.length} found · ${p.total} catches · Now: ${cap(timeOfDay(SAVE.minutes / 60))}, ${cap(weather.kind)}, ${cap(seasonOf(SAVE.day))}`;
  const ctx = fishCtx('any', false, 0);
  const grid = $('grid'); grid.innerHTML = '';
  const order = [...SCENES].sort((a, b) => (a.id === W.scene ? -1 : b.id === W.scene ? 1 : 0)); // current place first
  for (const s of order) {
    if (!s.built) continue;
    const list = sceneFish(s.id), got = list.filter((f) => p.book[f.id]).length;
    grid.insertAdjacentHTML('beforeend', `<h3 class="bookScene">${s.icon} ${s.name} <span>${got} / ${list.length}${s.id === W.scene ? ' · you are here' : ''}</span></h3>`);
    for (const f of list) {
      const e = p.book[f.id];
      const d = document.createElement('div'); d.className = 'entry' + (e ? '' : ' unk');
      const c = fishSprite(f); c.style.width = '128px'; c.style.height = '64px'; d.appendChild(c);
      const where = { shore: 'Near shore', deep: 'Deep water', any: 'Anywhere', bubbles: 'Bubble spots' }[f.where];
      const hint = `${where} · ${f.t.length === 4 ? 'any time' : f.t.join('/')}${f.w.length < 4 ? ' · ' + f.w.join('/') : ''}${f.s.length < 4 ? ' · ' + f.s.join('/') : ''}`;
      const now = available(f, ctx) ? ' · <span style="color:#7fd49a">biting now</span>' : '';
      d.insertAdjacentHTML('beforeend', `<b style="color:${e ? RARITY_COL[f.r] : '#bbb'}">${e ? f.name : '???'}</b><span>${e ? `×${e.n} · best ${e.best} cm · 🪙${sellValue(f, e.best)}` : RARITY[f.r]}</span><br><span>${hint}${now}</span>`);
      grid.appendChild(d);
    }
  }
  for (const s of SCENES) if (!s.built) {
    const open = isOpen(s, p.book);
    grid.insertAdjacentHTML('beforeend', `<h3 class="bookScene locked">${open ? s.icon + ' ' + s.name : '🔒 ???'} <span>${open ? 'discovered · coming in a future update' : unlockHint(s, p.book)}</span></h3>`);
  }
}
function panel(id) { // book / club: only one open at a time
  const el = $(id), on = !el.classList.contains('on');
  ['book', 'club'].forEach((x) => $(x).classList.remove('on'));
  if (on) { if (id === 'book') renderBook(); else { renderClub(); clubPull(); } el.classList.add('on'); el.scrollTop = 0; }
  scrollV = 0;
  document.body.classList.toggle('panel-open', on);
  sendP({ type: 'panel', open: on ? id : null }); // the phone's pad becomes a scroll pad
}
// scrolling the open panel from the phone, with a little momentum after a flick
let scrollV = 0;
function openPanel() { return ['book', 'club'].map($).find((el) => el.classList.contains('on')); }
function panelScroll(dy, fling) {
  const el = openPanel(); if (!el) return;
  const k = el.clientHeight / 420; // one phone-pad swipe moves about a screenful
  if (fling != null) scrollV = fling * k; else { el.scrollTop += dy * k; scrollV = 0; }
}
function panelMomentum(dt) {
  if (!scrollV) return;
  const el = openPanel(); if (!el) { scrollV = 0; return; }
  el.scrollTop += scrollV * dt; scrollV *= Math.pow(0.04, dt);
  if (Math.abs(scrollV) < 20) scrollV = 0;
}
let toastT = 0;
function toast(msg) { $('toast').textContent = msg; $('toast').style.display = 'block'; toastT = 3.5; }

// ---------- Pond Club (online friends feed; optional) ----------
const CLUB = { online: null, players: [], seen: new Set(), first: true };
async function clubPush() {
  const p = P();
  if (!G.share && !CLUB.unshare) return;
  const best = {}; for (const [k, v] of Object.entries(p.book)) best[k] = v.best;
  const body = { id: SAVE.ids[p.name], name: p.name, share: G.share, found: Object.keys(p.book).length, total: p.total, coins: p.coins, rod: p.rod, best, recent: p.recent || [] };
  try { const r = await fetch('/api/club', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); CLUB.online = r.ok; CLUB.unshare = false; } catch (e) { CLUB.online = false; }
}
async function clubPull() {
  try {
    const r = await fetch('/api/club', { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json(); CLUB.online = true; CLUB.players = j.players || [];
    // toast friends' rare catches we haven't seen yet
    const mine = new Set(Object.values(SAVE.ids));
    for (const pl of CLUB.players) for (const c of pl.recent || []) {
      const key = pl.id + c.t;
      if (CLUB.seen.has(key)) continue; CLUB.seen.add(key);
      const f = FISH.find((x) => x.id === c.fish);
      if (!CLUB.first && f && f.r >= 3 && !mine.has(pl.id)) toast(`🎉 ${pl.name} caught a ${f.name} (${c.size} cm)!`);
    }
    CLUB.first = false;
  } catch (e) { CLUB.online = false; }
  if ($('club').classList.contains('on')) renderClub();
}
function ago(t) { const s = (Date.now() - t) / 1000; return s < 90 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' d ago'; }
function renderClub() {
  const el = $('clubBody');
  if (CLUB.online === false) { el.innerHTML = `<p style="color:var(--dim)">The friends feed is offline here. It works on the Netlify version of the game. Playing solo works the same either way.</p>`; return; }
  if (CLUB.online === null) { el.innerHTML = '<p style="color:var(--dim)">Loading…</p>'; return; }
  const feed = [];
  for (const pl of CLUB.players) for (const c of pl.recent || []) feed.push({ ...c, name: pl.name });
  feed.sort((a, b) => b.t - a.t);
  const records = {};
  for (const pl of CLUB.players) for (const [k, v] of Object.entries(pl.best || {})) if (!records[k] || v > records[k].size) records[k] = { size: v, name: pl.name };
  const fname = (id) => (FISH.find((f) => f.id === id) || { name: id }).name, fcol = (id) => RARITY_COL[(FISH.find((f) => f.id === id) || { r: 1 }).r];
  el.innerHTML = `
    <div class="cols">
      <div><h3>Recent catches</h3>${feed.slice(0, 18).map((c) => `<div class="feed"><b>${esc(c.name)}</b> caught <span style="color:${fcol(c.fish)}">${fname(c.fish)}</span> · ${c.size} cm <small>${ago(c.t)}</small></div>`).join('') || '<p>No catches yet.</p>'}</div>
      <div><h3>Anglers</h3>${CLUB.players.map((pl) => `<div class="feed"><b>${esc(pl.name)}</b> · ${pl.found}/${FISH.length} fish · ${pl.total} catches · 🪙${pl.coins} <small>${ago(pl.updated)}</small></div>`).join('')}
      <h3>Records</h3>${Object.entries(records).sort((a, b) => FISH.findIndex((f) => f.id === a[0]) - FISH.findIndex((f) => f.id === b[0])).map(([k, r]) => `<div class="feed"><span style="color:${fcol(k)}">${fname(k)}</span> ${r.size} cm · ${esc(r.name)}</div>`).join('') || '<p>None yet.</p>'}</div>
    </div>`;
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
setInterval(clubPull, 60000); setTimeout(clubPull, 3000);

// ---------- shop actions (from the phone) ----------
function shop(m) {
  const p = P();
  if (m.type === 'sell') {
    const total = p.creel.reduce((a, c) => a + c.v, 0);
    if (!total) return;
    p.coins += total; coinPop(total); toast(`🪙 Sold ${p.creel.length} fish for ${total} coins`); p.creel = []; sound.jingle(false); clubPush();
  } else if (m.type === 'buy') {
    const list = m.kind === 'rod' ? RODS : m.kind === 'reel' ? REELS : BAITS;
    const it = list.find((x) => x.id === m.id);
    if (!it || p.coins < it.price) return;
    if (m.kind === 'bait') { if (!it.pack) return; p.coins -= it.price; p.bait[it.id] = (p.bait[it.id] || 0) + it.pack; p.baitSel = it.id; toast(`🪱 Bought ${it.name} ×${it.pack}`); }
    else { if (p.owned.includes(it.id)) return; p.coins -= it.price; p.owned.push(it.id); p[m.kind] = it.id; toast(`🎣 New gear: ${it.name}!`); }
    sound.jingle(true);
  } else if (m.type === 'equip') { if (p.owned.includes(m.id) && (m.kind === 'rod' || m.kind === 'reel')) p[m.kind] = m.id; }
  else if (m.type === 'baitSel') { const b = BAITS.find((x) => x.id === m.id); if (b && (!b.pack || p.bait[b.id] > 0)) p.baitSel = b.id; }
  sendProfile();
}

// ---------- radio ----------
const radio = new Radio();
let RS = { station: 'lofi', vol: 0.55, voice: true };
try { RS = { ...RS, ...JSON.parse(localStorage.getItem('thedock-radio') || '{}') }; } catch (e) {}
radio.station = RS.station; radio.vol = RS.vol;
const saveRadio = () => { try { localStorage.setItem('thedock-radio', JSON.stringify(RS)); } catch (e) {} };
let VOL = { master: 0.8, nature: 0.6 };
try { VOL = { ...VOL, ...JSON.parse(localStorage.getItem('thedock-volume') || '{}') }; } catch (e) {}
delete VOL.sfx;
sound.setVolume(VOL.master, VOL.nature);
function setVol(m) {
  if (m.master != null) VOL.master = Math.max(0, Math.min(1, +m.master));
  if (m.nature != null) VOL.nature = Math.max(0, Math.min(1, +m.nature));
  sound.setVolume(VOL.master, VOL.nature);
  try { localStorage.setItem('thedock-volume', JSON.stringify(VOL)); } catch (e) {}
  showVolume(); sendRadio();
}
let volT = null;
function showVolume() {
  const el = $('volPop'), pct = Math.round(VOL.master * 100);
  el.innerHTML = `${pct ? '🔊' : '🔈'} <div class="bar"><div style="width:${pct}%"></div></div> ${pct}%`;
  el.classList.add('on'); clearTimeout(volT); volT = setTimeout(() => el.classList.remove('on'), 1500);
}
function sendRadio() { sendP({ type: 'radioState', station: radio.station, vol: radio.vol, voice: RS.voice, muted, master: VOL.master, nature: VOL.nature, audioOn: !!sound.ac && sound.ac.state === 'running', started }); }
function radioSet(m) {
  if (m.station) { RS.station = m.station; radio.setStation(m.station); if (m.station !== 'fm') hostStop(); toast(`📻 ${STATIONS.find((s) => s.id === radio.station).name}`); }
  if (m.vol != null) { RS.vol = +m.vol; radio.setVolume(RS.vol); }
  if (m.voice != null) RS.voice = !!m.voice;
  saveRadio(); sendRadio(); showNowPlaying();
}
function showNowPlaying() {
  const s = STATIONS.find((x) => x.id === radio.station);
  $('nowPlaying').textContent = radio.station === 'off' ? '' : `📻 ${s.short}`;
  $('nowPlaying').style.display = radio.station === 'off' ? 'none' : 'block';
  W.setRadio?.(radio.station !== 'off');
}
radio.onBeat = () => W.radioBeat?.();
let moodT = 0;
function radioFrame(dt) { moodT -= dt; if (moodT <= 0) { moodT = 1; radio.mood(envMix); } }

// Dock FM: between songs the host chats about the fishing, the weather and your friends.
const fmSaid = new Set();
let hostTimer = null, hostDone = null;
function hostStop() { clearTimeout(hostTimer); $('radioCap').classList.remove('on'); if (hostDone) { const d = hostDone; hostDone = null; d(); } }
radio.onBreak = (done) => {
  const text = fmScript();
  hostDone = done;
  radio.chime();
  const cap = $('radioCap');
  cap.innerHTML = '<b>📻 Dock FM</b><span></span>'; cap.classList.add('on');
  const span = cap.querySelector('span');
  const end = () => { if (hostDone !== done) return; hostTimer = setTimeout(() => { cap.classList.remove('on'); if (hostDone === done) { hostDone = null; done(); } }, 2500); };
  hostTimer = setTimeout(() => {
    if (hostDone !== done) return;
    if (RS.voice && !muted) {
      // babble voice, with the caption typing along
      const { times, dur } = radio.babble(text);
      const start = performance.now();
      const tick = () => {
        if (hostDone !== done) return;
        const el = (performance.now() - start) / 1000;
        let n = 0; while (n < times.length && times[n] <= el) n++;
        span.textContent = text.slice(0, n);
        if (n < text.length) requestAnimationFrame(tick);
      };
      tick();
      hostTimer = setTimeout(() => { span.textContent = text; end(); }, dur * 1000);
    } else { span.textContent = text; hostTimer = setTimeout(end, 2500 + text.length * 45); } // captions only
  }, 900);
};
function fmScript() {
  const p = P(), place = SCENES.find((s) => s.id === W.scene), lines = [];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  // 1. friends' big catches
  const mine = new Set(Object.values(SAVE.ids));
  for (const pl of CLUB.players || []) for (const c of pl.recent || []) {
    const f = FISH.find((x) => x.id === c.fish), key = 'f' + pl.id + c.t;
    if (!f || f.r < 2 || mine.has(pl.id) || fmSaid.has(key) || Date.now() - c.t > 864e5) continue;
    fmSaid.add(key);
    lines.push(pick([`Big news on the water: ${pl.name} just landed a ${f.name}, ${c.size} centimeters!`, `Shout-out to ${pl.name}, who pulled in a ${f.name}. ${c.size} centimeters, not bad at all.`]));
    break;
  }
  // 2. fishing forecast for where you are
  const ctx = fishCtx('any', false, 0);
  const rares = sceneFish(W.scene).filter((f) => f.r >= 2 && available(f, ctx));
  const fresh = rares.filter((f) => !p.book[f.id]);
  const target = (fresh.length ? fresh : rares).length ? pick(fresh.length ? fresh : rares) : null;
  if (target) {
    const how = { deep: 'cast far out into the deep water', shore: 'keep your line close in', bubbles: 'keep an eye out for rising bubbles', any: 'it could be anywhere' }[target.where];
    lines.push(pick([`Fishing forecast for ${place.name}: conditions are just right for the ${target.name}. Word is, ${how}.`, `Anglers at ${place.name}, listen up. The ${target.name} is biting right now. My tip: ${how}.`]));
  } else lines.push(`It's a quiet one at ${place.name}. The common fish are biting, so it's a good time to fill those first pages.`);
  // 3. weather
  if (Math.random() < 0.6) {
    const name = { clear: 'clear skies', cloudy: 'some clouds', rain: 'rain', snow: 'snow', fog: 'fog' };
    const hrs = Math.max(1, Math.round(weather.next / 60));
    if (!weather.upcoming) weather.upcoming = pickWeather();
    lines.push(weather.upcoming === weather.kind ? `Weather: more ${name[weather.kind]} for a while yet.` : `Weather: ${name[weather.kind]} right now, with ${name[weather.upcoming]} rolling in in about ${hrs} hour${hrs > 1 ? 's' : ''}.`);
  }
  // 4. your progress, and a nudge towards the next place
  if (Math.random() < 0.45) {
    const n = foundCount(p.book), nextPlace = SCENES.find((s) => !s.legends && !isOpen(s, p.book));
    lines.push(nextPlace ? `${p.name}, you've found ${n} different fish so far. Catch ${nextPlace.need - n} more and, well, I hear there's somewhere new waiting for you.` : `${p.name}, that's ${n} of ${FISH.length} fish in your book. Impressive.`);
  }
  const intro = pick(["You're listening to Dock FM.", 'Dock FM, the voice of the water.', 'This is Dock FM.', '']);
  const outro = pick(['Back to the music.', "Here's a little something to fish to.", 'Stay cozy out there.', '']);
  return [intro, ...lines.slice(0, 3), outro].filter(Boolean).join(' ');
}

// ---------- networking ----------
function startHost() {
  let code = sessionStorage.getItem('cozyfish-room') || makeCode();
  const tryHost = () => host(code, {
    onReady(c) {
      sessionStorage.setItem('cozyfish-room', c);
      const url = new URL('phone.html', location.href); url.search = `?room=${c}` + (isLocal() ? '&local=1' : '');
      $('code').textContent = c;
      try { const q = window.qrcode(0, 'M'); q.addData(url.href); q.make(); $('qr').src = q.createDataURL(5, 2); } catch (e) {}
      $('who').innerHTML = `or open <b>${url.host}${url.pathname}</b>`;
    },
    onError(err) {
      if (err.type === 'unavailable-id') { code = makeCode(); sessionStorage.setItem('cozyfish-room', code); tryHost(); }
      else { console.warn(err); $('who').textContent = 'Connection problem: ' + err.type + '. Reload to retry.'; }
    },
    onConn(conn) {
      if (controller) { conn.send({ type: 'spectate' }); return; }
      controller = conn;
      conn.onMessage((m) => onPhone(m));
      conn.onClose(() => {
        if (controller === conn) { controller = null; player.name = 'Guest'; applyScene(); $('join').classList.remove('small'); $('who').textContent = 'Phone disconnected. Scan to rejoin.'; toast('📱 Phone disconnected'); updateHint(); }
      });
    },
  });
  tryHost();
}
function onPhone(m) {
  switch (m.type) {
    case 'hello':
      player.name = String(m.name || 'Angler').slice(0, 14);
      $('join').classList.add('small'); $('who').textContent = `🎣 ${player.name} is fishing`;
      toast(`👋 ${player.name} joined`);
      applyScene(); again(); sendProfile(); sendRadio();
      break;
    case 'settings': {
      G.difficulty = DIFF[m.difficulty] ? m.difficulty : 'normal'; G.zoneMode = m.zone === 'hold' ? 'hold' : 'tilt';
      const share = m.share !== false; if (G.share && !share) CLUB.unshare = true;
      G.share = share; P().share = share; updateHint(); if (CLUB.unshare) clubPush();
      break;
    }
    case 'grip': if (G.phase === 'ready') { G.phase = 'grip'; G.t = 0; updateHint(); } break;
    case 'aim': if (G.phase === 'grip') { G.aimD = +m.d || 0; G.aimS = +m.s || 0; } break;
    case 'cast': doCast(+m.d || 0, +m.s || 0, +m.q || 0); break;
    case 'hook': hook(); break;
    case 'recall': if (G.phase === 'waiting') { bobber.visible = false; setPhase('ready'); } break;
    case 'reel': G.input = { tilt: +m.tilt || 0, crank: +m.crank || 0, hold: !!m.hold, t: performance.now() }; break;
    case 'again': if (G.phase === 'lost' || G.phase === 'scared' || G.phase === 'caught') again(); break;
    case 'mute': setMuted(!!m.on); sendRadio(); break;
    case 'radio': radioSet(m); break;
    case 'volume': setVol(m); break;
    case 'travel': travel(m.id); break;
    case 'scroll': panelScroll(+m.dy || 0, m.fling == null ? null : +m.fling || 0); break;
    case 'book': panel('book'); break;
    case 'club': panel('club'); break;
    case 'sell': case 'buy': case 'equip': case 'baitSel': shop(m); break;
  }
}

// ---------- keyboard ----------
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyM') setMuted(!muted);
  if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') setVol({ master: VOL.master + 0.1 });
  if (e.key === '-' || e.code === 'NumpadSubtract') setVol({ master: VOL.master - 0.1 });
  if (e.code === 'KeyR') { const i = STATIONS.findIndex((s) => s.id === radio.station); radioSet({ station: STATIONS[(i + 1) % STATIONS.length].id }); }
  if (e.code === 'KeyT') { const open = SCENES.filter((s) => s.built && isOpen(s, P().book)); const i = open.findIndex((s) => s.id === W.scene); travel(open[(i + 1) % open.length].id); }
  if (e.code === 'KeyS' && !controller) shop({ type: 'sell' });
  if (e.code === 'KeyB') panel('book');
  if (e.code === 'KeyF') panel('club');
  if (e.code === 'ArrowLeft') G.aimS = Math.max(-1, G.aimS - 0.2);
  if (e.code === 'ArrowRight') G.aimS = Math.min(1, G.aimS + 0.2);
  if (e.code !== 'Space' || controller) return;
  e.preventDefault();
  if (G.phase === 'ready') { G.phase = 'grip'; G.t = 0; kbAim = 0.5; updateHint(); }
  else if (G.phase === 'bite' || G.phase === 'waiting') hook();
  else if (G.phase === 'reel') G.input.hold = true;
  else if (G.phase === 'lost' || G.phase === 'scared' || G.phase === 'caught') again();
});
addEventListener('keyup', (e) => {
  if (e.code !== 'Space' || controller) return;
  if (G.phase === 'grip' && kbAim != null) { kbAim = null; doCast(G.aimD, G.aimS, 0.7); }
  G.input.hold = false;
});

// ---------- loop ----------
const clock = new THREE.Clock();
let running = QS.get('test') !== 'step';
let T = 0;
function step(dt) {
  T += dt;
  updateEnv(dt);
  updateFishing(dt, T);
  W.update(T, dt, envMix, camera.position);
  sound.update(dt, envMix);
  panelMomentum(dt);
  radioFrame(dt);
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').style.display = 'none'; }
  effect.render(scene, camera);
}
function frame() { step(Math.min(0.05, clock.getDelta())); if (running) requestAnimationFrame(frame); }
window.__game = { G, step, travel, applyScene, doCast, hook, again, P, setPhase, envMix, SCENE: () => W.scene, panelScroll, radio, radioSet, fmScript, SAVE, P, weather, setWeather: (k) => { weather.kind = k; weather.next = 9999; }, envMix, W, get char() { return char; } };

let muted = false; // mute lasts for this visit only
function setMuted(on) {
  muted = on; sound.setMuted(on); $('muteBtn').textContent = on ? '🔇' : '🔊';
}
$('muteBtn').onclick = () => setMuted(!muted);
// ---------- title + Play now ----------
// The title stays up until "Play now" is pressed: that click is also what lets the browser play sound.
let started = false;
function startAudio() {
  try { sound.start(); sound.setMuted(muted); radio.attach(sound); } catch (e) {}
  if (sound.ac && sound.ac.state !== 'running') sound.ac.resume().then(sendRadio).catch(() => {});
  else sendRadio();
}
function playNow() {
  if (started) return; started = true;
  // Play now always starts with sound: clear a remembered mute, and rescue a volume left near zero
  if (muted) setMuted(false);
  if (VOL.master < 0.15) VOL.master = 0.8;
  if (VOL.nature < 0.1) VOL.nature = 0.6;
  if (RS.vol < 0.1) { RS.vol = 0.55; radio.vol = 0.55; saveRadio(); }
  sound.setVolume(VOL.master, VOL.nature);
  try { localStorage.setItem('thedock-volume', JSON.stringify(VOL)); } catch (e) {}
  startAudio();
  showVolume();
  $('intro').classList.add('done'); setTimeout(() => $('intro')?.remove(), 1200);
}
$('playBtn').onclick = playNow;
addEventListener('keydown', (e) => { if (!started && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); e.stopImmediatePropagation(); playNow(); } }, true);
// later clicks/keys still wake the sound if the browser paused it
['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => { if (started) startAudio(); }, { passive: true }));
if (QS.has('test')) setTimeout(playNow, 50);
setMuted(muted);
setInterval(persist, 5000);
applyScene();
startHost();
updateHint();
showNowPlaying();
if (running) requestAnimationFrame(frame);
