import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Ray, Vector3 } from 'three';
import { spirals } from '../toys.js';

const ray = y => new Ray(new Vector3(0, y, 6), new Vector3(0, 0, -1));
const make = () => { const said = [], toy = spirals(new Group(), n => said.push(n)); return { said, toy, run: sec => { for (let i = 0; i < sec * 60; i++) toy.step(1 / 60); } }; };

test('용수철: 들면 올라가고, 놓으면 소리 내며 내려와 조용히 멈춘다', () => {
  const { said, toy, run } = make(); run(4); said.length = 0;
  const h = toy.press(ray(.5)); for (let i = 1; i <= 20; i++) { h.move(ray(.5 + i * .05)); toy.step(1 / 60); } run(.5);
  assert.ok(toy.two[1].z > .9); assert.ok(said.filter(n => n === 'ridge').length > 10);
  h.end(); run(4); assert.equal(toy.two[1].z, 0); assert.ok(said.includes('bottom'));
  said.length = 0; run(2); assert.equal(said.length, 0);
});
test('용수철: 어느 높이에서도 두 나선이 겹치지 않는다', () => {
  const { toy } = make(), [a, b] = toy.two, line = o => {   // 관의 가운데 선. 관마다 151 x 11개의 점
    const p = o.mesh.geometry.attributes.position, out = []; o.mesh.updateMatrixWorld();
    for (let k = 0; k < 2; k++) for (let i = 0; i < 151; i++) { const c = new Vector3(), v = new Vector3(); for (let j = 0; j < 10; j++) c.add(v.fromBufferAttribute(p, k * 1661 + i * 11 + j)); out.push(o.mesh.localToWorld(c.divideScalar(10))); }
    return out;
  };
  for (let z = 0; z <= 1.2; z += .1) {
    a.z = 0; b.z = z; b.held = 1; b.goal = z; toy.step(1e-6);
    let near = 9; const B = line(b); for (const p of line(a)) for (const q of B) near = Math.min(near, p.distanceTo(q));
    assert.ok(near > .128, `높이 ${z.toFixed(1)}에서 사이 ${near.toFixed(3)}`);
  }
});
