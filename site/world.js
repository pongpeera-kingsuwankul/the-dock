// The pond: terrain, water, dock, trees, sky, particles. Low-poly + pixel textures.
import * as THREE from 'three';

export const LAKE = { cx: 0, cz: -8, r: 30 };
export const DOCK_END = new THREE.Vector3(0, 0.9, 14);
const NO_OUTLINE = { visible: false };

// ---------- helpers ----------
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const R = rng(7);

export function pixelTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function noiseTex(size, cols, extra) {
  return pixelTex(size, (g, n) => {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = cols[Math.floor(R() * cols.length)]; g.fillRect(x, y, 1, 1); }
    extra && extra(g, n);
  });
}
function lambert(map, opts = {}) { return new THREE.MeshLambertMaterial({ map, flatShading: true, ...opts }); }
function softDot(size, inner = 'rgba(255,255,255,1)') {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); return t;
}

let AMP = 1; // the sea has bigger swells than the lake
export function waveY(x, z, t) {
  return AMP * Math.sin(x * 0.35 + t * 0.9) * 0.05 + Math.cos(z * 0.42 - t * 0.7) * 0.05 + Math.sin((x + z) * 0.9 + t * 1.7) * 0.02;
}

// ---------- build ----------
export function buildWorld(scene) {
  const W = {};
  const lake = new THREE.Group(); scene.add(lake);
  const grassT = noiseTex(32, ['#6f9a4a', '#7aa652', '#668f44', '#84ad5a', '#5f8a40']);
  grassT.repeat.set(10, 10);
  const sandT = noiseTex(16, ['#cdb787', '#c2aa78', '#d6c193', '#b9a170']);
  const woodT = pixelTex(32, (g, n) => {
    for (let y = 0; y < n; y++) { const plank = Math.floor(y / 8); for (let x = 0; x < n; x++) { const v = 0.85 + R() * 0.2 - (y % 8 === 0 ? 0.35 : 0); const b = [150, 104, 64].map((c) => Math.floor(c * v * (plank % 2 ? 0.92 : 1))); g.fillStyle = `rgb(${b})`; g.fillRect(x, y, 1, 1); } }
  });
  const barkT = noiseTex(16, ['#6b4a32', '#5a3e2a', '#7a5638']);
  const pineT = noiseTex(16, ['#2f5a3c', '#356544', '#284f34', '#3e7050']);
  const leafT = noiseTex(16, ['#5c8a3a', '#6a9a44', '#4f7a32', '#79a84f']);
  const rockT = noiseTex(16, ['#8a8a8e', '#7a7a80', '#96969a', '#6e6e74']);
  const reedT = noiseTex(8, ['#8a9a4a', '#7a8a3c', '#9aaa5a']);

  // terrain: bowl around the lake, hills rising outward
  const tg = new THREE.PlaneGeometry(260, 260, 90, 90); tg.rotateX(-Math.PI / 2);
  const p = tg.attributes.position, colors = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const d = Math.hypot(x - LAKE.cx, z - LAKE.cz);
    let h;
    if (d < LAKE.r - 2) h = -2.2 * Math.cos(Math.min(1, d / (LAKE.r - 2)) * Math.PI / 2) - 0.6;
    else h = Math.min(1, (d - LAKE.r + 2) / 6) * 0.7 + Math.max(0, d - 42) * 0.12 + (Math.sin(x * 0.11) + Math.cos(z * 0.13)) * Math.max(0, d - 36) * 0.03;
    h += (R() - 0.5) * 0.25 * Math.min(1, Math.max(0, d - LAKE.r) / 4);
    p.setY(i, h);
    const sand = d > LAKE.r - 3 && d < LAKE.r + 1.5;
    const c = new THREE.Color(sand ? '#e8d9b0' : d < LAKE.r ? '#a89a70' : '#ffffff');
    colors.push(c.r, c.g, c.b);
  }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  tg.computeVertexNormals();
  const terrain = new THREE.Mesh(tg, lambert(grassT, { vertexColors: true }));
  terrain.material.userData.outlineParameters = NO_OUTLINE;
  lake.add(terrain);
  W.groundY = (x, z) => { const d = Math.hypot(x - LAKE.cx, z - LAKE.cz); return Math.min(1, (d - LAKE.r + 2) / 6) * 0.7 + Math.max(0, d - 42) * 0.12 + (Math.sin(x * 0.11) + Math.cos(z * 0.13)) * Math.max(0, d - 36) * 0.03; };

  // water
  const waterT = pixelTex(64, (g, n) => {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = R(); g.fillStyle = v > 0.985 ? '#d8eef2' : v > 0.88 ? '#6aaec2' : v > 0.45 ? '#5a9db4' : '#5294ab'; g.fillRect(x, y, 1, 1); }
  });
  waterT.repeat.set(8, 8);
  const pg = new THREE.RingGeometry(0.01, LAKE.r + 1.5, 64, 24); pg.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(pg, new THREE.MeshLambertMaterial({ map: waterT, transparent: true, opacity: 0.88, flatShading: true }));
  water.position.set(LAKE.cx, 0, LAKE.cz);
  water.material.userData.outlineParameters = NO_OUTLINE;
  lake.add(water);
  const wBase = pg.attributes.position.array.slice();
  W.water = water;

  // dock
  const dock = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 10), lambert(woodT));
  deck.position.set(0, 0.8, 19); dock.add(deck);
  const postM = lambert(barkT);
  for (const z of [14.3, 17.5, 20.7, 23.5]) for (const x of [-1.2, 1.2]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 2.6, 6), postM); post.position.set(x, -0.2, z); dock.add(post);
  }
  // lantern post at the dock end
  const lp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), postM); lp.position.set(-1.15, 1.7, 14.4); dock.add(lp);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.08), postM); arm.position.set(-0.95, 2.45, 14.4); dock.add(arm);
  const lanternM = new THREE.MeshBasicMaterial({ color: '#ffd27a' });
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), lanternM); lantern.position.set(-0.75, 2.22, 14.4); dock.add(lantern);
  const lampLight = new THREE.PointLight('#ffb050', 0, 14, 1.6); lampLight.position.copy(lantern.position); dock.add(lampLight);
  // bucket + crate for coziness
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.35, 8), lambert(noiseTex(8, ['#7a8a9a', '#6a7a8a', '#8a9aaa']))); bucket.position.set(0.85, 1.06, 16.2); dock.add(bucket);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.5), lambert(woodT)); crate.position.set(-0.75, 1.12, 17.6); crate.rotation.y = 0.3; dock.add(crate);
  // the dock radio, next to Michelle
  const radioProp = new THREE.Group();
  {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.16), lambert(null, { color: '#c8553d' })); radioProp.add(body);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.01), lambert(pixelTex(8, (c) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#2a2230' : '#4a3e48'; c.fillRect(x, y, 1, 1); } })));
    grille.position.set(-0.09, 0, 0.081); radioProp.add(grille);
    const dialM = new THREE.MeshBasicMaterial({ color: '#8a6a40' });
    const dial = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.01), dialM); dial.position.set(0.11, 0.05, 0.081); radioProp.add(dial);
    for (const kx of [0.07, 0.15]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 8), lambert(null, { color: '#f0e6c8' })); k.rotation.x = Math.PI / 2; k.position.set(kx, -0.06, 0.09); radioProp.add(k); }
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.04), lambert(null, { color: '#3a2a22' })); handle.position.y = 0.16; radioProp.add(handle);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.55, 4), lambert(null, { color: '#c8c8d0' })); ant.position.set(0.16, 0.38, -0.03); ant.rotation.z = -0.35; radioProp.add(ant);
    radioProp.position.set(0.78, 1.02, 14.9); radioProp.rotation.y = -0.45;
    dock.add(radioProp);
    W.radioDialM = dialM;
  }
  // little music notes floating up while it plays
  const noteT = pixelTex(16, (c) => { c.fillStyle = '#fff2c0'; c.fillRect(9, 2, 2, 9); c.fillRect(9, 2, 5, 2); c.fillRect(12, 4, 2, 2); c.beginPath(); c.arc(7.5, 11.5, 3, 0, 7); c.fill(); });
  const notes = [];
  for (let i = 0; i < 4; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: noteT, transparent: true, opacity: 0, depthWrite: false })); sp.scale.setScalar(0.22); sp.userData.t = i / 4; dock.add(sp); notes.push(sp); }
  let radioOn = false, pulse = 0;
  W.setRadio = (on) => { radioOn = on; dialM.color.set(on ? '#ffd27a' : '#8a6a40'); };
  const dialM = W.radioDialM;
  W.radioBeat = () => { pulse = 1; };
  W.radioUpdate = (dt) => {
    pulse = Math.max(0, pulse - dt * 5);
    radioProp.scale.set(1 + pulse * 0.04, 1 + pulse * 0.08, 1 + pulse * 0.04);
    notes.forEach((n, i) => {
      n.userData.t = (n.userData.t + dt * 0.35) % 1;
      const u = n.userData.t;
      n.position.set(radioProp.position.x + Math.sin(u * 6 + i) * 0.12, radioProp.position.y + 0.25 + u * 0.9, radioProp.position.z);
      n.material.opacity = radioOn ? Math.sin(u * Math.PI) * 0.85 : 0;
    });
  };
  scene.add(dock);
  W.lampLight = lampLight; W.lanternM = lanternM;

  // trees, rocks, reeds
  const pineGeo = [new THREE.ConeGeometry(1.6, 2.6, 7), new THREE.ConeGeometry(1.2, 2.2, 7), new THREE.ConeGeometry(0.8, 1.8, 7)];
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 1.4, 6);
  const blobGeo = new THREE.IcosahedronGeometry(1.5, 0);
  const pineM = lambert(pineT), leafM = lambert(leafT), barkM = lambert(barkT), rockM = lambert(rockT);
  const trees = [];
  for (let i = 0; i < 140; i++) {
    const a = R() * Math.PI * 2, d = LAKE.r + 4 + Math.pow(R(), 0.7) * 50;
    const x = LAKE.cx + Math.cos(a) * d, z = LAKE.cz + Math.sin(a) * d;
    if (Math.abs(x) < 7 && z > 15) continue; // keep the dock + camera clear
    if (z > 30 && Math.abs(x) < 20) continue;
    const s = 0.8 + R() * 0.9, y = W.groundY(x, z);
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeo, barkM); trunk.position.y = 0.7; t.add(trunk);
    if (R() < 0.65) { pineGeo.forEach((g, k) => { const m = new THREE.Mesh(g, pineM); m.position.y = 1.9 + k * 1.15; m.rotation.y = R() * 3; t.add(m); }); }
    else { const m = new THREE.Mesh(blobGeo, leafM); m.position.y = 2.4; m.scale.set(1, 0.9 + R() * 0.3, 1); t.add(m); const m2 = new THREE.Mesh(blobGeo, leafM); m2.scale.setScalar(0.6); m2.position.set(0.8, 2.0, 0.3); t.add(m2); }
    t.position.set(x, y - 0.1, z); t.scale.setScalar(s); t.rotation.y = R() * 6;
    lake.add(t); trees.push(t);
  }
  for (let i = 0; i < 26; i++) {
    const a = R() * Math.PI * 2, d = LAKE.r - 1 + R() * 6;
    const x = LAKE.cx + Math.cos(a) * d, z = LAKE.cz + Math.sin(a) * d;
    if (Math.abs(x) < 3 && z > 15) continue;
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4 + R() * 0.9, 0), rockM);
    r.position.set(x, W.groundY(x, z) - 0.2, z); r.rotation.set(R() * 3, R() * 3, R() * 3); r.scale.y = 0.6; lake.add(r);
  }
  // reeds: clumps along the near shore
  const reedGeo = new THREE.BoxGeometry(0.05, 1.4, 0.05);
  const reedM = lambert(reedT); reedM.userData.outlineParameters = NO_OUTLINE;
  const capM = new THREE.MeshLambertMaterial({ color: '#6a4a2a' });
  const reeds = new THREE.Group();
  for (let i = 0; i < 40; i++) {
    const a = Math.PI * 0.25 + R() * Math.PI * 0.5 + (R() < 0.5 ? 0 : Math.PI * 0.9);
    const d = LAKE.r - 2.5 + R() * 2;
    const cx = LAKE.cx + Math.cos(a) * d, cz = LAKE.cz + Math.sin(a) * d;
    if (Math.abs(cx) < 3) continue;
    for (let k = 0; k < 6; k++) {
      const rd = new THREE.Mesh(reedGeo, reedM); rd.position.set(cx + (R() - 0.5) * 1.2, 0.3, cz + (R() - 0.5) * 1.2);
      rd.rotation.set((R() - 0.5) * 0.3, 0, (R() - 0.5) * 0.3); rd.scale.y = 0.6 + R() * 0.7; reeds.add(rd);
      if (R() < 0.4) { const cap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.1), capM); cap.position.set(0, 0.62, 0); rd.add(cap); }
    }
  }
  lake.add(reeds); W.reeds = reeds;
  // lily pads
  const padM = new THREE.MeshLambertMaterial({ color: '#4f8a3a', flatShading: true }); padM.userData.outlineParameters = NO_OUTLINE;
  for (let i = 0; i < 18; i++) {
    const a = R() * Math.PI * 2, d = LAKE.r - 4 - R() * 4;
    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.45 + R() * 0.3, 7, 0.3, Math.PI * 1.85), padM);
    pad.rotation.x = -Math.PI / 2; pad.rotation.z = R() * 6; pad.position.set(LAKE.cx + Math.cos(a) * d, 0.04, LAKE.cz + Math.sin(a) * d);
    lake.add(pad);
  }
  // distant mountains
  const mtM = new THREE.MeshLambertMaterial({ color: '#6c7ea0', flatShading: true });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + R() * 0.2, d = 150 + R() * 30;
    const m = new THREE.Mesh(new THREE.ConeGeometry(25 + R() * 25, 30 + R() * 35, 6), mtM);
    m.position.set(Math.cos(a) * d, 5, LAKE.cz + Math.sin(a) * d); m.rotation.y = R() * 3; lake.add(m);
  }

  // sky dome
  const sg = new THREE.SphereGeometry(400, 24, 16);
  const scol = new Float32Array(sg.attributes.position.count * 3);
  sg.setAttribute('color', new THREE.BufferAttribute(scol, 3));
  const sky = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.material.userData.outlineParameters = NO_OUTLINE; sky.renderOrder = -10;
  scene.add(sky);
  W.setSky = (top, hor) => {
    const pos = sg.attributes.position; const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 400; c.copy(hor).lerp(top, Math.pow(Math.max(0, y), 0.55)); scol[i * 3] = c.r; scol[i * 3 + 1] = c.g; scol[i * 3 + 2] = c.b; }
    sg.attributes.color.needsUpdate = true;
  };
  W.sky = sky;
  // stars
  const starPos = [];
  for (let i = 0; i < 600; i++) { const a = R() * Math.PI * 2, e = 0.12 + R() * 1.4; starPos.push(Math.cos(a) * Math.cos(e) * 380, Math.sin(e) * 380, Math.sin(a) * Math.cos(e) * 380); }
  const stg = new THREE.BufferGeometry(); stg.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(stg, new THREE.PointsMaterial({ color: '#fffbe8', size: 2, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
  stars.material.userData.outlineParameters = NO_OUTLINE; scene.add(stars); W.stars = stars;
  // sun + moon sprites (pixel discs)
  const disc = (col, glow) => pixelTex(32, (g) => { g.fillStyle = glow; g.beginPath(); g.arc(16, 16, 15, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(16, 16, 9, 0, 7); g.fill(); });
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: disc('#fff4c8', 'rgba(255,220,150,.35)'), fog: false, depthWrite: false }));
  sun.scale.setScalar(40); scene.add(sun);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: disc('#eef0ff', 'rgba(200,210,255,.25)'), fog: false, depthWrite: false }));
  moon.scale.setScalar(26); scene.add(moon);
  W.sun = sun; W.moon = moon;

  // fireflies
  const ffN = 70, ffBase = [];
  for (let i = 0; i < ffN; i++) { const a = R() * Math.PI * 2, d = LAKE.r - 3 + R() * 10; ffBase.push([LAKE.cx + Math.cos(a) * d, 0.6 + R() * 2, LAKE.cz + Math.sin(a) * d, R() * 10]); }
  const ffg = new THREE.BufferGeometry(); ffg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(ffN * 3), 3));
  const ff = new THREE.Points(ffg, new THREE.PointsMaterial({ color: '#fff27a', size: 0.5, map: softDot(16), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  ff.material.userData.outlineParameters = NO_OUTLINE; scene.add(ff);

  // mist
  const mistT = softDot(64, 'rgba(255,255,255,0.9)');
  const mists = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), new THREE.MeshBasicMaterial({ map: mistT, transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; const a = R() * 6.28, d = R() * 24;
    m.position.set(LAKE.cx + Math.cos(a) * d, 0.5 + R() * 0.8, LAKE.cz + Math.sin(a) * d);
    m.userData.ph = R() * 10; m.material.userData.outlineParameters = NO_OUTLINE; scene.add(m); mists.push(m);
  }

  // rain + snow
  const RN = 1400, rpos = new Float32Array(RN * 6), rspd = [];
  for (let i = 0; i < RN; i++) { const x = (R() - 0.5) * 60, y = R() * 25, z = 22 - R() * 50; rpos.set([x, y, z, x + 0.05, y + 0.55, z], i * 6); rspd.push(14 + R() * 6); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rpos, 3));
  const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#c8d8f0', transparent: true, opacity: 0 }));
  rain.material.userData.outlineParameters = NO_OUTLINE; rain.frustumCulled = false; scene.add(rain);
  const SN = 900, spos = new Float32Array(SN * 3);
  for (let i = 0; i < SN; i++) spos.set([(R() - 0.5) * 60, R() * 25, 22 - R() * 50], i * 3);
  const sng = new THREE.BufferGeometry(); sng.setAttribute('position', new THREE.BufferAttribute(spos, 3));
  const snow = new THREE.Points(sng, new THREE.PointsMaterial({ color: '#ffffff', size: 0.16, transparent: true, opacity: 0, map: softDot(16), depthWrite: false }));
  snow.material.userData.outlineParameters = NO_OUTLINE; snow.frustumCulled = false; scene.add(snow);

  // ripple rings (pool)
  const ringGeo = new THREE.RingGeometry(0.85, 1, 20); ringGeo.rotateX(-Math.PI / 2);
  const rings = [];
  for (let i = 0; i < 40; i++) {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#e8f6fa', transparent: true, opacity: 0, depthWrite: false }));
    m.material.userData.outlineParameters = NO_OUTLINE; m.visible = false; scene.add(m); rings.push({ m, life: 0, max: 1, size: 1 });
  }
  let ringI = 0;
  W.ripple = (x, z, size = 1, life = 1.4) => { const r = rings[ringI++ % rings.length]; r.m.position.set(x, 0.06, z); r.life = 0; r.max = life; r.size = size; r.m.visible = true; };
  // splash droplets
  const DN = 60, dpos = new Float32Array(DN * 3), dvel = new Float32Array(DN * 3), dlife = new Float32Array(DN);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const drops = new THREE.Points(dg, new THREE.PointsMaterial({ color: '#eaf8ff', size: 0.14, transparent: true, depthWrite: false }));
  drops.material.userData.outlineParameters = NO_OUTLINE; drops.frustumCulled = false; scene.add(drops);
  let dropI = 0;
  W.splash = (x, z, n = 14, pow = 1) => {
    for (let k = 0; k < n; k++) { const i = dropI++ % DN; dpos.set([x, 0.1, z], i * 3); const a = R() * 6.28, s = (0.6 + R()) * pow; dvel.set([Math.cos(a) * s, 2 + R() * 2.5 * pow, Math.sin(a) * s], i * 3); dlife[i] = 1; }
    W.ripple(x, z, 0.6 * pow, 1.2); W.ripple(x, z, 1.4 * pow, 1.8);
  };
  // bubbles (lucky spot)
  const BN = 30, bpos = new Float32Array(BN * 3);
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bpos, 3));
  const bubbles = new THREE.Points(bg, new THREE.PointsMaterial({ color: '#ffffff', size: 0.22, transparent: true, opacity: 0, map: softDot(16), depthWrite: false }));
  bubbles.material.userData.outlineParameters = NO_OUTLINE; bubbles.frustumCulled = false; scene.add(bubbles);
  W.bubbleSpot = null; // {x,z,until}
  const bph = Array.from({ length: BN }, () => [R() * 1.6 - 0.8, R() * 1.6 - 0.8, R()]);

  // ---------- scenes ----------
  const helpers = { noiseTex, pixelTex, lambert, softDot, barkT, rockT, woodT, pineT, leafT };
  W.places = {
    lake: { group: lake, waterInfo: { mesh: water, geo: pg, base: wBase, tex: waterT }, amp: 1 },
    beach: { ...buildBeach(scene, helpers), amp: 1.9 },
    river: { ...buildRiver(scene, helpers), amp: 0.7 },
    marsh: { ...buildMarsh(scene, helpers), amp: 0.35 },
  };
  W.scene = 'lake';
  W.setScene = (id) => {
    W.scene = W.places[id] ? id : 'lake';
    for (const [k, pl] of Object.entries(W.places)) pl.group.visible = k === W.scene;
    W.water = W.places[W.scene].waterInfo.mesh;
    AMP = W.places[W.scene].amp;
  };
  W.setScene('lake');

  // ---------- per-frame ----------
  W.update = (t, dt, env, camPos) => {
    // water waves (only the visible scene's water)
    const wv = W.places[W.scene].waterInfo;
    const pa = wv.geo.attributes.position, ox = wv.mesh.position.x, oz = wv.mesh.position.z;
    for (let i = 0; i < pa.count; i++) pa.setY(i, waveY(wv.base[i * 3] + ox, wv.base[i * 3 + 2] + oz, t));
    pa.needsUpdate = true; wv.geo.computeVertexNormals();
    const fl = wv.flow || [0.004, 0.002]; wv.tex.offset.set(t * fl[0], t * fl[1]);
    W.places[W.scene].update?.(t, dt, env);
    W.radioUpdate?.(dt);
    // reeds sway
    reeds.children.forEach((r, i) => { r.rotation.z = Math.sin(t * 1.3 + i) * 0.06 * (1 + env.wind); });
    // fireflies
    ff.material.opacity = W.scene === 'lake' || W.scene === 'marsh' ? Math.max(env.night, W.scene === 'marsh' ? env.dusk * 0.6 : 0) * (1 - env.wet) * 0.95 : 0;
    if (ff.material.opacity > 0.01) {
      const fp = ffg.attributes.position;
      ffBase.forEach(([x, y, z, ph], i) => fp.setXYZ(i, x + Math.sin(t * 0.4 + ph) * 1.2, y + Math.sin(t * 1.1 + ph * 2) * 0.4, z + Math.cos(t * 0.33 + ph) * 1.2));
      fp.needsUpdate = true;
      ff.material.size = 0.45 + Math.sin(t * 3) * 0.08;
    }
    // mist
    mists.forEach((m) => { m.material.opacity = env.mist * (0.32 + 0.12 * Math.sin(t * 0.2 + m.userData.ph)); m.position.x += Math.sin(t * 0.05 + m.userData.ph) * dt * 0.3; });
    // rain
    rain.material.opacity = env.rain * 0.55;
    if (env.rain > 0.02) {
      for (let i = 0; i < RN; i++) {
        let y = rpos[i * 6 + 1] - rspd[i] * dt;
        if (y < 0) { y += 25; if (R() < 0.05 * env.rain) W.ripple(rpos[i * 6], rpos[i * 6 + 2], 0.25, 0.7); }
        rpos[i * 6 + 1] = y; rpos[i * 6 + 4] = y + 0.55; rpos[i * 6 + 3] = rpos[i * 6] - 0.08 * env.wind;
      }
      rg.attributes.position.needsUpdate = true;
    }
    snow.material.opacity = env.snow * 0.9;
    if (env.snow > 0.02) {
      for (let i = 0; i < SN; i++) {
        spos[i * 3 + 1] -= dt * (1.2 + (i % 5) * 0.15); spos[i * 3] += Math.sin(t + i) * dt * 0.3;
        if (spos[i * 3 + 1] < 0) spos[i * 3 + 1] += 25;
      }
      sng.attributes.position.needsUpdate = true;
    }
    // ripples
    rings.forEach((r) => { if (!r.m.visible) return; r.life += dt; const u = r.life / r.max; if (u >= 1) { r.m.visible = false; return; } r.m.scale.setScalar(r.size * (0.2 + u * 1.4)); r.m.material.opacity = (1 - u) * 0.8; r.m.position.y = waveY(r.m.position.x, r.m.position.z, t) + 0.03; });
    // drops
    for (let i = 0; i < DN; i++) {
      if (dlife[i] <= 0) { dpos[i * 3 + 1] = -10; continue; }
      dlife[i] -= dt * 1.2; dvel[i * 3 + 1] -= 9.8 * dt;
      dpos[i * 3] += dvel[i * 3] * dt; dpos[i * 3 + 1] += dvel[i * 3 + 1] * dt; dpos[i * 3 + 2] += dvel[i * 3 + 2] * dt;
      if (dpos[i * 3 + 1] < 0) dlife[i] = 0;
    }
    dg.attributes.position.needsUpdate = true;
    // bubbles
    const bs = W.bubbleSpot;
    bubbles.material.opacity += ((bs ? 0.9 : 0) - bubbles.material.opacity) * Math.min(1, dt * 2);
    if (bs) {
      bph.forEach((b, i) => { b[2] += dt * (0.4 + (i % 3) * 0.2); if (b[2] > 1) { b[2] = 0; b[0] = R() * 1.6 - 0.8; b[1] = R() * 1.6 - 0.8; } bpos.set([bs.x + b[0], 0.05 + b[2] * 0.35, bs.z + b[1]], i * 3); });
      bg.attributes.position.needsUpdate = true;
      if (R() < dt * 2) W.ripple(bs.x + (R() - 0.5) * 1.5, bs.z + (R() - 0.5) * 1.5, 0.35, 1);
    }
    // lantern
    W.lampLight.intensity = env.night * 14 + env.dusk * 4;
    W.lanternM.color.set(env.night > 0.2 || env.dusk > 0.5 ? '#ffd27a' : '#8a7050');
  };
  return W;
}

// ---------- the Beach: a pier over the sea ----------
function buildBeach(scene, H) {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const { noiseTex, pixelTex, lambert, softDot } = H;
  const shore = (x) => 19 - Math.max(0, Math.abs(x) - 11) * 1.15 + Math.sin(x * 0.15) * 1.2; // land where z > shore(x)
  // sand + grassy dunes
  const sandT = noiseTex(32, ['#ecd9a6', '#e4cf98', '#f1e1b4', '#dcc78e', '#e8d39f']); sandT.repeat.set(16, 16);
  const tg = new THREE.PlaneGeometry(340, 340, 110, 110); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -90);
  const p = tg.attributes.position, cols = [];
  const ground = (x, z) => { const d = z - shore(x); return d > 0 ? Math.min(d * 0.09, 1.1) + Math.max(0, d - 12) * 0.13 : Math.max(-3.5, d * 0.14); };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), d = z - shore(x);
    p.setY(i, ground(x, z) + (d > 2 ? (R() - 0.5) * 0.15 : 0));
    const c = new THREE.Color(d > 11 ? '#a9c27e' : d > -1.5 && d < 1.2 ? '#cdb487' : d < -1.5 ? '#9fb7a0' : '#ffffff');
    cols.push(c.r, c.g, c.b);
  }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); tg.computeVertexNormals();
  const sand = new THREE.Mesh(tg, lambert(sandT, { vertexColors: true })); sand.material.userData.outlineParameters = NO_OUTLINE; g.add(sand);
  // the sea: turquoise near, deep blue far (vertex colors), big swells
  const seaT = pixelTex(64, (c, n) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = R(); c.fillStyle = v > 0.985 ? '#f2fbff' : v > 0.88 ? '#7fd0dc' : v > 0.45 ? '#62bccd' : '#58b2c4'; c.fillRect(x, y, 1, 1); } });
  seaT.repeat.set(30, 30);
  const sg = new THREE.PlaneGeometry(420, 300, 70, 50); sg.rotateX(-Math.PI / 2);
  const sc = [], sp = sg.attributes.position;
  for (let i = 0; i < sp.count; i++) { const z = sp.getZ(i) - 120; const u = Math.min(1, Math.max(0, (20 - z) / 90)); const c = new THREE.Color('#ffffff').lerp(new THREE.Color('#5a86c0'), u); sc.push(c.r, c.g, c.b); }
  sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
  const sea = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ map: seaT, vertexColors: true, transparent: true, opacity: 0.9, flatShading: true }));
  sea.position.set(0, 0, -120); sea.material.userData.outlineParameters = NO_OUTLINE; g.add(sea);
  // foam where waves meet the sand
  const foamPts = [];
  for (let x = -130; x <= 130; x += 2) foamPts.push(x);
  const fg = new THREE.BufferGeometry(), fpos = new Float32Array(foamPts.length * 2 * 3), fidx = [];
  for (let i = 0; i < foamPts.length - 1; i++) { const a = i * 2; fidx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  fg.setAttribute('position', new THREE.BufferAttribute(fpos, 3)); fg.setIndex(fidx);
  const foam = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
  foam.material.userData.outlineParameters = NO_OUTLINE; foam.frustumCulled = false; g.add(foam);
  // palms
  const trunkM = lambert(noiseTex(8, ['#9a7a52', '#8a6a44', '#a8875c'])), leafM = lambert(noiseTex(8, ['#4f9a4a', '#5aa852', '#3f8a3c', '#6ab85a']));
  const segG = new THREE.CylinderGeometry(0.16, 0.2, 0.9, 6), leafG = new THREE.ConeGeometry(0.45, 2.6, 4); leafG.translate(0, 1.3, 0);
  const palm = (x, z, s, y) => {
    const t = new THREE.Group(); let px = 0, py = 0; const lean = (R() - 0.5) * 0.5, dir = R() * 6.28;
    for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(segG, trunkM); px += Math.sin(lean) * 0.25 * k * 0.4; py += 0.85; m.position.set(px, py, 0); m.rotation.z = -lean * (k / 6); t.add(m); }
    for (let k = 0; k < 7; k++) { const l = new THREE.Mesh(leafG, leafM); l.position.set(px, py + 0.3, 0); l.scale.set(1, 1, 0.25); l.rotation.set(0, (k / 7) * 6.28, 1.25 + R() * 0.3, 'YXZ'); t.add(l); }
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.16, 5, 4), lambert(null, { color: '#6a4a2a' })); nut.position.set(px + 0.2, py - 0.1, 0.1); t.add(nut);
    t.position.set(x, (y ?? ground(x, z)) - 0.1, z); t.rotation.y = dir; t.scale.setScalar(s); g.add(t);
  };
  for (let i = 0; i < 70; i++) {
    const side = R() < 0.5 ? -1 : 1, x = side * (14 + R() * 70), z = shore(x) + 2 + R() * 26;
    if (Math.abs(x) < 9 && z > 15) continue;
    palm(x, z, 0.8 + R() * 0.6);
  }
  // rocks in the surf, a lighthouse on the left headland, a little island far out
  const rockM = lambert(H.rockT);
  for (let i = 0; i < 18; i++) { const side = R() < 0.5 ? -1 : 1, x = side * (22 + R() * 30), z = shore(x) - 1 - R() * 6; const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 + R() * 1.4, 0), rockM); r.position.set(x, -0.3, z); r.rotation.set(R() * 3, R() * 3, R() * 3); r.scale.y = 0.7; g.add(r); }
  const lh = new THREE.Group();
  const stripe = pixelTex(8, (c) => { for (let y = 0; y < 8; y++) { c.fillStyle = y < 4 ? '#f4f0e8' : '#d8483a'; c.fillRect(0, y, 8, 1); } }); stripe.repeat.set(1, 3);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.1, 12, 8), lambert(stripe)); tower.position.y = 6; lh.add(tower);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 1.6, 8), new THREE.MeshBasicMaterial({ color: '#ffe6a0' })); cab.position.y = 12.8; lh.add(cab);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.6, 8), lambert(null, { color: '#3a3a48' })); roof.position.y = 14.4; lh.add(roof);
  // rocky islet with the lighthouse, in view on the left
  const lx = -30, lz = -34;
  const islet = new THREE.Mesh(new THREE.CylinderGeometry(5, 8.5, 3.2, 9), rockM); islet.position.set(lx, -0.4, lz); g.add(islet);
  const isletTop = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5, 0.6, 9), lambert(null, { color: '#7fa860' })); isletTop.position.set(lx, 1.4, lz); g.add(isletTop);
  lh.scale.setScalar(0.75); lh.position.set(lx, 1.6, lz); g.add(lh);
  // small palm island on the right
  const px0 = 30, pz0 = -46;
  const pi = new THREE.Mesh(new THREE.CylinderGeometry(4, 7, 1.6, 9), lambert(null, { color: '#e2cd97' })); pi.position.set(px0, -0.3, pz0); g.add(pi);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(4, 40, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#fff2c0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  beam.geometry.translate(0, -20, 0); beam.rotation.z = Math.PI / 2; const beamPivot = new THREE.Group(); beamPivot.position.set(lx, 1.6 + 12.8 * 0.75, lz); beamPivot.add(beam); g.add(beamPivot);
  beam.material.userData.outlineParameters = NO_OUTLINE;
  const isle = new THREE.Mesh(new THREE.ConeGeometry(16, 5, 9), lambert(null, { color: '#d9c48e' })); isle.position.set(55, 0, -140); g.add(isle);
  const isleTop = new THREE.Mesh(new THREE.IcosahedronGeometry(6, 0), lambert(null, { color: '#5a9a52' })); isleTop.position.set(55, 3.5, -140); isleTop.scale.y = 0.6; g.add(isleTop);
  palm(px0 - 1.5, pz0 + 0.5, 1.1, 0.5); palm(px0 + 1.8, pz0 - 1, 0.9, 0.5); palm(px0 + 0.3, pz0 + 2, 0.8, 0.5);
  // beach umbrella + towel on the right
  const ux = 15, uz = shore(15) + 3;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 5), lambert(null, { color: '#eeeeee' })); pole.position.set(ux, ground(ux, uz) + 1.2, uz); g.add(pole);
  const umbT = pixelTex(16, (c) => { for (let x = 0; x < 16; x++) { c.fillStyle = (x >> 2) % 2 ? '#f4f0e8' : '#e0603a'; c.fillRect(x, 0, 1, 16); } });
  const umb = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.7, 8), lambert(umbT)); umb.position.set(ux, ground(ux, uz) + 2.5, uz); g.add(umb);
  const towel = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.03, 1.8), lambert(null, { color: '#5aa0d8' })); towel.position.set(ux + 0.6, ground(ux + 0.6, uz + 0.3) + 0.03, uz + 0.3); towel.rotation.y = 0.3; g.add(towel);
  // seagulls circling
  const gullG = new THREE.BufferGeometry();
  gullG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -0.7, 0.15, -0.15, -0.7, 0.15, 0.15, 0, 0, 0, 0.7, 0.15, 0.15, 0.7, 0.15, -0.15], 3));
  gullG.computeVertexNormals();
  const gullM = new THREE.MeshBasicMaterial({ color: '#f6f4ee', side: THREE.DoubleSide });
  const gulls = [];
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(gullG.clone(), gullM); m.userData = { cx: (R() - 0.5) * 40, cz: -10 - R() * 30, r: 6 + R() * 10, h: 8 + R() * 6, sp: 0.2 + R() * 0.2, ph: R() * 6 }; g.add(m); gulls.push(m); }
  const seaBase = sg.attributes.position.array.slice();

  function update(t, dt, env) {
    // foam strip follows the shoreline and washes in and out
    const wash = Math.sin(t * 0.6) * 1.2;
    foamPts.forEach((x, i) => { const z = shore(x) - 0.6 + wash; fpos.set([x, 0.08, z - 0.6, x, 0.08, z + 0.4], i * 6); });
    fg.attributes.position.needsUpdate = true;
    foam.material.opacity = 0.35 + 0.25 * Math.sin(t * 0.6 + 1.5);
    // gulls (daytime only)
    gulls.forEach((m) => { const u = m.userData, a = t * u.sp + u.ph; m.visible = env.night < 0.6; m.position.set(u.cx + Math.cos(a) * u.r, u.h + Math.sin(t * 0.7 + u.ph) * 0.6, u.cz + Math.sin(a) * u.r); m.rotation.y = -a; const f = Math.sin(t * 6 + u.ph) * 0.35; const ps = m.geometry.attributes.position; ps.setY(1, 0.15 + f); ps.setY(2, 0.15 + f); ps.setY(4, 0.15 + f); ps.setY(5, 0.15 + f); ps.needsUpdate = true; });
    // lighthouse beam sweeps at dusk and night
    beamPivot.rotation.y = t * 0.6; beam.material.opacity = (env.night * 0.8 + env.dusk * 0.3) * 0.35;
    cab.material.color.set(env.night > 0.3 || env.dusk > 0.5 ? '#fff0b0' : '#b8b0a0');
  }
  return { group: g, update, waterInfo: { mesh: sea, geo: sg, base: seaBase, tex: seaT } };
}

// shared low-poly pine
function makePine(H, s) {
  const t = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.4, 6), H.lambert(H.barkT)); trunk.position.y = 0.7; t.add(trunk);
  [[1.6, 2.6], [1.2, 2.2], [0.8, 1.8]].forEach(([r, h], k) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), H.pineM || (H.pineM = H.lambert(H.pineT))); m.position.y = 1.9 + k * 1.15; m.rotation.y = R() * 3; t.add(m); });
  t.scale.setScalar(s); return t;
}

// ---------- Mountain River: a jetty on fast water, cliffs, a waterfall ----------
function buildRiver(scene, H) {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const { noiseTex, pixelTex, lambert, softDot } = H;
  const farZ = (x) => -30 + Math.sin(x * 0.08) * 2.5, nearZ = (x) => 17 + Math.sin(x * 0.1 + 1) * 1.2;
  const ground = (x, z) => {
    const f = farZ(x), n = nearZ(x);
    if (z < f) { const d = f - z; return Math.min(d * 0.4, 2.2) + Math.max(0, d - 6) * 0.3 + (Math.sin(x * 0.13) + Math.cos(z * 0.11)) * Math.max(0, d - 10) * 0.12; }
    if (z > n) { const d = z - n; return Math.min(d * 0.25, 0.9) + Math.max(0, d - 10) * 0.12; }
    return -Math.min(2.6, Math.min(z - f, n - z) * 0.35) - 0.1;
  };
  const grassT = noiseTex(32, ['#5f8a46', '#6a9650', '#567f40', '#73a058']); grassT.repeat.set(14, 14);
  const tg = new THREE.PlaneGeometry(360, 260, 120, 90); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -60);
  const p = tg.attributes.position, cols = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = ground(x, z) + (R() - 0.5) * 0.2; p.setY(i, h);
    const c = new THREE.Color(h > 20 ? '#ffffff' : h > 7 ? '#9a9aa4' : h < -0.3 ? '#7a8a8a' : '#ffffff');
    if (h > 20) c.set('#f4f6ff');
    cols.push(c.r, c.g, c.b);
  }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); tg.computeVertexNormals();
  const land = new THREE.Mesh(tg, lambert(grassT, { vertexColors: true })); land.material.userData.outlineParameters = NO_OUTLINE; g.add(land);
  // fast clear water, texture streams to the right
  const rT = pixelTex(64, (c, n) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = R(); c.fillStyle = v > 0.97 ? '#f4fbff' : v > 0.84 ? '#8fcbd8' : v > 0.4 ? '#6ab0c4' : '#5ea6ba'; c.fillRect(x, y, 1, 1); } });
  rT.repeat.set(24, 4);
  const wg = new THREE.PlaneGeometry(360, 56, 90, 16); wg.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(wg, new THREE.MeshLambertMaterial({ map: rT, transparent: true, opacity: 0.85, flatShading: true }));
  water.position.set(0, 0, -7); water.material.userData.outlineParameters = NO_OUTLINE; g.add(water);
  // streaks of foam rushing past
  const streakM = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false }); streakM.userData.outlineParameters = NO_OUTLINE;
  const streaks = [];
  for (let i = 0; i < 50; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2 + R() * 2, 0.07).rotateX(-Math.PI / 2), streakM); m.position.set((R() - 0.5) * 120, 0.06, -28 + R() * 44); m.userData.v = 2.5 + R() * 2.5; g.add(m); streaks.push(m); }
  // pines on both banks and up the slope, snowy peaks behind
  for (let i = 0; i < 150; i++) {
    const x = (R() - 0.5) * 220, far = R() < 0.75, z = far ? farZ(x) - 3 - R() * 55 : nearZ(x) + 3 + R() * 30;
    if (!far && Math.abs(x) < 9) continue;
    const t = makePine(H, 0.9 + R() * 0.8); t.position.set(x, ground(x, z) - 0.1, z); g.add(t);
  }
  const rockM = lambert(H.rockT), snowM = lambert(null, { color: '#f4f6ff' }), mtM = lambert(null, { color: '#7d8aa6' });
  for (let i = 0; i < 9; i++) {
    const x = -150 + i * 38 + (R() - 0.5) * 15, z = -130 - R() * 40, h = 75 + R() * 45;
    const m = new THREE.Mesh(new THREE.ConeGeometry(28 + R() * 14, h, 6), mtM); m.position.set(x, h / 2 - 5, z); g.add(m);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(9, h * 0.32, 6), snowM); cap.position.set(x, h - 5 - h * 0.16, z); cap.rotation.y = m.rotation.y; g.add(cap);
  }
  // boulders in the current
  for (let i = 0; i < 16; i++) { const x = (R() < 0.5 ? -1 : 1) * (8 + R() * 40), z = -26 + R() * 40; const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 + R() * 1.1, 0), rockM); r.position.set(x, -0.2, z); r.rotation.set(R() * 3, R() * 3, R() * 3); r.scale.y = 0.75; g.add(r); }
  // waterfall off the cliff on the left
  const wx = -24, wz = farZ(-24) - 1.5;
  // a craggy pile of rocks for the waterfall to tumble over
  for (const [dx, dy, dz, sx, sy, sz] of [[0, 6, -3.5, 5, 7, 3.5], [-4.5, 4, -2, 3.5, 5, 3], [4.5, 4.5, -2, 3.5, 5.5, 3], [-7, 2, -1, 3, 3, 2.5], [7, 2.2, -1, 3, 3.2, 2.5], [-2.5, 9.5, -4.5, 3.5, 3, 3], [2.8, 9, -4.5, 3, 3.2, 3]]) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockM); r.position.set(wx + dx, dy, wz + dz); r.scale.set(sx, sy, sz); r.rotation.set(R(), R() * 3, R()); g.add(r);
  }
  const top = makePine(H, 1.1); top.position.set(wx - 3, 11.5, wz - 6); g.add(top);
  const top2 = makePine(H, 0.9); top2.position.set(wx + 4, 11, wz - 5.5); g.add(top2);
  const fallT = pixelTex(16, (c) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = R(); c.fillStyle = v > 0.6 ? '#ffffff' : v > 0.3 ? '#cfeef6' : '#9fd6e4'; c.fillRect(x, y, 1, 1); } }); fallT.repeat.set(2, 5);
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 11), new THREE.MeshBasicMaterial({ map: fallT, transparent: true, opacity: 0.92 }));
  fall.position.set(wx, 5.4, wz + 0.4); fall.material.userData.outlineParameters = NO_OUTLINE; g.add(fall);
  const spray = []; const sprayM = new THREE.SpriteMaterial({ map: softDot(32, 'rgba(255,255,255,.9)'), transparent: true, depthWrite: false });
  for (let i = 0; i < 8; i++) { const sp = new THREE.Sprite(sprayM); sp.position.set(wx + (R() - 0.5) * 4, 0.8, wz + 1.5); sp.userData.ph = R() * 6; g.add(sp); spray.push(sp); }
  // log bridge downstream on the right
  const logM = lambert(H.barkT);
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 44, 7), logM); bridge.rotation.x = Math.PI / 2; bridge.position.set(30, 1.4, -7); g.add(bridge);
  const bridge2 = bridge.clone(); bridge2.position.x = 30.9; g.add(bridge2);
  const base = wg.attributes.position.array.slice();
  function update(t, dt, env) {
    streaks.forEach((m) => { m.position.x += m.userData.v * dt; if (m.position.x > 60) m.position.x = -60; m.position.y = waveY(m.position.x, m.position.z, t) + 0.05; });
    fallT.offset.y = (fallT.offset.y + dt * 1.6) % 1;
    spray.forEach((sp) => { const u = (t * 0.6 + sp.userData.ph) % 1; sp.scale.setScalar(1.5 + u * 3); sp.material.opacity = (1 - u) * 0.6; });
  }
  return { group: g, update, waterInfo: { mesh: water, geo: wg, base, tex: rT, flow: [0.05, 0] } };
}

// ---------- Misty Marsh: murky water, willows, cattails and things that glow ----------
function buildMarsh(scene, H) {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const { noiseTex, pixelTex, lambert, softDot } = H;
  const islands = [[-14, -4, 4], [12, -16, 5], [-22, -24, 6], [20, 2, 3.5], [-6, -34, 5], [26, -32, 6], [-30, 4, 4]];
  const ground = (x, z) => {
    const d = Math.hypot(x, (z + 8) * 1.1) + Math.sin(x * 0.2) * 2;
    let h = d < 32 ? -1.4 : -1.4 + (d - 32) * 0.25 + Math.max(0, d - 42) * 0.1;
    for (const [ix, iz, r] of islands) { const u = Math.hypot(x - ix, z - iz) / r; if (u < 1) h = Math.max(h, 0.5 * (1 - u * u) + (u < 0.8 ? 0.1 : -0.4)); }
    return h;
  };
  const mudT = noiseTex(32, ['#5f6e3e', '#566436', '#6a7845', '#4f5c32']); mudT.repeat.set(14, 14);
  const tg = new THREE.PlaneGeometry(300, 300, 110, 110); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -40);
  const p = tg.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)) + (R() - 0.5) * 0.12);
  tg.computeVertexNormals();
  const land = new THREE.Mesh(tg, lambert(mudT)); land.material.userData.outlineParameters = NO_OUTLINE; g.add(land);
  const mT = pixelTex(64, (c, n) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = R(); c.fillStyle = v > 0.97 ? '#a8c49a' : v > 0.82 ? '#56705a' : v > 0.4 ? '#4a6450' : '#435c48'; c.fillRect(x, y, 1, 1); } });
  mT.repeat.set(16, 16);
  const wg = new THREE.PlaneGeometry(140, 140, 40, 40); wg.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(wg, new THREE.MeshLambertMaterial({ map: mT, transparent: true, opacity: 0.92, flatShading: true }));
  water.position.set(0, 0, -10); water.material.userData.outlineParameters = NO_OUTLINE; g.add(water);
  // willows and dead trees
  const willowM = lambert(noiseTex(8, ['#5a7a3a', '#4f6e32', '#6a8a44'])), deadM = lambert(noiseTex(8, ['#6a625a', '#5a524a', '#7a7268']));
  const willow = (x, z, s) => {
    const t = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 2.6, 6), lambert(H.barkT)); tr.position.y = 1.3; t.add(tr);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 0), willowM); crown.position.y = 3.2; crown.scale.set(1.1, 0.8, 1.1); t.add(crown);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.28, st = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), willowM); st.position.set(Math.cos(a) * 1.9, 2.1, Math.sin(a) * 1.9); t.add(st); }
    t.position.set(x, ground(x, z), z); t.scale.setScalar(s); g.add(t);
  };
  const dead = (x, z, s) => {
    const t = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.25, 4, 5), deadM); tr.position.y = 2; t.add(tr);
    for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 1.6, 4), deadM); b.position.set(0, 2.2 + k * 0.5, 0); b.rotation.set(0, k * 1.7, 0.9 + R() * 0.4, 'YXZ'); b.translateY(0.7); t.add(b); }
    t.position.set(x, ground(x, z) - 0.3, z); t.scale.setScalar(s); g.add(t);
  };
  for (const [ix, iz, r] of islands) { if (R() < 0.6) willow(ix + (R() - 0.5) * r * 0.6, iz + (R() - 0.5) * r * 0.6, 0.8 + R() * 0.4); else dead(ix, iz, 0.9 + R() * 0.4); }
  for (let i = 0; i < 60; i++) { const a = R() * 6.28, d = 36 + R() * 50, x = Math.cos(a) * d, z = -8 + Math.sin(a) * d; if (z > 14 && Math.abs(x) < 10) continue; (R() < 0.55 ? willow : dead)(x, z, 0.9 + R() * 0.6); }
  for (let i = 0; i < 6; i++) dead((R() - 0.5) * 50, -10 - R() * 25, 0.7 + R() * 0.4); // standing in the water
  // cattails and lily pads with flowers
  const reedM = lambert(noiseTex(8, ['#7a8a44', '#6a7a3a', '#8a9a52'])), capM = lambert(null, { color: '#5a3a22' });
  const reedG = new THREE.BoxGeometry(0.06, 1.8, 0.06), capG = new THREE.CylinderGeometry(0.07, 0.07, 0.35, 5);
  for (let i = 0; i < 70; i++) {
    const isl = islands[Math.floor(R() * islands.length)], a = R() * 6.28, d = isl[2] * (0.7 + R() * 0.5);
    const cx = isl[0] + Math.cos(a) * d, cz = isl[1] + Math.sin(a) * d;
    for (let k = 0; k < 4; k++) { const rd = new THREE.Mesh(reedG, reedM); rd.position.set(cx + (R() - 0.5), 0.5, cz + (R() - 0.5)); rd.rotation.z = (R() - 0.5) * 0.25; rd.scale.y = 0.7 + R() * 0.6; const cp = new THREE.Mesh(capG, capM); cp.position.y = 0.8; rd.add(cp); g.add(rd); }
  }
  const padM = new THREE.MeshLambertMaterial({ color: '#4f7a36', flatShading: true }); padM.userData.outlineParameters = NO_OUTLINE;
  const flowerM = lambert(null, { color: '#f0a8c8' });
  for (let i = 0; i < 40; i++) { const x = (R() - 0.5) * 60, z = -8 + (R() - 0.5) * 50; if (Math.abs(x) < 2.5 && z > 4) continue; const pd = new THREE.Mesh(new THREE.CircleGeometry(0.5 + R() * 0.35, 7, 0.3, Math.PI * 1.85), padM); pd.rotation.x = -Math.PI / 2; pd.position.set(x, 0.04, z); g.add(pd); if (R() < 0.3) { const fl = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.2, 6), flowerM); fl.position.set(x, 0.14, z); g.add(fl); } }
  // an old rowboat
  const boat = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 3.2, 8, 1, false, Math.PI / 2, Math.PI), lambert(H.woodT, { side: THREE.DoubleSide }));
  boat.rotation.set(0, 0.6, Math.PI / 2); boat.position.set(-9, 0.25, 3); g.add(boat);
  // glowing mushrooms + glowing water at night
  const glowM = new THREE.MeshBasicMaterial({ color: '#6ff0d0' }); glowM.userData.outlineParameters = NO_OUTLINE;
  for (const [ix, iz, r] of islands) for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.12 + R() * 0.1, 6, 4, 0, 6.29, 0, Math.PI / 2), glowM); const a = R() * 6.28, d = R() * r * 0.6; m.position.set(ix + Math.cos(a) * d, ground(ix + Math.cos(a) * d, iz + Math.sin(a) * d) + 0.1, iz + Math.sin(a) * d); g.add(m); }
  const pools = []; const poolM = new THREE.MeshBasicMaterial({ map: softDot(64, 'rgba(120,255,220,1)'), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }); poolM.userData.outlineParameters = NO_OUTLINE;
  for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(4 + R() * 4, 4 + R() * 4).rotateX(-Math.PI / 2), poolM); m.position.set((R() - 0.5) * 50, 0.08, -6 - R() * 30); m.userData.ph = R() * 6; g.add(m); pools.push(m); }
  // extra low fog banks
  const fogM = new THREE.MeshBasicMaterial({ map: softDot(64, 'rgba(220,235,215,0.9)'), transparent: true, opacity: 0.35, depthWrite: false }); fogM.userData.outlineParameters = NO_OUTLINE;
  const banks = [];
  for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), fogM); m.position.set((R() - 0.5) * 70, 0.6 + R() * 1.2, -8 - R() * 40); m.userData.ph = R() * 6; g.add(m); banks.push(m); }
  const base = wg.attributes.position.array.slice();
  function update(t, dt, env) {
    const glow = Math.max(env.night, env.dusk * 0.6);
    glowM.color.set('#3a5a50').lerp(new THREE.Color('#7fffe0'), glow);
    poolM.opacity = glow * (0.35 + 0.15 * Math.sin(t * 0.8));
    banks.forEach((m) => { m.position.x += Math.sin(t * 0.05 + m.userData.ph) * dt * 0.4; });
    fogM.opacity = 0.25 + 0.15 * Math.sin(t * 0.15);
    boat.position.y = 0.25 + Math.sin(t * 0.8) * 0.04; boat.rotation.x = Math.sin(t * 0.6) * 0.03;
  }
  return { group: g, update, waterInfo: { mesh: water, geo: wg, base, tex: mT, flow: [0.002, 0.001] } };
}
