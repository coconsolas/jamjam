import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Slangi } from '../slangi.js';

const make = () => new Slangi(() => .9), run = (s, sec) => { for (let i = 0; i < sec * 60; i++) s.step(1 / 60); };
const far = s => Math.max(...s.size.map((r, i) => { const v = new Vector3().fromArray(s.at, i * 3), l = v.length(); return l + r - (.9 + s.radial(v.divideScalar(l))); }));

test('누르면 알갱이가 비켜나고 겉을 뚫지 않는다', () => {
  const s = make(), front = new Vector3(0, 0, 1);
  s.press(front); s.stir = 0; run(s, 1);
  assert.ok(s.stir > 1, `움직인 양 ${s.stir}`);
  assert.ok(far(s) < 0, `겉을 넘은 길이 ${far(s)}`);
});
test('놓으면 천천히 돌아오고 멈춘다. 덜 돌아온 자국은 이어서 눌린다', () => {
  const s = make(), front = new Vector3(0, 0, 1), n = s.press(front); run(s, 1);
  n.held = false; run(s, 1); assert.ok(n.depth > .2, `1초 뒤 깊이 ${n.depth}`);
  assert.equal(s.press(front), n); n.held = false; run(s, 25);
  assert.ok(s.still && !s.dents.length);
});
