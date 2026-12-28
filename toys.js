// 장난감 열다섯 가지. 모두 같은 약속을 지킨다:
// name, hint, view{y, half, wide, high} 볼 높이와 필요한 반높이, 너비(왁뿌볼이 1), 내려다보는 정도, press(ray, x) → 손짓{move, end} 또는 null,
// turn(dx, dy), at() 키보드로 누를 자리, lift(y) 떨어지는 동안의 높이, land(n), step(dt), dispose()
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { Ball, Soft, WAX, FLOOR } from './ball.js';
import { Slime } from './slime.js';
import { Slangi } from './slangi.js';

const { Vector3, Quaternion, Matrix4, Mesh, Color } = THREE;
const phys = o => new THREE.MeshPhysicalMaterial(o);
const MAT = {
  wax: phys({ color: '#ffe3dc', roughness: .32, clearcoat: .8, clearcoatRoughness: .2, shadowSide: THREE.FrontSide, emissive: '#ff9c8e', emissiveIntensity: .07 }),
  jam: phys({ color: '#d30f3c', roughness: .3, clearcoat: .8, clearcoatRoughness: .18 }),
  choco: phys({ color: '#5a2a18', roughness: .28, clearcoat: .7, clearcoatRoughness: .2 }),
  crust: phys({ color: '#9fe8cd', roughness: .82, shadowSide: THREE.FrontSide }),
  cream: phys({ color: '#fff6da', roughness: .3, clearcoat: .8, clearcoatRoughness: .2, shadowSide: THREE.FrontSide }),
  butter: phys({ color: '#ffe987', roughness: .35, clearcoat: .5, clearcoatRoughness: .3 }),
  rose: phys({ color: '#ffd3da', roughness: .3, clearcoat: .8, clearcoatRoughness: .2, shadowSide: THREE.FrontSide }),
  berryButter: phys({ color: '#ff8ba6', roughness: .35, clearcoat: .5, clearcoatRoughness: .3 }),
  violet: phys({ color: '#7a3cf0', roughness: .34, metalness: .25, clearcoat: .3 }),
  mint: phys({ color: '#12c4a8', roughness: .34, metalness: .25, clearcoat: .3 }),
  lacquer: phys({ color: '#241a4d', roughness: .12, clearcoat: 1, clearcoatRoughness: .04 }),
  gold: phys({ color: '#f0ad45', roughness: .24, metalness: .6 }),
  steel: phys({ color: '#cfd6de', roughness: .3, metalness: .55 }),
  shell: phys({ color: '#0fa3c4', roughness: .1, clearcoat: 1, transparent: true, opacity: .42 }),
  fluid: phys({ color: '#0a7fa8', roughness: .2 }),
  pig: phys({ vertexColors: true, roughness: .55, clearcoat: .25, clearcoatRoughness: .45, sheen: .6, sheenColor: '#ffd9e0', sheenRoughness: .5 }),
  dark: phys({ color: '#3a0f1c', roughness: .15, clearcoat: 1 }),
  slime: phys({ color: '#18a9e0', roughness: .12, clearcoat: 1, clearcoatRoughness: .05, emissive: '#0a86d8', emissiveIntensity: .22 }),
  bead: phys({ roughness: .35, clearcoat: .6 }),
  berry: phys({ vertexColors: true, roughness: .35, clearcoat: .5 }),
  seed: phys({ color: '#ffd774', roughness: .5 }),
  grape: phys({ color: '#8fb83a', roughness: .22, clearcoat: .7, emissive: '#7a9a20', emissiveIntensity: .15 }),
  orange: phys({ color: '#ff8412', roughness: .5, clearcoat: .3 }),
  black: phys({ color: '#24262e', roughness: .5, clearcoat: .2 }),
  blue: phys({ color: '#1d74e8', roughness: .3, clearcoat: .5 }),
  cap: phys({ color: '#fff3e2', roughness: .55, clearcoat: .15 }),
  red: phys({ color: '#e0274f', roughness: .5, clearcoat: .15 }),
  brown: phys({ color: '#8f5a36', roughness: .45, clearcoat: .3 }),
  caramel: phys({ color: '#e0935a', roughness: .5, clearcoat: .15 }),
  slate: phys({ color: '#2f4a63', roughness: .45, clearcoat: .3 }),
  white: phys({ color: '#f6f8ff', roughness: .4 }),
  metal: phys({ color: '#f0b95a', roughness: .25, metalness: 1 }),
  clear: phys({ color: '#f4f8ff', roughness: .06, transparent: true, opacity: .34, depthWrite: false, envMapIntensity: 1.4 }),
  wood: phys({ color: '#d9a25c', roughness: .7 }),
  gel: phys({ vertexColors: true, roughness: .1, clearcoat: 1, clearcoatRoughness: .04, transparent: true, opacity: .4 }),
  gelBack: phys({ vertexColors: true, roughness: .6, side: THREE.BackSide, emissive: '#8a4dff', emissiveIntensity: .3 }),
  sugar: phys({ color: '#fff4ea', roughness: .04, transparent: true, opacity: .05, depthWrite: false, envMapIntensity: 1.6 }),
};
const STONES = ['#7d8a96', '#d8d0c0', '#a9b0b3', '#5c6672', '#c49a86'].map(color => phys({ color, roughness: .32, clearcoat: .6, clearcoatRoughness: .25 }));   // 물에 젖은 조약돌
// 설탕, 슬랑이 겉, 청축 뚜껑, 라이터 통은 속이 비치지만 빛나는 자리는 또렷해야 유리처럼 보인다
MAT.sugar.onBeforeCompile = MAT.clear.onBeforeCompile = MAT.shell.onBeforeCompile = MAT.gel.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a = clamp(diffuseColor.a + max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b)) * 1.1, 0., 1.);\n#include <opaque_fragment>'); };

// 민트초코 껍질: 오돌토돌한 요철과 초콜릿 점. 조각이 떨어져도 무늬가 따라가도록 깨지기 전 자리(spot)로 그린다.
MAT.crust.onBeforeCompile = s => {
  s.vertexShader = 'attribute vec3 spot; varying vec3 vSpot;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = spot;');
  s.fragmentShader = `varying vec3 vSpot;
float hash(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float bumps(vec3 p) { return noise(p * 17.) * .035 + noise(p * 38. + 7.) * .012; }
` + s.fragmentShader
    .replace('#include <color_fragment>', '#include <color_fragment>\nfloat chip = smoothstep(.76, .8, noise(vSpot * 9. + 3.));\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .025, .012), chip);')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1), high = bumps(vSpot);
normal = normalize(abs(det) * normal + sign(det) * ((bumps(vSpot + dFdx(vSpot)) - high) * r1 + (bumps(vSpot + dFdy(vSpot)) - high) * r2));`);
};

// 3D프린터로 뽑은 물건의 가로 결
MAT.violet.onBeforeCompile = MAT.mint.onBeforeCompile = s => {
  s.vertexShader = 'varying float vLayer;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLayer = position.y;');
  s.fragmentShader = 'varying float vLayer;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(0., 1., 0., 0.)).xyz * sin(vLayer * 210.) * .22);');
};

const ico = detail => { const g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g); };
const v = new Vector3(), n = new Vector3(), m4 = new Matrix4(), ONE = new Vector3(1, 1, 1), Z = new Vector3(0, 0, 1);
const bump = (d, x, y, z, w) => Math.exp(-(1 - (d.x * x + d.y * y + d.z * z) / Math.hypot(x, y, z)) / w);
// 방향마다 반지름을 주는 함수 f로 모양을 만든다. 법선은 옆을 조금 재 보고 구한다.
const shaped = f => (d, normal) => {
  const r = f(d), u = new Vector3(Math.abs(d.x) < .9 ? 1 : 0, Math.abs(d.x) < .9 ? 0 : 1, 0).cross(d).normalize(), w = new Vector3().crossVectors(d, u), e = .01, p = new Vector3();
  const gu = (f(p.copy(d).addScaledVector(u, e).normalize()) - r) / e / r, gw = (f(p.copy(d).addScaledVector(w, e).normalize()) - r) / e / r;
  normal.copy(d).addScaledVector(u, -gu).addScaledVector(w, -gw).normalize();
  return r;
};

// 방향별 반지름(rest)에 눌린 자국을 더해 그리는 말랑한 겉모습
class Lump {
  constructor(soft, f, mat, detail, tint) {
    this.soft = soft; this.f = f;
    const g = ico(detail), p = g.attributes.position;
    this.dirs = Float32Array.from(p.array); this.rest = new Float32Array(p.count);
    const c = tint && new Float32Array(p.count * 3), col = new Color();
    for (let i = 0; i < p.count; i++) { v.fromArray(this.dirs, i * 3); this.rest[i] = f(v); if (tint) tint(v, col).toArray(c, i * 3); }
    if (tint) { g.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.tone = c.slice(); }
    this.mesh = new Mesh(g, mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.draw(true);
  }
  draw(force) {
    const busy = this.soft.dents.length > 0;
    if (!busy && !this.busy && !force) return; this.busy = busy;   // 가만히 있으면 다시 그리지 않는다
    const g = this.mesh.geometry, p = g.attributes.position.array, c = g.attributes.color?.array;
    for (let i = 0, k = 0; i < p.length; i += 3, k++) {
      v.fromArray(this.dirs, i); const push = this.soft.radial(v), r = this.rest[k] + push;
      if (c) { const s = 1 + 1.1 * Math.min(0, push); c[i] = this.tone[i] * (s + 1) / 2; c[i + 1] = this.tone[i + 1] * s; c[i + 2] = this.tone[i + 2] * s; }   // 움푹한 곳은 그늘진다
      p[i] = v.x * r; p[i + 1] = v.y * r; p[i + 2] = v.z * r;
    }
    g.attributes.position.needsUpdate = true; if (c) g.attributes.color.needsUpdate = true; g.computeVertexNormals();
  }
  spot(d, sink = 0) { return n.copy(d).multiplyScalar(this.f(d) + this.soft.radial(d) - sink); }   // 겉면 위의 점
}

// 껍질을 입힌 볼 하나: 속(Lump) + 조각들 + 깨지기 전의 이음새 없는 겉면
class Coated {
  constructor(parent, opts, { flesh, mat, tint, coat, size = 1, y = 0, detail = 26, exact = false }) {
    this.size = size; this.y = y; this.whole = true; this.exact = exact && new THREE.Raycaster();   // exact: 공이 아닌 모양은 겉면을 정확히 겨눈다
    this.root = new THREE.Group(); this.root.position.y = y; this.root.scale.setScalar(size); parent.add(this.root);
    this.ball = new Ball(opts);
    const o = this.ball.o;
    this.flesh = new Lump(this.ball, flesh, mat, detail, tint);
    const g = ico(detail), p = g.attributes.position, normals = [];
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const r = o.out * o.shape(v, n); p.setXYZ(i, v.x * r, v.y * r, v.z * r); normals.push(n.x, n.y, n.z); }
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    g.setAttribute('spot', g.attributes.position); this.flesh.mesh.geometry.boundingSphere = new THREE.Sphere(new Vector3(), 2);
    this.skin = new Mesh(g, coat);
    for (const s of this.ball.shards) {
      const a = Float32Array.from(s.geometry.attributes.position.array); for (let i = 0; i < a.length; i++) a[i] += s.dir.getComponent(i % 3) * s.mid;
      s.geometry.setAttribute('spot', new THREE.BufferAttribute(a, 3));
    }
    const geos = this.ball.shards.map(s => s.geometry), sum = f => geos.reduce((a, g) => a + f(g), 0);
    this.shell = new THREE.BatchedMesh(geos.length, sum(g => g.attributes.position.count), sum(g => g.index.count), coat);
    this.shell.perObjectFrustumCulled = this.shell.frustumCulled = false; this.shell.sortObjects = coat.transparent;
    this.shell.castShadow = this.shell.receiveShadow = this.skin.castShadow = this.skin.receiveShadow = !coat.transparent;
    this.ball.shards.forEach(s => { s.id = this.shell.addInstance(this.shell.addGeometry(s.geometry)); s.geometry.dispose(); });
    this.root.add(this.flesh.mesh, this.skin, this.shell);
  }
  hit(ray) {
    if (this.exact) {
      const m = this.flesh.mesh; m.updateWorldMatrix(true, false); this.exact.ray.copy(ray); const [h] = this.exact.intersectObject(m, false);
      return h && { far: h.distance, dir: m.worldToLocal(h.point).normalize() };
    }
    const c = new Vector3(0, this.y + this.ball.pos.y * this.size, 0), p = ray.intersectSphere(new THREE.Sphere(c, this.size), new Vector3());
    return p && { far: p.distanceTo(ray.origin), dir: p.sub(c).applyQuaternion(this.ball.quat.clone().invert()).normalize() };
  }
  step(dt) {
    const b = this.ball; b.step(dt);
    if (b.events.some(e => e.type === 'crack')) this.whole = false;
    this.skin.visible = this.whole; this.shell.visible = !this.whole;
    const w = 1 / Math.sqrt(b.squash);
    for (const o of [this.flesh.mesh, this.skin]) { o.position.copy(b.pos); o.quaternion.copy(b.quat); o.scale.set(w, b.squash, w); }
    this.flesh.draw();
    if (!this.whole) for (const s of b.shards) if (!s.done) { this.shell.setMatrixAt(s.id, m4.compose(s.pos, s.quat, ONE)); s.done = s.rest; }
  }
  dispose() { this.shell.dispose(); this.skin.geometry.dispose(); this.flesh.mesh.geometry.dispose(); }
}

// 한 프레임에 소리가 몰리면 찢어지므로 몇 개만 울린다
function ring(ball, crack, land, say) {
  let cracks = 0, lands = 0, bare = false;
  for (const e of ball.events) {
    if (e.type === 'crack' && cracks++ < 4) say(crack, e.size, e.x);
    if (e.type === 'fall' && cracks++ < 4) say(crack, .6, e.x);
    if (e.type === 'land' && lands++ < 3) say(land, e.speed, e.x);
    if (e.type === 'bare') bare = true;
  }
  ball.events.length = 0; return bare;
}
function touchBall(c, dir, x, say) {
  const dent = c.ball.press(dir), wet = c.ball.bare;
  if (wet) say('squish', x);
  return {
    move(ray) { const h = c.hit(ray); if (h) dent.dir.lerp(h.dir, .5).normalize(); },
    end() { dent.held = false; if (c.ball.bare) say('release', x); },
  };
}
const spin = (q, dx, dy) => q.premultiply(new Quaternion().setFromEuler(new THREE.Euler(dy, dx, 0)));

// 왁스 껍질을 깨는 장난감들이 함께 쓰는 부분
const wax = (c, say, done, name, crack) => ({
  name, hint: '볼을 꾹 눌러 깨뜨려 보세요. 빈 곳을 끌면 볼이 돌아가요.', view: { y: -.12, half: 1.2 },
  press(ray, x) { const h = c.hit(ray); return h && touchBall(c, h.dir, x, say); },
  turn: (dx, dy) => spin(c.ball.quat, dx, dy), at: () => new Vector3(0, c.ball.pos.y, 0),
  lift(y) { c.ball.pos.y = y; }, land() { say('thud'); },
  step(dt) { c.step(dt); if (ring(c.ball, crack, 'land', say)) done(`다 깨졌어요. 말랑한 속도 눌러 보세요. 메뉴에서 ${name}${name.endsWith('2') ? '를' : '을'} 누르면 새로 나와요.`); },
  dispose() { c.dispose(); }, parts: [c.ball],
});

export function waxBall(root, say, done) {
  const c = new Coated(root, {}, { flesh: () => WAX.core, mat: MAT.jam, coat: MAT.wax });
  c.ball.quat.setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, 0));
  return wax(c, say, done, '왁뿌볼', 'crack');
}

export function waxStar(root, say, done) {
  // 통통한 별. 거칠고 두꺼운 민트초코 껍질 속에 말랑한 초콜릿이 들었다.
  const star = d => ((Math.hypot(d.x, d.y) / (.81 + .19 * Math.cos(5 * Math.atan2(d.x, d.y)))) ** 2.4 + (Math.abs(d.z) / .64) ** 2.4) ** (-1 / 2.4);
  const c = new Coated(root, { count: 190, in: .9, core: .89, shape: shaped(star), sink: false }, { flesh: d => .89 * star(d), mat: MAT.choco, coat: MAT.crust, detail: 40, exact: true });
  const { ball } = c, toy = wax(c, say, done, '왁뿌볼2', 'crumble'), tips = Array.from({ length: 400 }, (_, i) => { const y = 1 - (2 * i + 1) / 400, r = Math.sqrt(1 - y * y), d = new Vector3(r * Math.cos(i * 2.39996), y, r * Math.sin(i * 2.39996)); return d.multiplyScalar(star(d)); });
  let high = 0, thick = 1;
  const seat = () => { let low = 0; for (const p of tips) low = Math.min(low, v.copy(p).applyQuaternion(ball.quat).y); ball.pos.y = high + FLOOR - low * thick; };   // 어떻게 돌려도 가장 낮은 끝이 바닥에 닿는다
  ball.quat.setFromEuler(new THREE.Euler(0, -.35, 0)); seat();
  return {
    ...toy, view: { y: -.2, half: 1.05, wide: .9 }, lift(y) { high = y; seat(); },
    step(dt) { if (ball.bare) thick += (ball.o.core - thick) * Math.min(1, dt * 5); seat(); toy.step(dt); },
  };
}

export function butter(root, say, done) {
  // 왁스를 입힌 버터 세 개를 쌓은 탑. 하나를 누르면 그 버터가 납작해지고 위에 얹힌 것도 따라 내려온다.
  const H = .4, stick = d => ((Math.abs(d.x) / .98) ** 6 + (Math.abs(d.y) / H) ** 6 + (Math.abs(d.z) / .5) ** 6) ** (-1 / 6);
  const list = [[MAT.butter, MAT.cream, .16], [MAT.berryButter, MAT.rose, -.12], [MAT.butter, MAT.cream, .1]].map(([mat, coat, yaw], i) => {
    const y = FLOOR + H + i * 2 * H, blocks = [{ r: 1.02, shape: stick, c: new Vector3() }, { r: 1.02, shape: stick, c: new Vector3() }];
    const c = new Coated(root, { count: 110, in: .94, core: .93, shape: shaped(stick), dent: .13, reach: [.05, 1.3], crackAt: [.06, .25], fallAt: [.5, .8], floor: FLOOR - y, sink: false, blocks },
      { flesh: d => .93 * stick(d), mat, coat, y, detail: 32, exact: true });
    spin(c.ball.quat, yaw, 0); return { c, y, ball: c.ball, blocks, q: 1, v: 0, thick: 1, held: 0 };
  });
  let high = 0, left = list.length, aim = 2;
  const seat = () => {
    let y = FLOOR;
    list.forEach((o, i) => { const h = H * o.thick * o.q; o.ball.pos.y = y + h - o.y + high * (1 + i * .25); o.ball.squash = o.q; y += 2 * h; });
    for (const o of list) list.filter(p => p !== o).forEach((p, k) => { o.blocks[k].c.y = p.y + p.ball.pos.y - o.y; });
  };
  seat();
  return {
    name: '버터스틱', hint: '버터를 하나씩 꾹 눌러 왁스를 깨 보세요. 옆으로 끌면 돌아가요.', view: { y: .12, half: 1.5, wide: 1.05 },
    press(ray, x) {
      const [best] = list.map(o => ({ o, h: o.c.hit(ray) })).filter(b => b.h).sort((a, b) => a.h.far - b.h.far); if (!best) return null;
      const { o, h } = best, touch = touchBall(o.c, h.dir, x, say); o.held++;
      return { move: touch.move, end() { o.held--; touch.end(); } };
    },
    turn(dx, dy) { for (const o of list) spin(o.ball.quat, dx, 0); if (!dx && dy) aim = Math.max(0, Math.min(2, aim - Math.sign(dy))); },   // 키보드 위아래는 누를 버터를 고른다
    at: () => new Vector3(0, list[aim].y + list[aim].ball.pos.y, 0),
    lift(y) { high = y; seat(); }, land(k) { say('thud'); for (const o of list) o.v = -2.4 / (k + 1); },
    step(dt) {
      for (const o of list) {
        const bare = o.ball.bare, goal = o.held ? (bare ? .66 : .9) : 1;
        o.v += ((goal - o.q) * (o.held ? 160 : 70) - o.v * 9) * dt; o.q = Math.max(.5, o.q + o.v * dt);   // 뗄 때는 느릿하게 부풀어 오른다
        if (bare) o.thick += (.93 - o.thick) * Math.min(1, dt * 5);
      }
      seat();
      for (const o of list) { o.c.step(dt); if (ring(o.ball, 'crack', 'land', say) && !--left) done('다 깨졌어요. 말랑한 버터도 꾹 눌러 보세요. 메뉴에서 버터스틱을 누르면 새로 나와요.'); }
    },
    dispose() { list.forEach(o => o.c.dispose()); }, parts: list.map(o => o.ball),
  };
}

// 앉아 있는 말랑한 덩어리의 손짓과 출렁임. low: 앉은 높이, on: 손짓마다 낼 소리
function plump(lump, low, step, on) {
  const { mesh: body, soft } = lump, caster = new THREE.Raycaster(); let wob = 0, wobV = 0, moved = 0;
  body.position.y = low; body.geometry.boundingSphere = new THREE.Sphere(new Vector3(), 2);
  const hit = ray => { body.updateMatrixWorld(); caster.ray.copy(ray); const h = caster.intersectObject(body, false)[0]; return h && body.worldToLocal(h.point).normalize(); };
  return {
    press(ray, x) {
      const d = hit(ray); if (!d) return null;
      const dent = soft.press(d); on.press(x);
      return {
        move(ray) { const to = hit(ray); if (!to) return; moved += to.distanceTo(dent.dir); dent.dir.lerp(to, .5).normalize(); if (moved > .22) { moved = 0; on.rub?.(x); } },
        end() { dent.held = false; on.end(x, dent.depth); },
      };
    },
    turn(dx) { body.rotation.y += dx; }, at: () => new Vector3(0, low, 0),
    lift(y) { body.position.y = low + y; }, land(k) { wobV = -3.2 / (k + 1); on.land(); },
    step(dt) {
      step(dt);
      wobV += (-wob * 190 - wobV * 9) * dt; wob += wobV * dt;          // 바닥에 닿으면 출렁인다
      body.scale.set(1 - wob * .5, 1 + wob, 1 - wob * .5);
      if (body.position.y <= low + .001) body.position.y = low + wob * .7;
    },
  };
}

export function squishy(root, say) {
  // 납작하게 앉은 아기 돼지. 귀와 코는 반지름을 부풀려 만든다.
  const base = d => 1 / Math.sqrt((d.x / 1.12) ** 2 + (d.y / (d.y > 0 ? .86 : .7)) ** 2 + (d.z / 1.02) ** 2);
  const f = d => base(d) + .24 * bump(d, .56, .8, .16, .016) + .24 * bump(d, -.56, .8, .16, .016) + .13 * Math.min(1, 1.5 * bump(d, 0, .1, 1, .022));
  const soft = new Soft({ depth: .46, back: [15, 11], wide: .16 });
  const pink = new Color('#ff9db0'), deep = new Color('#ff6f8d');
  const lump = new Lump(soft, f, MAT.pig, 34, (d, c) => c.copy(pink).lerp(deep, Math.min(1, .9 * bump(d, .62, -.02, .8, .012) + .9 * bump(d, -.62, -.02, .8, .012) + .75 * Math.min(1, 1.6 * bump(d, 0, .1, 1, .012)) + .7 * bump(d, .5, .72, .34, .008) + .7 * bump(d, -.5, .72, .34, .008))));
  const body = lump.mesh; root.add(body);
  const ball = new THREE.SphereGeometry(1, 20, 14), face = [[.34, .3, .9, .062, .075, .03], [-.34, .3, .9, .062, .075, .03], [.075, .105, 1, .026, .042, .02], [-.075, .105, 1, .026, .042, .02]].map(([x, y, z, a, b, c]) => {
    const m = new Mesh(ball, MAT.dark); m.scale.set(a, b, c); body.add(m); return { m, d: new Vector3(x, y, z).normalize() };
  });
  const rideFace = () => { for (const { m, d } of face) { m.position.copy(lump.spot(d, -.004)); m.quaternion.setFromUnitVectors(Z, d); } };
  rideFace();
  return {
    name: '말랑이', hint: '꾹 눌렀다 떼 보세요. 천천히 부풀어 돌아와요.', view: { y: -.12, half: 1.2 },
    ...plump(lump, FLOOR + .7, dt => { soft.spring(dt); lump.draw(); rideFace(); }, { press: x => say('puff', x), rub: x => say('rub', x), end: (x, depth) => say('sigh', x, depth), land: () => say('puff', 0) }),
    dispose() { body.geometry.dispose(); ball.dispose(); }, soft,
  };
}

export function slangi(root, say) {
  // 통통한 하트. 하트 곡면의 식을 방향마다 풀어 반지름을 얻고, 바닥에 앉도록 아래를 눌러 편다.
  const heart = d => {
    const A = d.x * d.x + d.y * d.y + 1.6 * d.z * d.z, B = (d.x * d.x + .11 * d.z * d.z) * d.y ** 3;
    let lo = .3, hi = 1.6;
    for (let i = 0; i < 18; i++) { const r = (lo + hi) / 2; if ((A * r * r - 1) ** 3 < B * r ** 5) lo = r; else hi = r; }
    return d.y < 0 ? (lo ** -8 + (-d.y / .78) ** 8) ** -.125 : lo;
  };
  const soft = new Slangi(heart), lump = new Lump(soft, heart, MAT.gel, 32, (d, c) => c.set('#a86bff')), body = lump.mesh;
  const back = new Mesh(body.geometry, MAT.gelBack); back.frustumCulled = false;
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), MAT.bead, soft.size.length);
  const colors = ['#ffffff', '#ff7ab8', '#8dffd0', '#7fe3ff'].map(c => new Color(c)); soft.size.forEach((_, i) => beads.setColorAt(i, colors[i % 4]));
  beads.frustumCulled = false; body.add(back, beads); root.add(body);
  const lay = () => { soft.size.forEach((r, i) => beads.setMatrixAt(i, m4.makeScale(r, r, r).setPosition(soft.at[i * 3], soft.at[i * 3 + 1], soft.at[i * 3 + 2]))); beads.instanceMatrix.needsUpdate = true; };
  lay();
  let side = 0, wait = 0;
  return {
    name: '슬랑이', hint: '꾹 누른 채 문질러 보세요. 속에 든 알갱이가 사각거려요.', view: { y: -.02, half: 1.3 },
    ...plump(lump, FLOOR + .78, dt => {
      soft.step(dt); lump.draw(); if (!soft.still) lay();
      if ((wait += dt) < .06) return;
      const speed = soft.stir / wait; soft.stir = wait = 0;
      if (speed > (soft.dents.some(n => n.held) ? 13 : 26)) say('crunch', side, Math.min(1, speed / 45));   // 알갱이가 빠르게 밀릴 때만 사각거린다. 손을 떼면 금방 잦아든다
    }, { press: x => { side = x; say('goo', x, .45); say('crunch', x, .35); }, end: x => say('goo', x, .2), land: () => { say('goo', 0, .5); say('crunch', 0, .8); } }),
    dispose() { body.geometry.dispose(); beads.geometry.dispose(); beads.dispose(); }, soft,
  };
}

export function slime(root, say) {
  const g = ico(30), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), lobe = 1 + .07 * Math.sin(3 * a + .6) + .045 * Math.sin(5 * a + 2);
    p.setXYZ(i, v.x * 1.16 * lobe, FLOOR + .17 + (v.y > 0 ? v.y * .72 : v.y * .165), v.z * 1.05 * lobe);
  }
  g.computeVertexNormals(); g.boundingSphere = new THREE.Sphere(new Vector3(), 5);
  const rest = Float32Array.from(p.array), goo = new Slime(rest, g.index.array);
  const body = new Mesh(g, MAT.slime); body.castShadow = body.receiveShadow = true; body.frustumCulled = false; root.add(body);
  // 겉에 박힌 알갱이. 슬라임을 따라 움직인다.
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(.036, 12, 8), MAT.bead, 90), stuck = [];
  while (stuck.length < beads.count) { const i = Math.floor(Math.random() * p.count); if (rest[i * 3 + 1] > FLOOR + .2) stuck.push(i); }
  const colors = ['#ffffff', '#ff5c86', '#ffe14d'].map(c => new Color(c)); stuck.forEach((_, k) => beads.setColorAt(k, colors[k % 3]));
  beads.castShadow = true; beads.frustumCulled = false; body.add(beads);
  function draw() {
    const a = p.array; for (let i = 0; i < a.length; i++) a[i] = rest[i] + goo.off[i];
    p.needsUpdate = true; g.computeVertexNormals(); const nn = g.attributes.normal;
    stuck.forEach((i, k) => beads.setMatrixAt(k, m4.makeTranslation(a[i * 3] - nn.getX(i) * .008, a[i * 3 + 1] - nn.getY(i) * .008, a[i * 3 + 2] - nn.getZ(i) * .008)));
    beads.instanceMatrix.needsUpdate = true;
  }
  draw();
  const caster = new THREE.Raycaster(); let wob = 0, wobV = 0, asleep = false;
  return {
    name: '슬라임', hint: '누른 채로 끌어서 쭉 늘려 보세요.', view: { y: -.3, half: 1.2 },
    press(ray, x) {
      body.updateMatrixWorld(); caster.ray.copy(ray); const h = caster.intersectObject(body, false)[0]; if (!h) return null;
      const start = body.worldToLocal(h.point.clone()), plane = new THREE.Plane().setFromNormalAndCoplanarPoint(ray.direction.clone().negate(), h.point);
      const push = body.worldToLocal(h.point.clone().addScaledVector(ray.direction, .3)).sub(start), hold = goo.grab(h.face.a, push.toArray());
      let last = start.clone(), run = 0; say('goo', x, 1);
      return {
        move(ray) {
          if (hold.torn) return;
          const q = ray.intersectPlane(plane, new Vector3()); if (!q) return; body.worldToLocal(q);
          run += q.distanceTo(last); last.copy(q);
          if (run > .16) { say('stick', x, run); run = 0; }
          q.sub(start); if (goo.pull(hold, push.clone().multiplyScalar(Math.max(0, 1 - q.length() * 2)).add(q).toArray())) say('snap', x);
        },
        end() { if (!hold.torn) { goo.free(hold); say('goo', x, .5); } },
      };
    },
    turn(dx) { body.rotation.y += dx; }, at: () => new Vector3(0, -.6, 0),
    lift(y) { body.position.y = y; }, land(k) { wobV = -4 / (k + 1); say('goo', 0, 1); },
    step(dt) {
      goo.step(dt); if (!goo.still || !asleep) draw(); asleep = goo.still;
      wobV += (-wob * 120 - wobV * 7) * dt; wob += wobV * dt;
      body.scale.set(1 - wob * .4, 1 + wob, 1 - wob * .4); if (body.position.y < .001) body.position.y = wob;   // 바닥(-1)을 붙잡은 채 눌린다
    },
    dispose() { g.dispose(); beads.geometry.dispose(); beads.dispose(); }, goo,
  };
}

export function tanghulu(root, say, done) {
  const R = .45, list = [
    // 위에서부터 딸기, 샤인머스캣, 귤. coat는 설탕 껍질, flesh는 과일 모양
    { y: 1.28, mat: MAT.berry, coat: d => 1 - .17 * d.y ** 2 * (d.y > 0 ? 0 : 1) + .16 * bump(d, 0, 1, 0, .12) - .1 * Math.max(0, d.y) * (1 - d.y), tint: (d, c) => c.set('#e0132f').lerp(new Color('#ffb59a'), Math.max(0, -d.y - .72) * 2.2) },
    { y: .42, mat: MAT.grape, coat: d => 1 / Math.sqrt((d.x / .97) ** 2 + (d.y / 1.03) ** 2 + (d.z / .97) ** 2) },
    { y: -.42, mat: MAT.orange, coat: d => 1 / Math.sqrt(d.x ** 2 + (d.y / .92) ** 2 + d.z ** 2), ribs: d => .07 * (1 - Math.sqrt(Math.abs(Math.sin(4.5 * Math.atan2(d.z, d.x))))) * Math.sqrt(Math.max(0, 1 - d.y * d.y)) },
  ];
  const fruits = list.map(({ y, mat, coat, tint, ribs }) => new Coated(root, {
    count: 64, out: 1.02, in: .965, core: .955, shape: shaped(coat), dent: .05, reach: [.3, 9], bareAt: .2, crackAt: [.06, .2], fallAt: [.4, .8],
    floor: (FLOOR - y) / R, gravity: 9 / R, sink: false, blocks: list.filter(o => o.y !== y).map(o => ({ c: new Vector3(0, (o.y - y) / R, 0), r: 1.04 })),
  }, { flesh: d => .955 * coat(d) - (ribs ? ribs(d) : 0), mat, tint, coat: MAT.sugar, size: R, y, detail: 20 }));
  const berry = fruits[0], N = 80, seeds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), MAT.seed, N), small = new Vector3(.026, .045, .014);
  const spots = Array.from({ length: N }, (_, i) => { const y = .93 - 1.55 * i / N, r = Math.sqrt(1 - y * y), a = i * 2.39996; return new Vector3(r * Math.cos(a), y, r * Math.sin(a)); });
  berry.flesh.mesh.add(seeds);
  const plant = () => { spots.forEach((d, i) => seeds.setMatrixAt(i, m4.compose(berry.flesh.spot(d, .002), new Quaternion().setFromUnitVectors(Z, d), small))); seeds.instanceMatrix.needsUpdate = true; };
  plant();
  const wood = new THREE.CylinderGeometry(.036, .036, 3.0, 14), tip = new THREE.ConeGeometry(.036, .16, 14), stick = new THREE.Group();
  for (const [g, y] of [[wood, .45], [tip, 2.03]]) { const m = new Mesh(g, MAT.wood); m.position.y = y; m.castShadow = true; stick.add(m); }
  root.add(stick);
  let left = fruits.length, aim = 1;
  return {
    name: '탕후루', hint: '과일을 하나씩 꾹 눌러 설탕을 깨 보세요. 옆으로 끌면 돌아가요.', view: { y: .55, half: 1.72, wide: .7 },
    press(ray, x) {
      const [best] = fruits.map(c => ({ c, h: c.hit(ray) })).filter(o => o.h).sort((a, b) => a.h.far - b.h.far);
      return best ? touchBall(best.c, best.h.dir, x, say) : null;
    },
    turn(dx, dy) {                        // 꼬치는 옆으로만 돈다. 키보드 위아래는 누를 과일을 고른다
      for (const c of fruits) spin(c.ball.quat, dx, 0);
      if (!dx && dy) aim = Math.max(0, Math.min(2, aim + Math.sign(dy)));
    },
    at: () => new Vector3(0, list[aim].y, 0),
    lift(y) { stick.position.y = y; for (const c of fruits) c.ball.pos.y = y / R; }, land() { say('thud'); },
    step(dt) {
      for (const c of fruits) { c.step(dt); if (ring(c.ball, 'glass', 'chip', say) && !--left) done('다 깨졌어요. 메뉴에서 탕후루를 누르면 새로 나와요.'); }
      if (berry.flesh.busy || berry.ball.dents.length) plant();
    },
    dispose() { fruits.forEach(c => c.dispose()); for (const g of [wood, tip, seeds.geometry]) g.dispose(); seeds.dispose(); }, parts: fruits.map(c => c.ball),
  };
}

// 축이 눌리는 규칙. 톡 쳐도 끝까지 눌린다.
// slow: 반쯤에서 걸리는 정도(20이면 안 걸린다), down, up: 그 자리를 지날 때와 되돌아올 때의 소리, end: 끝에 닿는 소리와 세기
const SWITCH = {
  blue: { slow: 9, down: 'click', up: 'unclick', end: ['bottom', 1] },   // 청축: 안쪽 부품이 툭 떨어지며 딸깍
  brown: { slow: 11, down: 'bump', end: ['thock', 1.15] },   // 갈축: 살짝 걸리기만 한다
  red: { slow: 20, end: ['muffle', 1] },   // 적축: 걸림 없이 곧장 내려간다
  pebble: { slow: 20, end: ['pebble', 1] },   // 조약돌 축: 걸림 없이 내려가 돌끼리 부딪듯 '도각'
};
class Stroke {
  constructor(say, kind = SWITCH.blue, loud = 1) { this.say = say; this.kind = kind; this.loud = loud; this.t = this.slid = this.held = this.x = 0; this.full = true; this.snapped = false; }   // t: 눌린 정도 0~1
  hold(x) { this.held++; this.full = false; this.x = x; }
  free() { this.held--; }
  step(dt) {
    const { say, x, t: was, kind } = this, [end, force] = kind.end;
    if (this.held || !this.full) this.t = Math.min(1, was + dt * (was > .34 && was < .5 ? kind.slow : 20));
    else this.t = Math.max(0, was - dt * 14);
    if (!this.snapped && this.t >= .5) { this.snapped = true; if (kind.down) say(kind.down, x); }
    if (was < 1 && this.t === 1) { this.full = true; say(end, x, force * this.loud); }
    if (this.snapped && this.t < .35) { this.snapped = false; if (kind.up) say(kind.up, x); }
    if (was > 0 && this.t === 0) say(end, x, .35);
    this.slid += ((this.snapped ? 1 : 0) - this.slid) * (1 - Math.exp(-dt * 70));
  }
}
const taper = (g, h, k) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const s = 1 - k * (p.getY(i) / h + .5); p.setX(i, p.getX(i) * s); p.setZ(i, p.getZ(i) * s); } return g; };   // 위로 갈수록 좁다

export function blueSwitch(root, say) {
  const TRAVEL = .36, body = new THREE.Group(), stem = new THREE.Group(), made = [], key = new Stroke(say); root.add(body); body.add(stem); body.rotation.y = .5;
  const box = (w, h, d, y, mat, to = body, r = .05) => {
    const g = new RoundedBoxGeometry(w, h, d, 3, r), m = new Mesh(g, mat); made.push(g);
    m.position.y = y; m.castShadow = m.receiveShadow = !mat.transparent; to.add(m); return m;
  };
  box(1.56, .66, 1.56, -.67, MAT.black, body, .08); box(1.76, .13, 1.76, -.32, MAT.black);
  const lid = box(1.5, .76, 1.5, .12, MAT.clear, body, .1); taper(lid.geometry, .76, .26); lid.castShadow = true;
  box(.78, .46, .6, .17, MAT.blue, stem); box(.56, .56, .19, .68, MAT.blue, stem, .035); box(.19, .56, .56, .68, MAT.blue, stem, .035);
  const jacket = box(.9, .17, .7, 0, MAT.white), leaf = box(.05, .5, .34, -.02, MAT.metal, body, .02); leaf.position.x = .54;
  const caster = new THREE.Raycaster();
  return {
    name: '청축', hint: '눌렀다 떼 보세요. 누를 때도 뗄 때도 딸깍해요.', view: { y: -.12, half: 1.05, wide: .95, high: .55 },
    press(ray, x) {
      body.updateMatrixWorld(); caster.ray.copy(ray); if (!caster.intersectObject(body, true).length) return null;
      key.hold(x); return { move() {}, end() { key.free(); } };
    },
    turn(dx) { body.rotation.y += dx; }, at: () => new Vector3(0, .5, 0),
    lift(y) { body.position.y = y; }, land(k) { say('bottom', 0, .9 / (k + 1)); },
    step(dt) { key.step(dt); stem.position.y = -key.t * TRAVEL; jacket.position.y = .02 - key.slid * .2; },
    dispose() { made.forEach(g => g.dispose()); },
  };
}

function pebble() {
  const g = ico(12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const r = ((Math.abs(v.x) / .216) ** 2.5 + (Math.abs(v.z) / .205) ** 2.5 + (Math.abs(v.y) / .15) ** 2.2) ** -.42 * (1 - .05 * (1 + Math.sin(3 * v.x + 2 * v.z + 1)));
    p.setXYZ(i, v.x * r, v.y * r, v.z * r);
  }
  g.computeVertexNormals(); return g;
}
const keyboard = (name, kind, base, accent, ink) => (root, say) => {
  // 같은 축 열 개에 키캡을 씌운 작은 키보드. ink(글자색)가 없으면 키캡이 글자 없는 조약돌이다. 키마다 따로 눌리고, 여러 손가락으로 함께 눌러도 된다.
  const GAP = .46, UP = -.415, TRAVEL = .11, body = new THREE.Group(); root.add(body);
  const geo = {
    case: new RoundedBoxGeometry(2.5, .28, 1.12, 4, .1), house: new RoundedBoxGeometry(.35, .14, .35, 2, .03), stem: new RoundedBoxGeometry(.16, .14, .16, 2, .02),
    cap: ink ? taper(new RoundedBoxGeometry(.43, .26, .43, 4, .055), .26, .24) : pebble(), mark: new THREE.PlaneGeometry(.2, .2).rotateX(-Math.PI / 2),
  };
  const add = (g, mat, x, y, z, to = body) => { const m = new Mesh(g, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const letter = (c, color) => {
    const e = document.createElement('canvas'), g = e.getContext('2d'); e.width = e.height = 128;
    g.font = '100px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(c, 64, 70);
    const map = new THREE.CanvasTexture(e); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
  };
  add(geo.case, base, 0, -.86, 0);
  const keys = [...'QWERTASDFG'].map((c, i) => {
    const x = (i % 5 - 2) * GAP, z = (i < 5 ? -.5 : .5) * GAP, odd = c === 'G', cap = add(geo.cap, !ink ? STONES[(i * 3 + (i > 4 ? 1 : 0)) % 5] : odd ? accent : MAT.cap, x, UP, z);
    add(geo.house, MAT.black, x, -.68, z); add(geo.stem, base, 0, -.14, 0, cap);
    if (!ink) cap.rotation.y = i * Math.PI / 2;   // 한 모양을 돌려 놓아 서로 달라 보인다
    const mark = ink && add(geo.mark, letter(c, odd ? '#fff3e2' : ink), 0, .1315, 0, cap); if (mark) mark.castShadow = mark.receiveShadow = false;
    return { cap, mark, stroke: new Stroke(say, kind, 1.3) };
  });
  const caster = new THREE.Raycaster(), caps = keys.map(k => k.cap); let aim = 2;
  const under = ray => { body.updateMatrixWorld(); caster.ray.copy(ray); const h = caster.intersectObjects(caps, false)[0]; return h && keys[caps.indexOf(h.object)]; };
  return {
    name, hint: '키를 하나씩 눌러 보세요. 누른 채 옆 키로 미끄러져도 돼요.', view: { y: -.75, half: .55, wide: .64, high: 1.6 },
    press(ray, x) {
      let key = under(ray); if (!key) return null;
      key.stroke.hold(x);
      return {
        move(ray) { const to = under(ray); if (!to || to === key) return; key.stroke.free(); key = to; key.stroke.hold(x); },
        end() { key.stroke.free(); },
      };
    },
    turn(dx, dy) { body.rotation.y += dx; if (!dx && dy) aim = (aim + Math.sign(dy) + 10) % 10; },   // 키보드 위아래는 누를 키를 고른다
    at: () => caps[aim].getWorldPosition(new Vector3()),
    lift(y) { body.position.y = y; }, land(k) { say(kind.end[0], 0, 1.2 / (k + 1)); },
    step(dt) { for (const { cap, stroke } of keys) { stroke.step(dt); cap.position.y = UP - stroke.t * TRAVEL; } },
    dispose() { for (const g of Object.values(geo)) g.dispose(); for (const { mark } of keys) if (mark) { mark.material.map.dispose(); mark.material.dispose(); } },
  };
};
export const keycaps = keyboard('키캡(청축)', SWITCH.blue, MAT.blue, MAT.red, '#1d4fa8');
export const redcaps = keyboard('키캡(적축)', SWITCH.red, MAT.red, MAT.black, '#b3163a');
export const browncaps = keyboard('키캡(갈축)', SWITCH.brown, MAT.brown, MAT.caramel, '#6b3c1f');
export const pebbles = keyboard('키캡(조약돌)', SWITCH.pebble, MAT.slate);

export function spirals(root, say) {
  // 나선 콘 두 개. 같은 나사산을 반 칸 어긋나게 나눠 써서, 올라간 만큼 돌기만 하면 어디서도 부딪히지 않고 서로 통과한다.
  const TALL = 1.7, WIDE = .74, TIP = .11, PITCH = 1.1, TOP = 1.3, body = new THREE.Group(); root.add(body);
  class Coil extends THREE.Curve {
    constructor(up, phase) { super(); this.up = up; this.phase = phase; }   // up: 뾰족한 끝이 위
    getPoint(t, p = new Vector3()) { const r = TIP + (WIDE - TIP) * (this.up ? 1 - t : t), a = t * TALL / PITCH * Math.PI * 2 + this.phase; return p.set(r * Math.cos(a), t * TALL, r * Math.sin(a)); }
  }
  const make = (up, phase, mat) => {
    const bits = [0, Math.PI].map(a => new THREE.TubeGeometry(new Coil(up, phase + a), 150, .068, 10));
    bits.push(new THREE.TorusGeometry(WIDE, .08, 12, 64).rotateX(Math.PI / 2).translate(0, up ? 0 : TALL, 0), new THREE.SphereGeometry(.17, 20, 14).translate(0, up ? TALL : 0, 0));
    const g = mergeGeometries(bits), mesh = new Mesh(g, mat); bits.forEach(b => b.dispose());
    mesh.castShadow = mesh.receiveShadow = true; body.add(mesh);
    const grip = new Mesh(new THREE.ConeGeometry(WIDE + .1, TALL + .2, 24).rotateX(up ? 0 : Math.PI).translate(0, TALL / 2, 0)); grip.visible = false; mesh.add(grip);   // 틈을 눌러도 잡힌다
    return { mesh, grip, z: 0, v: 0, goal: 0, held: 0 };
  };
  const two = [make(true, 0, MAT.violet), make(false, Math.PI / 2, MAT.mint)], base = FLOOR + .08, caster = new THREE.Raycaster();
  two[1].z = TOP;                        // 처음에는 위에서 돌며 내려온다
  const pose = () => { for (const o of two) { o.mesh.position.y = base + o.z; o.mesh.rotation.y = -o.z / PITCH * Math.PI * 2; } };
  let gone = 0, side = 0; pose();
  return {
    name: '용수철', hint: '하나를 잡고 위로 끌어 올렸다가 놓아 보세요. 빙글 돌며 서로 통과해요.', view: { y: .3, half: 1.6, wide: .95 },
    press(ray, x) {
      body.updateMatrixWorld(); caster.ray.copy(ray); const [h] = caster.intersectObjects(two.map(o => o.grip), false); if (!h) return null;
      const o = two.find(o => o.grip === h.object), plane = new THREE.Plane().setFromNormalAndCoplanarPoint(new Vector3(ray.direction.x, 0, ray.direction.z).normalize(), h.point), from = o.z;
      let moved = false; o.held++; o.goal = from; side = x;
      return {
        move(ray) { const q = ray.intersectPlane(plane, new Vector3()); if (!q) return; o.goal = Math.max(0, Math.min(TOP, from + q.y - h.point.y)); moved ||= Math.abs(q.y - h.point.y) > .05; },
        end() { o.held--; if (!moved) o.v = 3.4; },   // 톡 치면 튀어 올랐다 내려온다
      };
    },
    turn(dx, dy) { body.rotation.y += dx; if (!dx && dy < 0) two[1].v = 3.4; }, at: () => new Vector3(0, base + TALL * .8, 0),
    lift(y) { body.position.y = y; }, land(k) { say('bottom', 0, 1 / (k + 1)); },
    step(dt) {
      const was = two[1].z - two[0].z;
      for (const o of two) {
        if (o.held) { const z = o.z; o.z += (o.goal - o.z) * (1 - Math.exp(-dt * 26)); o.v = (o.z - z) / dt; continue; }
        if (!o.z && o.v <= 0) continue;
        o.v = Math.max(-2.8, Math.min(4, o.v - 7.5 * dt)); o.z = Math.min(TOP, o.z + o.v * dt);
        if (o.z <= 0) { if (o.v < -.5) say('bottom', side, Math.min(1, -o.v / 2.4)); o.z = 0; o.v = o.v < -1.2 ? -o.v * .22 : 0; }
      }
      pose();
      const slid = Math.abs(two[1].z - two[0].z - was); gone += slid;
      if (gone > .045) { gone = 0; say('ridge', side, Math.min(1, .3 + slid / dt / 4)); }   // 결을 하나 넘을 때마다 '드륵'
    },
    dispose() { for (const o of two) { o.mesh.geometry.dispose(); o.grip.geometry.dispose(); } }, two,
  };
}

// 라이터 불꽃과 불티. 겹친 물방울 세 개가 일렁인다.
class Flame {
  constructor(parent, x, y) {
    const clock = this.clock = { value: 0 }, line = Array.from({ length: 25 }, (_, i) => { const t = i / 24; return new THREE.Vector2(.19 * Math.sin(Math.PI * t ** .6) * (1 - t) ** .3 + 1e-4, t); });
    this.group = new THREE.Group(); this.group.position.set(x, y, 0); this.group.scale.setScalar(0); this.group.visible = false; parent.add(this.group);
    this.geo = new THREE.LatheGeometry(line, 20); this.lit = false; this.size = 0; this.bits = [];
    this.mats = [['#ff4a12', .9, 1, 1], ['#ffd21f', .95, .7, .72], ['#fffbe0', 1, .42, .45], ['#2f7bff', .55, .8, .2]].map(([color, opacity, w, h], i) => {
      const mat = new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, toneMapped: false }), m = new Mesh(this.geo, mat);
      mat.onBeforeCompile = s => { s.uniforms.clock = clock; s.vertexShader = 'uniform float clock;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat up = position.y * modelMatrix[1][1]; transformed.x += (sin(clock * 11. - up * 7.) * .06 + sin(clock * 5.3) * .05) * up * up * 1.6;'); };
      m.scale.set(w, h, w); m.position.y = .02 * i; m.renderOrder = i + 1; this.group.add(m); return mat;
    });
    this.light = new THREE.PointLight('#ff9a3c', 0, 5, 1.6); this.light.position.set(x, y + .35, .3); parent.add(this.light);
    this.dot = new THREE.SphereGeometry(.018, 6, 5); this.hot = new THREE.MeshBasicMaterial({ color: '#ff5a00', toneMapped: false }); this.sparks = new THREE.InstancedMesh(this.dot, this.hot, 14); this.sparks.frustumCulled = false; parent.add(this.sparks);
    this.from = new Vector3(x, y, .05); this.step(0);
  }
  spark(x = this.from.x) { this.bits = Array.from({ length: 14 }, () => ({ p: this.from.clone().setX(x), v: new Vector3((Math.random() - .5) * 2.6, .6 + Math.random() * 2, (Math.random() - .3) * 2), t: .18 + Math.random() * .3 })); }
  step(dt) {
    this.clock.value += dt; this.size += ((this.lit ? 1 : 0) - this.size) * (1 - Math.exp(-dt * (this.lit ? 14 : 22)));
    const s = this.size, t = this.clock.value; this.group.visible = s > .02;
    this.group.scale.set(s, s * (.78 + .05 * Math.sin(t * 17) + .04 * Math.sin(t * 7.1)), s); this.light.intensity = s * (3 + .5 * Math.sin(t * 13));
    for (let i = 0; i < 14; i++) { const b = this.bits[i]; if (b) { b.t -= dt; b.v.y -= 7 * dt; b.p.addScaledVector(b.v, dt); } const k = b && b.t > 0 ? Math.min(1, b.t * 8) : 0; this.sparks.setMatrixAt(i, m4.makeScale(k, k, k).setPosition(b ? b.p : v.set(0, 0, 0))); }
    this.sparks.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.geo.dispose(); this.dot.dispose(); this.hot.dispose(); this.mats.forEach(m => m.dispose()); this.sparks.dispose(); }
}
// 라이터 두 가지가 함께 쓰는 부분. build는 부품을 만들고 { down, up, step }을 돌려준다
const lighter = (name, hint, view, build) => (root, say) => {
  const body = new THREE.Group(), made = [], caster = new THREE.Raycaster(); root.add(body); body.rotation.y = -.35;
  const put = (g, mat, x, y, z = 0, to = body) => { const m = new Mesh(g, mat); made.push(g); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = !mat.transparent; to.add(m); return m; };
  const box = (w, h, d, r, ...rest) => put(new RoundedBoxGeometry(w, h, d, 4, r), ...rest);
  const wheel = (r, w, mat, x, y, z, to) => { const g = new THREE.CylinderGeometry(r, r, w, 28).toNonIndexed().rotateX(Math.PI / 2); g.computeVertexNormals(); return put(g, mat, x, y, z, to); };   // 각진 면이 톱니처럼 보인다
  const it = build(body, { put, box, wheel }, say);
  return {
    name, hint, view,
    press(ray, x) { body.updateMatrixWorld(); caster.ray.copy(ray); if (!caster.intersectObject(body, true).length) return null; it.down(x); return { move() {}, end() { it.up?.(x); } }; },
    turn(dx) { body.rotation.y += dx; }, at: () => new Vector3(0, -.3, 0),
    lift(y) { body.position.y = y; }, land(k) { say('bottom', 0, 1 / (k + 1)); },
    step(dt) { it.step(dt); it.flame.step(dt); },
    dispose() { made.forEach(g => g.dispose()); it.flame.dispose(); }, it,
  };
};

export const pong = lighter('라이터(퐁)', '누르면 뚜껑이 열리고, 또 누르면 불이 붙어요. 한 번 더 누르면 닫혀요.', { y: .12, half: 1.25, wide: .92 }, (body, { box, wheel, put }, say) => {
  box(.86, 1.2, .4, .05, MAT.lacquer, 0, -.38); box(.9, .07, .44, .03, MAT.gold, 0, -.965); box(.9, .07, .44, .03, MAT.gold, 0, .2);
  const lid = new THREE.Group(); lid.position.set(-.44, .24, 0); body.add(lid);
  box(.9, .06, .44, .03, MAT.gold, .44, .035, 0, lid); box(.86, .44, .4, .05, MAT.lacquer, .44, .26, 0, lid); box(.9, .06, .44, .03, MAT.gold, .44, .49, 0, lid);
  put(new THREE.CylinderGeometry(.035, .035, .4, 14).rotateX(Math.PI / 2), MAT.gold, -.45, .235);
  box(.5, .2, .3, .03, MAT.gold, .02, .32); box(.2, .1, .2, .02, MAT.steel, -.06, .45);
  const roller = wheel(.11, .26, MAT.gold, .29, .37, 0), flame = new Flame(body, -.06, .48);
  let stage = 0, turn = 0, v = 0, spin = 0;   // stage: 0 닫힘, 1 열림, 2 불
  return {
    flame, get stage() { return stage; }, get open() { return turn; },
    down(x) {
      stage = (stage + 1) % 3;
      if (stage === 1) say('ping', x); else if (stage === 2) { say('flint', x, .45); say('ignite', x); flame.spark(.2); flame.lit = true; spin = 9; } else flame.lit = false;
    },
    step(dt) {
      const goal = stage ? 2.05 : 0, was = turn; v += ((goal - turn) * (stage ? 130 : 210) - v * (stage ? 13 : 16)) * dt; turn += v * dt;
      if (turn < 0) { turn = 0; if (was > 0 && v < -1) say('shut', 0); v = 0; }
      lid.rotation.z = turn; roller.rotation.z -= spin * dt; spin *= Math.exp(-dt * 6);
    },
  };
});

export const lighterGas = lighter('라이터(치익)', '꾹 누르고 있으면 치익 하고 불이 붙고, 떼면 꺼져요.', { y: .12, half: 1.25, wide: .92 }, (body, { box, wheel, put }, say) => {
  box(.66, 1.4, .4, .13, MAT.shell, 0, -.3).renderOrder = 1; box(.52, .86, .27, .08, MAT.fluid, 0, -.5); put(new THREE.CylinderGeometry(.03, .03, 1.1, 10), MAT.white, -.12, -.3);
  box(.68, .1, .42, .05, MAT.white, 0, .42);
  box(.36, .34, .4, .04, MAT.steel, -.15, .62);
  const wheels = [-.09, .09].map(z => wheel(.135, .07, MAT.steel, .15, .62, z)); wheels.push(wheel(.115, .1, MAT.black, .15, .62, 0));
  const lever = box(.3, .1, .3, .04, MAT.red, .27, .5), flame = new Flame(body, -.15, .78);
  let held = 0, spin = 0, dip = 0, wait = 0;
  return {
    flame,
    down(x) { held++; say('flint', x, 1); flame.spark(.02); spin = 26; wait = .09; },
    up() { held--; if (!held) { if (flame.lit) say('snuff', 0); flame.lit = false; } },
    step(dt) {
      if (held && !flame.lit && (wait -= dt) <= 0) { flame.lit = true; say('ignite', 0); }   // 불티가 먼저 튀고 곧 불이 붙는다
      for (const w of wheels) w.rotation.z -= spin * dt; spin *= Math.exp(-dt * 9);
      dip += ((held ? 1 : 0) - dip) * (1 - Math.exp(-dt * 30)); lever.position.y = .5 - dip * .06; lever.rotation.z = -dip * .22;
    },
  };
});
