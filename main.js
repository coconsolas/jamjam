import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { mergeVertices } from 'three/addons/BufferGeometryUtils.js';
import { Ball, CORE, FLOOR, WAX_OUT, lump } from './ball.js';
import { createSound } from './sound.js';

const $ = id => document.getElementById(id);
const stage = $('stage'), hint = $('hint'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer = new THREE.WebGLRenderer({ canvas: stage, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .1, 50);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
scene.environmentIntensity = .62;
const sun = new THREE.DirectionalLight('#fff3dc', 2.4);
sun.position.set(-3, 5.5, 3.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.normalBias = .02;
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 14 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: '#8a3a10', opacity: .34 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR; floor.receiveShadow = true;
scene.add(sun, floor);

const wax = new THREE.MeshPhysicalMaterial({ color: '#ffe3dc', roughness: .32, clearcoat: .8, clearcoatRoughness: .2, shadowSide: THREE.FrontSide, emissive: '#ff9c8e', emissiveIntensity: .07 });
const jam = new THREE.MeshPhysicalMaterial({ color: '#d30f3c', roughness: .3, clearcoat: .8, clearcoatRoughness: .18 });
const coreGeo = (g => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g); })(new THREE.IcosahedronGeometry(1, 26));
const dirs = Float32Array.from(coreGeo.attributes.position.array);
const core = new THREE.Mesh(coreGeo, jam); core.castShadow = core.receiveShadow = true; core.frustumCulled = false; scene.add(core);
// 조각 경계는 가는 실금으로 비친다. 첫 금이 가기 전까지는 이음새 없는 겉면을 대신 보여 준다.
const skin = new THREE.Mesh(coreGeo.clone(), wax); skin.castShadow = skin.receiveShadow = true; scene.add(skin);
{ const p = skin.geometry.attributes.position, d = new THREE.Vector3(), n = new THREE.Vector3(), normals = [];
  for (let i = 0; i < p.count; i++) { d.fromArray(dirs, i * 3); const r = WAX_OUT * lump(d, n); p.setXYZ(i, d.x * r, d.y * r, d.z * r); normals.push(n.x, n.y, n.z); }
  skin.geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)); }

let whole, ball, shell, sound, muted = false, dropY = 0, dropV = 0, bounced = 0;
const m4 = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();

function newBall() {
  if (shell) { scene.remove(shell); shell.dispose(); }
  presses.clear(); whole = true;
  ball = new Ball();
  const geos = ball.shards.map(s => s.geometry), sum = f => geos.reduce((a, g) => a + f(g), 0);
  shell = new THREE.BatchedMesh(geos.length, sum(g => g.attributes.position.count), sum(g => g.index.count), wax);
  shell.perObjectFrustumCulled = shell.sortObjects = shell.frustumCulled = false;
  shell.castShadow = shell.receiveShadow = true;
  ball.shards.forEach(s => { s.id = shell.addInstance(shell.addGeometry(s.geometry)); s.geometry.dispose(); });
  scene.add(shell);
  ball.quat.setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, 0));
  bounced = 0; dropV = 0; dropY = calm ? 0 : 2.6;
  $('fresh').classList.remove('call');
}

function shapeCore() {
  const p = coreGeo.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) {
    v.fromArray(dirs, i); const r = CORE + ball.radial(v);
    p[i] = v.x * r; p[i + 1] = v.y * r; p[i + 2] = v.z * r;
  }
  coreGeo.attributes.position.needsUpdate = true; coreGeo.computeVertexNormals();
}

// 누르기와 돌리기 -------------------------------------------------------
const presses = new Map(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hull = new THREE.Sphere(new THREE.Vector3(), 1);
function aim(x, y) {                     // 화면 좌표 → 볼 기준 방향. 볼 밖이면 null
  const b = stage.getBoundingClientRect();
  ray.setFromCamera(ndc.set((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2), camera);
  hull.center.copy(ball.pos);
  const hit = ray.ray.intersectSphere(hull, v);
  return hit && hit.sub(ball.pos).applyQuaternion(ball.quat.clone().invert()).normalize().clone();
}
function begin(id, dir, x, y) {
  presses.set(id, { x, y, dent: dir && ball.press(dir), side: x / innerWidth * 2 - 1 });
  if (dir && ball.bare) sound?.squish(x / innerWidth * 2 - 1);
}
function end(id) {
  const p = presses.get(id); if (!p) return;
  if (p.dent) { p.dent.held = false; if (ball.bare) sound?.release(p.side); }
  presses.delete(id);
}
function turn(dx, dy) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(dy, dx, 0));
  ball.quat.premultiply(q);
}
stage.addEventListener('pointerdown', e => { stage.setPointerCapture(e.pointerId); begin(e.pointerId, aim(e.clientX, e.clientY), e.clientX, e.clientY); });
stage.addEventListener('pointermove', e => {
  const p = presses.get(e.pointerId); if (!p) return;
  if (p.dent) { const d = aim(e.clientX, e.clientY); if (d) p.dent.dir.lerp(d, .5).normalize(); }
  else turn((e.clientX - p.x) * .008, (e.clientY - p.y) * .008);
  p.x = e.clientX; p.y = e.clientY;
});
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(t, e => end(e.pointerId));
stage.addEventListener('contextmenu', e => e.preventDefault());
const ARROWS = { ArrowLeft: [-.18, 0], ArrowRight: [.18, 0], ArrowUp: [0, -.18], ArrowDown: [0, .18] };
stage.addEventListener('keydown', e => {
  if (ARROWS[e.key]) { turn(...ARROWS[e.key]); e.preventDefault(); }
  if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { const b = stage.getBoundingClientRect(); begin('key', aim(b.left + b.width / 2, b.top + b.height * .5), innerWidth / 2, 0); }
  if (e.key === ' ') e.preventDefault();
});
stage.addEventListener('keyup', () => end('key'));
stage.addEventListener('blur', () => end('key'));

// 버튼 -----------------------------------------------------------------
let audio;
const wake = () => { if (audio && audio.state !== 'running') audio.resume(); };
for (const t of ['pointerup', 'keydown']) addEventListener(t, wake);   // 전화 등으로 끊긴 소리를 되살린다
$('start').addEventListener('click', () => {
  const AC = window.AudioContext || window.webkitAudioContext;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  if (AC) { audio = new AC(); wake(); sound = createSound(audio); }
  $('start').hidden = true; $('bar').hidden = false; newBall(); stage.focus({ preventScroll: true });
  hint.textContent = '볼을 꾹 눌러 깨뜨려 보세요. 빈 곳을 끌면 볼이 돌아가요.';
});
$('fresh').addEventListener('click', () => { newBall(); hint.textContent = '새 볼이에요. 꾹 눌러 보세요.'; });
$('mute').addEventListener('click', () => {
  muted = !muted; if (sound) sound.out.gain.value = muted ? 0 : 1;
  $('mute').textContent = muted ? '소리 켜기' : '소리 끄기';
});

// 손가락으로는 브라우저가 알아서 밀어 준다. 마우스로 끌 때만 직접 민다.
const bar = $('bar'); let drag = null;
bar.addEventListener('pointerdown', e => { drag = e.pointerType === 'mouse' && e.button === 0 ? { x: e.clientX, from: bar.scrollLeft, moved: false } : null; });
addEventListener('pointermove', e => {
  if (!drag || !e.buttons) return;
  if (Math.abs(e.clientX - drag.x) > 5) drag.moved = true;
  if (drag.moved) bar.scrollLeft = drag.from - (e.clientX - drag.x);
});
bar.addEventListener('click', e => { if (drag?.moved) e.stopPropagation(); drag = null; }, true);   // 끌다가 놓은 버튼은 눌린 것이 아니다

// 매 프레임 -------------------------------------------------------------
function hear() {
  let cracks = 0, lands = 0;             // 한 프레임에 몰리면 찢어지므로 몇 개만 울린다
  for (const e of ball.events) {
    if (e.type === 'crack') whole = false;
    if (e.type === 'crack' && cracks++ < 4) sound?.crack(e.size, e.x);
    if (e.type === 'fall' && cracks++ < 4) sound?.crack(.6, e.x);
    if (e.type === 'land' && lands++ < 3) sound?.land(e.speed, e.x);
    if (e.type === 'bare') { hint.textContent = '다 깨졌어요. 말랑한 속도 눌러 보세요.'; $('fresh').classList.add('call'); }
  }
  ball.events.length = 0;
}
function fall(dt) {                      // 새 볼이 툭 떨어진다
  if (!dropY && !dropV) return;
  dropV -= 16 * dt; dropY += dropV * dt;
  if (dropY <= 0) { dropY = 0; dropV = bounced++ < 2 ? -dropV * .3 : 0; if (bounced < 3) sound?.thud(); }
  ball.pos.y = dropY;
}
function frame(dt) {
  fall(dt); ball.step(dt); hear(); shapeCore();
  skin.visible = whole; shell.visible = !whole;
  for (const o of [core, skin]) { o.position.copy(ball.pos); o.quaternion.copy(ball.quat); }
  for (const s of ball.shards) shell.setMatrixAt(s.id, m4.compose(s.pos, s.quat, one));
  renderer.render(scene, camera);
}
function fit() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  const far = Math.max(6.6, 5.4 / camera.aspect);
  camera.position.set(0, far * .3, far); camera.lookAt(0, -.12, 0); camera.updateProjectionMatrix();
}
new ResizeObserver(fit).observe(stage);
fit(); newBall(); dropY = 0;
let last = performance.now();
renderer.setAnimationLoop(now => { frame(Math.min(.033, (now - last) / 1000)); last = now; });
window.jamjam = { get ball() { return ball; }, get audio() { return audio; }, renderer };   // 점검용
