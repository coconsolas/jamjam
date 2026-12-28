import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { FLOOR } from './ball.js';
import { waxBall, squishy, slime, tanghulu, slangi, waxStar, blueSwitch, keycaps, redcaps, browncaps, pebbles, butter, spirals, pong, lighterGas } from './toys.js';
import { createSound } from './sound.js';
import { createMenu } from './menu.js';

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

const menu = createMenu($('bar'), calm);
let sound, muted = false;
const say = (name, ...args) => sound?.[name](...args);

// 장난감 바꾸기 ---------------------------------------------------------
const TOYS = { fresh: waxBall, squishy, slime, tanghulu, slangi, star: waxStar, blue: blueSwitch, keycaps, redcaps, browncaps, pebbles, butter, spirals, pong, lighter: lighterGas };   // 메뉴 버튼 id → 장난감
let toy, room, dropY = 0, dropV = 0, bounced = 0;
function take(id, drop = true) {         // 같은 버튼을 다시 누르면 새것이 나온다
  document.body.classList.remove('intro');
  for (const k of [...presses.keys()]) end(k);
  if (toy) { scene.remove(room); toy.dispose(); }
  room = new THREE.Group(); scene.add(room);
  for (const b of document.querySelectorAll('.call')) b.classList.remove('call');
  toy = TOYS[id](room, say, text => { hint.textContent = text; menu.reveal($(id)); $(id).classList.add('call'); });
  for (const k in TOYS) $(k).setAttribute('aria-pressed', k === id);
  $('name').textContent = toy.name; hint.textContent = toy.hint;
  bounced = 0; dropV = 0; dropY = drop && !calm ? 2.6 : 0; toy.lift(dropY); fit();
}

// 누르기와 돌리기 -------------------------------------------------------
const intro = () => document.body.classList.contains('intro');   // 첫 안내가 떠 있는 동안. 이때 화면을 누르면 볼이 바로 나온다
const presses = new Map(), caster = new THREE.Raycaster(), ndc = new THREE.Vector2();
function aim(x, y) {                     // 화면 좌표 → 카메라에서 나가는 선
  const b = stage.getBoundingClientRect();
  caster.setFromCamera(ndc.set((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2), camera);
  return caster.ray;
}
function begin(id, ray, x, y) { presses.set(id, { x, y, touch: toy.press(ray, x / innerWidth * 2 - 1) }); }
function end(id) { const p = presses.get(id); presses.delete(id); p?.touch?.end(); }
stage.addEventListener('pointerdown', e => { if (intro()) return take('fresh'); stage.setPointerCapture(e.pointerId); begin(e.pointerId, aim(e.clientX, e.clientY), e.clientX, e.clientY); });
stage.addEventListener('pointermove', e => {
  const p = presses.get(e.pointerId); if (!p) return;
  if (p.touch) p.touch.move(aim(e.clientX, e.clientY));
  else toy.turn((e.clientX - p.x) * .008, (e.clientY - p.y) * .008);
  p.x = e.clientX; p.y = e.clientY;
});
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(t, e => end(e.pointerId));
stage.addEventListener('contextmenu', e => e.preventDefault());
const ARROWS = { ArrowLeft: [-.18, 0], ArrowRight: [.18, 0], ArrowUp: [0, -.18], ArrowDown: [0, .18] };
stage.addEventListener('keydown', e => {
  if (ARROWS[e.key]) { toy.turn(...ARROWS[e.key]); e.preventDefault(); }
  if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { if (intro()) return take('fresh'); caster.set(camera.position, toy.at().sub(camera.position).normalize()); begin('key', caster.ray, innerWidth / 2, 0); }
  if (e.key === ' ') e.preventDefault();
});
stage.addEventListener('keyup', () => end('key'));
stage.addEventListener('blur', () => end('key'));

// 버튼 -----------------------------------------------------------------
let audio;
function wake() {                        // 브라우저는 첫 누르기 뒤에만 소리를 허락한다. 전화 등으로 끊긴 소리도 여기서 되살린다
  if (!audio) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {}   // 듣던 노래와 섞인다. 대신 아이폰 무음 모드에서는 소리가 나지 않는다
    audio = new AC(); sound = createSound(audio); sound.out.gain.value = muted ? 0 : 1;
  }
  if (audio.state !== 'running') audio.resume();
}
addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') wake(); }, true);   // 손가락은 뗄 때부터 허락된다
for (const t of ['pointerup', 'keydown']) addEventListener(t, wake, true);
for (const id in TOYS) $(id).addEventListener('click', () => take(id));
$('mute').addEventListener('click', () => {
  muted = !muted; if (sound) sound.out.gain.value = muted ? 0 : 1;
  $('mute').textContent = muted ? '소리 켜기' : '소리 끄기';
});

// 매 프레임 -------------------------------------------------------------
function fall(dt) {                      // 새 장난감이 툭 떨어진다
  if (!dropY && !dropV) return;
  dropV -= 16 * dt; dropY += dropV * dt;
  if (dropY <= 0) { dropY = 0; dropV = bounced++ < 2 ? -dropV * .3 : 0; if (bounced < 3) toy.land(bounced - 1); }
  toy.lift(dropY);
}
function frame(dt) { fall(dt); toy.step(dt); renderer.render(scene, camera); }
function fit() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  const { y, half, wide = 1, high = .3 } = toy.view, far = Math.max(half * 5.5, 5.4 * wide / camera.aspect);
  camera.position.set(0, y + .12 + far * high, far); camera.lookAt(0, y, 0); camera.updateProjectionMatrix();
}
// 첫 안내를 가운데에 잠시 띄웠다가, 사라지면 볼을 꺼낸다
const words = [$('name').textContent, hint.textContent];
take('fresh', false); room.visible = false; [$('name').textContent, hint.textContent] = words; document.body.classList.add('intro', 'read');
$('hint').parentElement.addEventListener('animationend', () => { if (intro()) take('fresh'); });
new ResizeObserver(fit).observe(stage);
let last = performance.now();
renderer.setAnimationLoop(now => { frame(Math.min(.033, (now - last) / 1000)); last = now; });
window.jamjam = { get toy() { return toy; }, take, get audio() { return audio; }, get sound() { return sound; }, renderer };   // 점검용
