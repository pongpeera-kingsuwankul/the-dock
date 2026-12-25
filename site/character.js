// Michelle, sitting on the dock edge with her legs dangling over the water.
// No canned animation: every frame her bones are posed procedurally, and both arms
// use two-bone IK to hold the rod, so her arms follow every cast, bite and crank.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _q = new THREE.Quaternion(), _wq = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _d = V();

function pixelate(tex) {
  if (!tex || !tex.image) return null;
  const S = 96, c = document.createElement('canvas'); c.width = c.height = S;
  c.getContext('2d').drawImage(tex.image, 0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.flipY = tex.flipY; t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}

// rotation that takes the x axis to a and the y axis to b (made perpendicular to a)
function frameQ(a, b) {
  const x = a.clone().normalize(), y = b.clone().sub(x.clone().multiplyScalar(b.dot(x))).normalize(), z = new THREE.Vector3().crossVectors(x, y);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}
const pixelCache = new Map();
function flatToPixel(old) {
  const c = (old.color || new THREE.Color('#ffffff')).clone().multiplyScalar(1.25);
  const key = c.getHexString();
  if (!pixelCache.has(key)) {
    const S = 16, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = 0.88 + ((x * 7 + y * 13) % 5) * 0.035 + (Math.random() - 0.5) * 0.06; g.fillStyle = `rgb(${255 * v | 0},${255 * v | 0},${255 * v | 0})`; g.fillRect(x, y, 1, 1); }
    const t = new THREE.CanvasTexture(cv); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    pixelCache.set(key, t);
  }
  return new THREE.MeshLambertMaterial({ map: pixelCache.get(key), color: c, flatShading: true });
}

// Rotate `bone` (in world space) so the direction to `child` points along `dir`.
function pointBone(bone, child, dir) {
  _a.setFromMatrixPosition(bone.matrixWorld);
  if (child.parent === bone) _b.copy(child.position).applyMatrix4(bone.matrixWorld);
  else child.getWorldPosition(_b); // e.g. feet that hang off the root in IK rigs
  _d.subVectors(_b, _a).normalize();
  _q.setFromUnitVectors(_d, dir.clone().normalize());
  bone.getWorldQuaternion(_wq);
  bone.parent.getWorldQuaternion(_pq);
  bone.quaternion.copy(_pq.invert().multiply(_q.multiply(_wq)));
  bone.updateMatrixWorld(true);
}

export const SEAT = V(0.12, 1.0, 14.22); // hips position: on the dock's far edge

export async function loadCharacter(scene, file = 'models/Woman_Adventurer.glb') {
  const gltf = await new GLTFLoader().loadAsync(file);
  const root = gltf.scene;
  root.traverse((o) => {
    if (o.isMesh) {
      const old = o.material;
      o.material = old.map ? new THREE.MeshLambertMaterial({ map: pixelate(old.map) }) : flatToPixel(old);
      o.frustumCulled = false;
    }
  });
  const B = {};
  root.traverse((o) => { if (o.isBone) B[o.name.replace(/^mixamorig:?/, '')] = o; });
  // scale to ~1.72 m and face the lake (-z)
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  root.scale.setScalar(1.72 / (box.max.y - box.min.y));
  const holder = new THREE.Group(); holder.add(root); scene.add(holder);
  holder.updateMatrixWorld(true);
  if (B.LeftToeBase) { const foot = B.LeftFoot.getWorldPosition(V()), toe = B.LeftToeBase.getWorldPosition(V()); root.rotation.y = Math.PI - Math.atan2(toe.x - foot.x, toe.z - foot.z); }
  else root.rotation.y = Math.PI; // these models face +z
  holder.updateMatrixWorld(true);
  // put the hips on the seat
  const hips = B.Hips.getWorldPosition(V());
  holder.position.add(SEAT.clone().sub(hips));
  holder.updateMatrixWorld(true);

  const rest = new Map(); root.traverse((o) => { if (o.isBone) rest.set(o, o.quaternion.clone()); });
  // Some rigs (the Quaternius kit) keep the feet under the root, moved by IK. For those we carry
  // each foot along at the end of its shin ourselves.
  const looseFeet = {};
  for (const sd of ['Left', 'Right']) {
    const leg = B[sd + 'Leg'], foot = B[sd + 'Foot'];
    if (!leg || !foot || foot.parent === leg) continue;
    const lp = leg.getWorldPosition(V()), fp = foot.getWorldPosition(V());
    looseFeet[sd] = { len: lp.distanceTo(fp), restDir: fp.clone().sub(lp).normalize(), restQ: foot.getWorldQuaternion(new THREE.Quaternion()) };
  }
  function placeFoot(sd) {
    const lf = looseFeet[sd]; if (!lf) return;
    const leg = B[sd + 'Leg'], foot = B[sd + 'Foot'];
    const lp = leg.getWorldPosition(V()), dir = V(0, -1, 0).applyQuaternion(leg.getWorldQuaternion(new THREE.Quaternion()));
    // the shin's direction now = rest direction turned by how much the leg bone turned since rest
    const turn = leg.getWorldQuaternion(new THREE.Quaternion()).multiply(legRest[sd].clone().invert());
    const nd = lf.restDir.clone().applyQuaternion(turn);
    const target = lp.addScaledVector(nd, lf.len);
    foot.parent.updateMatrixWorld(true);
    foot.position.copy(foot.parent.worldToLocal(target.clone()));
    const wq = turn.multiply(lf.restQ);
    foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wq));
    foot.updateMatrixWorld(true);
  }
  // point a shin whose foot hangs off the root: work out the shin's current direction from the leg bone's own turn
  function pointShin(sd, dir) {
    const lf = looseFeet[sd], leg = B[sd + 'Leg'];
    const turn = leg.getWorldQuaternion(new THREE.Quaternion()).multiply(legRest[sd].clone().invert());
    const cur = lf.restDir.clone().applyQuaternion(turn);
    const q = new THREE.Quaternion().setFromUnitVectors(cur, dir.clone().normalize());
    const wq = q.multiply(leg.getWorldQuaternion(new THREE.Quaternion()));
    leg.quaternion.copy(leg.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wq));
    leg.updateMatrixWorld(true);
  }
  const legRest = {}; for (const sd of ['Left', 'Right']) if (B[sd + 'Leg']) legRest[sd] = B[sd + 'Leg'].getWorldQuaternion(new THREE.Quaternion());
  const restPos = new Map(); root.traverse((o) => { if (o.isBone) restPos.set(o, o.position.clone()); });
  // Hands: measure each hand's own directions at rest (fingers point along fwd, index-to-pinky = side,
  // palm faces the hips), so we can turn it to grip the rod and curl the fingers into a fist.
  const hands = {};
  for (const sd of ['Left', 'Right']) {
    const S = sd[0], hand = B[sd + 'Hand'], tip = (f) => B[f + '4' + S];
    if (!hand || !tip('Index') || !tip('Pinky') || !tip('Middle')) continue;
    const hp = hand.getWorldPosition(V()), qi = hand.getWorldQuaternion(new THREE.Quaternion()).invert();
    const fwd = tip('Middle').getWorldPosition(V()).sub(hp).normalize();
    const side = tip('Index').getWorldPosition(V()).sub(tip('Pinky').getWorldPosition(V())).normalize();
    const hips = B.Hips.getWorldPosition(V()), palm = V(hips.x - hp.x, 0, hips.z - hp.z).normalize();
    const chain = (f, n) => Array.from({ length: n }, (_, i) => B[f + (i + 1) + S]).filter(Boolean);
    hands[sd] = {
      restQ: frameQ(fwd.clone().applyQuaternion(qi), side.clone().applyQuaternion(qi)),
      palmL: palm.applyQuaternion(qi),
      fingers: ['Index', 'Middle', 'Ring', 'Pinky'].map((f) => chain(f, 3)),
      thumb: chain('Thumb', 3),
    };
  }
  function rotateWorld(bone, axis, angle) {
    const wq = new THREE.Quaternion().setFromAxisAngle(axis, angle).multiply(bone.getWorldQuaternion(new THREE.Quaternion()));
    bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wq));
    bone.updateMatrixWorld(true);
  }
  // fingers point at the rod (f), thumb along the rod towards the tip (rodDir), then curl into a fist
  function grip(sd, f, rodDir) {
    const h = hands[sd]; if (!h) return;
    const hand = B[sd + 'Hand'];
    const wq = frameQ(f, rodDir).multiply(h.restQ.clone().invert());
    hand.quaternion.copy(hand.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wq));
    hand.updateMatrixWorld(true);
    const palm = h.palmL.clone().applyQuaternion(wq);
    const axis = V().crossVectors(f, palm).normalize();
    const bends = [1.0, 1.15, 0.8];
    for (const ch of h.fingers) ch.forEach((b, i) => rotateWorld(b, axis, bends[i]));
    h.thumb.forEach((b, i) => rotateWorld(b, axis, i ? 0.35 : 0.2));
  }
  const len = (p, c) => B[p].getWorldPosition(V()).distanceTo(B[c].getWorldPosition(V()));
  const armLen = { R: [len('RightArm', 'RightForeArm'), len('RightForeArm', 'RightHand')], L: [len('LeftArm', 'LeftForeArm'), len('LeftForeArm', 'LeftHand')] };

  function armIK(side, target, pole) {
    const up = B[side + 'Arm'], fore = B[side + 'ForeArm'], hand = B[side + 'Hand'];
    const [la, lb] = armLen[side[0]];
    const S = up.getWorldPosition(V());
    const toT = target.clone().sub(S);
    const d = Math.min(toT.length(), (la + lb) * 0.98), u = toT.normalize();
    const x = (la * la - lb * lb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, la * la - x * x));
    const p = pole.clone().sub(u.clone().multiplyScalar(pole.dot(u))).normalize();
    const E = S.clone().addScaledVector(u, x).addScaledVector(p, h);
    const T = S.clone().addScaledVector(u, d);
    pointBone(up, fore, E.clone().sub(S));
    pointBone(fore, hand, T.sub(E));
  }

  // s: {t, rightHand, leftHand, look (world point), lean, kick, crankPhase, crank}
  function update(s) {
    for (const [b, q] of rest) b.quaternion.copy(q);
    for (const [b, p] of restPos) b.position.copy(p);
    root.updateMatrixWorld(true);
    const t = s.t, breathe = Math.sin(t * 1.6) * 0.015;
    // back and head
    const lean = -0.1 - (s.lean || 0);
    pointBone(B.Spine, B.Spine1, V(0, 1, lean * 0.6));
    pointBone(B.Spine1, B.Spine2, V(0, 1, lean + breathe));
    pointBone(B.Spine2, B.Neck, V(0, 1, lean * 1.2 + breathe));
    const neck = B.Neck.getWorldPosition(V());
    const look = s.look ? s.look.clone().sub(neck).normalize() : V(0, -0.2, -1).normalize();
    pointBone(B.Neck, B.Head, V(0, 1, 0).lerp(look, 0.25));
    if (B.HeadTop_End) pointBone(B.Head, B.HeadTop_End, V(0, 1, 0).lerp(look, 0.45));
    // legs dangling over the edge, gently swinging
    const k = s.kick ?? 1;
    pointBone(B.LeftUpLeg, B.LeftLeg, V(-0.12, -0.12, -1));
    pointBone(B.RightUpLeg, B.RightLeg, V(0.12, -0.12, -1));
    const shinL = V(-0.03, -1, -0.12 - 0.22 * k * Math.sin(t * 1.15)), shinR = V(0.03, -1, -0.12 - 0.22 * k * Math.sin(t * 1.15 + 2.1));
    if (looseFeet.Left) pointShin('Left', shinL); else pointBone(B.LeftLeg, B.LeftFoot, shinL);
    if (looseFeet.Right) pointShin('Right', shinR); else pointBone(B.RightLeg, B.RightFoot, shinR);
    placeFoot('Left'); placeFoot('Right');
    if (B.LeftToeBase) { pointBone(B.LeftFoot, B.LeftToeBase, V(-0.05, -0.55, -1)); pointBone(B.RightFoot, B.RightToeBase, V(0.05, -0.55, -1)); }
    // arms hold the rod
    for (const [sd, target, pole] of [['Right', s.rightHand, V(0.7, -1, 0.35)], ['Left', s.leftHand, V(-0.7, -1, 0.2)]]) {
      const D = s.rodDir ? s.rodDir.clone().normalize() : null;
      if (!D || !hands[sd]) { armIK(sd, target, pole); continue; }
      const sh = B[sd + 'Arm'].getWorldPosition(V()), toSh = sh.sub(target);
      const off = toSh.sub(D.clone().multiplyScalar(toSh.dot(D))).normalize(); // from the rod towards the body, across the rod
      const wristT = target.clone().addScaledVector(off, 0.06);
      armIK(sd, wristT, pole);
      if (window.__handDbg) window.__handDbg[sd] = +B[sd + 'Hand'].getWorldPosition(V()).distanceTo(wristT).toFixed(3);
      grip(sd, off.clone().negate(), D);
    }
  }
  return { update, root: holder, bones: B };
}
