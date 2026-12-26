// 슬랑이: 말랑한 겉 속에 슬라임과 알갱이를 채운 덩어리. 누르면 알갱이가 옆으로 밀려나고, 아주 천천히 제자리로 돌아온다.
import * as THREE from 'three';
import { Soft } from './ball.js';

const p = new THREE.Vector3(), d = new THREE.Vector3();
export class Slangi extends Soft {
  constructor(shape, count = 210, rng = Math.random) {   // shape(방향) → 겉까지의 거리
    super({ depth: .5, back: [6, 13], wide: .2 });
    this.shape = shape; this.stir = 0; this.still = false;   // stir: 알갱이가 움직인 양. 소리를 낼 때 쓰고 비운다
    this.size = Float32Array.from({ length: count }, () => .055 + rng() * .035);
    this.at = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) d.set(rng() - .5, rng() - .5, rng() - .5).normalize().multiplyScalar(shape(d) * .85 * Math.cbrt(rng())).toArray(this.at, i * 3);
    for (let i = 0; i < 80; i++) this.settle();
    this.home = this.at.slice(); this.was = this.at.slice();
  }
  press(dir) {                           // 아직 덜 돌아온 자국을 다시 누르면 그 자국이 이어서 들어간다
    const old = this.dents.find(n => !n.held && n.dir.dot(dir) > .97);
    if (!old) return super.press(dir);
    old.held = true; old.t = .7 * Math.max(0, old.depth) / this.depth; return old;
  }
  settle() {                             // 알갱이끼리 겹치지 않고 겉을 뚫지 않게 한다
    const { at, size } = this, n = size.length;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = i * 3, b = j * 3, x = at[b] - at[a], y = at[b + 1] - at[a + 1], z = at[b + 2] - at[a + 2], gap = size[i] + size[j], q = x * x + y * y + z * z;
      if (q >= gap * gap || !q) continue;
      const s = (gap / Math.sqrt(q) - 1) * .25;
      at[a] -= x * s; at[a + 1] -= y * s; at[a + 2] -= z * s; at[b] += x * s; at[b + 1] += y * s; at[b + 2] += z * s;
    }
    for (let i = 0; i < n; i++) {
      p.fromArray(at, i * 3); const r = p.length(); if (!r) continue;
      d.copy(p).divideScalar(r); const max = Math.max(.04, (this.shape(d) + this.radial(d)) * .93 - size[i]);
      if (r > max) d.multiplyScalar(max).toArray(at, i * 3);
    }
  }
  step(dt) {
    this.spring(dt);
    if (this.still && !this.dents.length) return;
    const { at, was, home } = this, back = 1 - Math.exp(-dt * .5);
    was.set(at);
    for (let i = 0; i < at.length; i += 3) {
      p.fromArray(at, i);
      for (const n of this.dents) if (n.held) {   // 누른 손가락 둘레로 비켜나 빈자리가 생긴다
        const along = p.dot(n.dir); if (along < 0) continue;
        d.copy(p).addScaledVector(n.dir, -along); const off = d.length() + .001;
        p.addScaledVector(d, Math.max(0, n.depth * 1.15 - off) * (1 - Math.exp(-dt * 7)) / off);
      }
      for (let k = 0; k < 3; k++) at[i + k] = p.getComponent(k) + (home[i + k] - p.getComponent(k)) * back;
    }
    this.settle();
    let sum = 0; for (let i = 0; i < at.length; i++) sum += Math.abs(at[i] - was[i]);
    this.stir += sum; this.still = sum < .01;
  }
}
