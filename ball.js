// 왁뿌볼의 모양과 깨지는 규칙. 화면과 소리는 모른다. 바깥에는 events 배열로만 알린다.
import * as THREE from 'three';
import { ConvexHull } from 'three/addons/ConvexHull.js';

const { Vector3, Quaternion } = THREE;
export const WAX_OUT = 1, WAX_IN = 0.945, CORE = 0.94, FLOOR = -1;

// 붓으로 바른 왁스처럼 살짝 울퉁불퉁한 표면
const WAVES = [[3.1, 1.7, -2.2, .4, .006], [-4.3, 2.9, 3.7, 1.9, .004], [6.8, -7.4, 5.1, 4.2, .0022], [-9.7, -8.3, 11.2, 2.7, .0012]];
export function lump(d, normal) {
  let h = 0, gx = 0, gy = 0, gz = 0;
  for (const [x, y, z, p, a] of WAVES) {
    const t = x * d.x + y * d.y + z * d.z + p, c = a * Math.cos(t);
    h += a * Math.sin(t); gx += c * x; gy += c * y; gz += c * z;
  }
  const r = gx * d.x + gy * d.y + gz * d.z;
  normal.set(d.x - gx + r * d.x, d.y - gy + r * d.y, d.z - gz + r * d.z).normalize();
  return 1 + h;
}

// 구면 보로노이로 왁스 껍질을 조각낸다. 이웃 조각은 가장자리 점을 똑같이 나눠 가져 깨지기 전에는 틈이 없다.
export function makeShards(count, rng = Math.random) {
  const seeds = [];
  for (let tries = 0; seeds.length < count; tries++) {
    const p = new Vector3(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1);
    if (p.lengthSq() > 1 || p.lengthSq() < .01) continue;
    p.normalize();
    const gap = (.55 + rng() * .75) * Math.sqrt(4 / count) * Math.pow(.999, tries);
    if (seeds.every(s => s.distanceTo(p) > gap)) seeds.push(p);
  }
  const around = new Map(seeds.map(s => [s, []]));
  new ConvexHull().setFromPoints(seeds).faces.forEach((f, id) => {
    f.id = id;
    let e = f.edge;
    do { around.get(e.head().point).push(f); e = e.next; } while (e !== f.edge);
  });
  const edges = new Map();
  const edge = (a, b) => {               // 들쭉날쭉한 금
    const flip = a.id > b.id; if (flip) [a, b] = [b, a];
    const key = a.id + '_' + b.id;
    if (!edges.has(key)) {
      const len = a.normal.distanceTo(b.normal), side = new Vector3().crossVectors(a.normal, b.normal).normalize();
      edges.set(key, [0, .28, .5, .74, 1].map((t, i) => new Vector3().lerpVectors(a.normal, b.normal, t)
        .addScaledVector(side, i % 4 ? (rng() - .5) * len * .22 : 0).normalize()));
    }
    const pts = edges.get(key);
    return (flip ? [...pts].reverse() : pts).slice(0, -1);
  };
  return seeds.map(s => {
    const u = new Vector3(Math.abs(s.x) < .9 ? 1 : 0, Math.abs(s.x) < .9 ? 0 : 1, 0).cross(s).normalize(), v = new Vector3().crossVectors(s, u);
    const ring = around.get(s).map(f => [Math.atan2(f.normal.dot(v), f.normal.dot(u)), f]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const rim = ring.flatMap((f, i) => edge(f, ring[(i + 1) % ring.length]));
    return shardGeometry(rim);
  });
}

function shardGeometry(rim) {
  const c = rim.reduce((a, p) => a.add(p), new Vector3()).normalize(), pivot = c.clone().multiplyScalar((WAX_OUT + WAX_IN) / 2);
  const pos = [], nor = [], idx = [], n = rim.length, d = new Vector3(), nn = new Vector3();
  const put = (p, m) => { pos.push(p.x - pivot.x, p.y - pivot.y, p.z - pivot.z); nor.push(m.x, m.y, m.z); return pos.length / 3 - 1; };
  const skin = (dir, out) => { const h = lump(dir, nn); return out ? put(d.copy(dir).multiplyScalar(WAX_OUT * h), nn) : put(d.copy(dir).multiplyScalar(WAX_IN), nn.copy(dir).negate()); };
  for (const [out, rings] of [[true, [1, .6]], [false, [1]]]) {
    const tri = (a, b, e) => out ? idx.push(a, b, e) : idx.push(a, e, b);
    const rows = rings.map(t => rim.map(p => skin(new Vector3().lerpVectors(c, p, t).normalize(), out)));
    const mid = skin(c, out), last = rows.at(-1);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (rows[1]) { tri(rows[0][i], rows[0][j], rows[1][j]); tri(rows[0][i], rows[1][j], rows[1][i]); }
      tri(last[i], last[j], mid);
    }
  }
  const side = new Vector3();
  for (let i = 0; i < n; i++) {          // 부러진 단면
    const a = rim[i], b = rim[(i + 1) % n];
    side.crossVectors(new Vector3().subVectors(b, a), a).normalize();
    const v = [[a, 1], [b, 1], [b, 0], [a, 0]].map(([p, o]) => put(d.copy(p).multiplyScalar(o ? WAX_OUT * lump(p, nn) : WAX_IN), side));
    idx.push(v[0], v[3], v[2], v[0], v[2], v[1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return { dir: c, geometry: g };
}

const _v = new Vector3(), _w = new Vector3(), _q = new Quaternion(), _up = new Vector3(0, 1, 0);

export class Ball {
  constructor(count = 260, rng = Math.random) {
    this.rng = rng;
    this.quat = new Quaternion(); this.pos = new Vector3();
    this.dents = []; this.events = []; this.bare = false;
    this.shards = makeShards(count, rng).map(s => ({
      ...s, state: 0, dmg: 0, crackAt: .12 + rng() * .45, fallAt: .75 + rng() * 1.1,
      lift: 0, tilt: 0, axis: new Vector3(rng() - .5, rng() - .5, rng() - .5).normalize(), size: .5 + rng(),
      pos: new Vector3(), quat: new Quaternion(), vel: new Vector3(), spin: 0, rest: false,
    }));
    this.left = count;
  }
  // 손가락 하나가 자국 하나를 가진다. dir은 볼 기준 방향.
  press(dir) { const d = { dir: dir.clone(), depth: 0, v: 0, held: true, t: 0 }; this.dents.push(d); return d; }
  // 누른 곳은 들어가고 둘레는 부풀어 오른다
  radial(d) {
    let r = 0;
    for (const n of this.dents) { const a = 1 - d.dot(n.dir), b = a - .42; r += n.depth * (.2 * Math.exp(-b * b / .04) - Math.exp(-a / .13)) + (this.bare ? n.depth * .24 * Math.exp(-((a - 1) ** 2) / .2) : 0); }
    return Math.max(r, -.5);
  }
  drop(s, push) {
    s.state = 2; this.left--;
    s.vel.copy(s.dir).applyQuaternion(this.quat).multiplyScalar(push * (.6 + this.rng()));
    s.vel.y += push * .5; s.spin = (this.rng() - .5) * 14;
    this.events.push({ type: 'fall', x: s.pos.x });
  }
  step(dt) {
    for (const n of this.dents) {
      n.t += dt;
      const goal = n.held ? .1 + (this.bare ? .34 : .2) * Math.min(1, n.t / .7) : 0, k = n.held ? 260 : this.bare ? 38 : 90, c = n.held ? 26 : this.bare ? 7.5 : 14;
      n.v += ((goal - n.depth) * k - n.v * c) * dt; n.depth += n.v * dt;
      if (n.held && !this.bare) {
        const reach = .035 + .8 * Math.max(0, n.depth);
        for (const s of this.shards) {
          if (s.state === 2) continue;
          const a = 1 - s.dir.dot(n.dir);
          if (a > reach) continue;
          s.dmg += (1 - a / reach) * 4.5 * dt * (.4 + this.rng() * 1.2);
          if (s.state === 0 && s.dmg > s.crackAt) {
            s.state = 1; s.lift = (this.rng() - .35) * .03; s.tilt = (this.rng() - .5) * .3;
            this.events.push({ type: 'crack', size: s.size, x: s.pos.x });
          } else if (s.state === 1 && s.dmg > s.fallAt) this.drop(s, 1.1);
        }
      }
    }
    this.dents = this.dents.filter(n => n.held || Math.abs(n.depth) + Math.abs(n.v) > .002);
    if (!this.bare && this.left <= this.shards.length * .07) {
      this.shards.forEach(s => s.state < 2 && this.drop(s, .7));
      this.bare = true; this.events.push({ type: 'bare' });
    }
    if (this.bare) this.pos.y += (CORE - WAX_OUT - this.pos.y) * Math.min(1, dt * 5);
    for (const s of this.shards) if (s.state < 2) this.ride(s); else if (!s.rest) this.fly(s, dt);
  }
  ride(s) {
    const r = (WAX_OUT + WAX_IN) / 2 + this.radial(s.dir) + s.lift;
    s.pos.copy(s.dir).multiplyScalar(r).applyQuaternion(this.quat).add(this.pos);
    s.quat.copy(this.quat); if (s.tilt) s.quat.multiply(_q.setFromAxisAngle(s.axis, s.tilt));
  }
  fly(s, dt) {
    s.vel.y -= 9 * dt; s.pos.addScaledVector(s.vel, dt);
    s.quat.premultiply(_q.setFromAxisAngle(s.axis, s.spin * dt));
    const floor = FLOOR + .025, d = _v.subVectors(s.pos, this.pos), len = d.length();
    if (len < 1.02) {                    // 볼 속으로 파고들지 않게 밀어낸다
      d.divideScalar(len || 1); s.pos.copy(this.pos).addScaledVector(d, 1.02);
      const into = s.vel.dot(d); if (into < 0) s.vel.addScaledVector(d, -into);
    }
    if (s.pos.y < floor) {
      s.pos.y = floor;
      if (s.vel.y < -.6) this.events.push({ type: 'land', speed: -s.vel.y, x: s.pos.x });
      s.vel.y = s.vel.y < -.8 ? -s.vel.y * .28 : 0; s.vel.x *= .72; s.vel.z *= .72; s.spin *= .4;
    }
    if (s.pos.y < floor + .06) {         // 바닥에서는 납작하게 눕는다
      _w.copy(s.dir).applyQuaternion(s.quat);
      _q.setFromUnitVectors(_w, _v.copy(_up).multiplyScalar(_w.y < 0 ? -1 : 1));
      s.quat.premultiply(new Quaternion().slerp(_q, Math.min(1, dt * 14)));
      if (s.vel.lengthSq() < .0004 && Math.abs(_w.y) > .995) s.rest = true;
    }
  }
}
