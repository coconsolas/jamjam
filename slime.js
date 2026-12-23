// 끈적하게 늘어나는 덩어리. 점마다 제자리에서 밀려난 만큼(off)을 기억하고, 이웃과 섞이며 천천히 돌아온다.
import { FLOOR } from './ball.js';
const REACH = .13, SNAP = 1.9;           // 손가락에 붙는 넓이, 이보다 늘리면 끊어진다

export class Slime {
  constructor(rest, index) {              // rest: 쉬는 모양의 좌표, index: 삼각형
    const n = rest.length / 3, near = Array.from({ length: n }, () => new Set());
    for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) near[index[i + k]].add(index[i + (k + 1) % 3]).add(index[i + (k + 2) % 3]);
    this.near = near.map(s => [...s]);
    this.rest = rest; this.off = new Float32Array(n * 3); this.tmp = new Float32Array(n * 3);
    this.grabs = []; this.hurry = 0; this.still = true;
  }
  // i번째 점을 잡는다. push는 누를 때 들어가는 방향과 깊이
  grab(i, push) {
    const r = this.rest, w = new Float32Array(r.length / 3), x = r[i * 3], y = r[i * 3 + 1], z = r[i * 3 + 2];
    for (let k = 0; k < w.length; k++) w[k] = Math.exp(-((r[k * 3] - x) ** 2 + (r[k * 3 + 1] - y) ** 2 + (r[k * 3 + 2] - z) ** 2) / REACH);
    const g = { w, to: [...push], from: [this.off[i * 3], this.off[i * 3 + 1], this.off[i * 3 + 2]], torn: false };
    g.to = g.to.map((v, k) => v + g.from[k]);
    this.grabs.push(g); return g;
  }
  pull(g, move) {                         // move: 잡은 자리에서 움직인 만큼. 너무 늘리면 끊어지고 true
    g.to = move.map((v, k) => v + g.from[k]);
    if (Math.hypot(...g.to) < SNAP) return false;
    g.torn = true; this.free(g); this.hurry = 1; return true;
  }
  free(g) { this.grabs = this.grabs.filter(x => x !== g); }
  step(dt) {
    if (this.still && !this.grabs.length) return;
    const { off, tmp, rest, near } = this, back = Math.exp(-dt * (this.grabs.length ? .5 : 1.1 + this.hurry * 5)), mix = Math.min(.5, dt * 9);
    this.hurry *= Math.exp(-dt * 2.5);
    let most = 0;
    for (let i = 0; i < near.length; i++) {
      const a = i * 3, ns = near[i]; let x = 0, y = 0, z = 0;
      for (const j of ns) { x += off[j * 3]; y += off[j * 3 + 1]; z += off[j * 3 + 2]; }
      const c = ns.length;
      tmp[a] = (off[a] + (x / c - off[a]) * mix) * back; tmp[a + 1] = (off[a + 1] + (y / c - off[a + 1]) * mix) * back; tmp[a + 2] = (off[a + 2] + (z / c - off[a + 2]) * mix) * back;
      for (const g of this.grabs) {
        const s = Math.min(1, g.w[i] * dt * 16);
        if (s > .0005) for (let k = 0; k < 3; k++) tmp[a + k] += (g.to[k] * g.w[i] - tmp[a + k]) * s;
      }
      if (rest[a + 1] + tmp[a + 1] < FLOOR + .004) tmp[a + 1] = FLOOR + .004 - rest[a + 1];
      most = Math.max(most, Math.abs(tmp[a]), Math.abs(tmp[a + 1]), Math.abs(tmp[a + 2]));
    }
    this.off = tmp; this.tmp = off;
    this.still = most < .002;
  }
}
