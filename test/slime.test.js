import test from 'node:test';
import assert from 'node:assert/strict';
import { IcosahedronGeometry } from 'three';
import { mergeVertices } from 'three/addons/BufferGeometryUtils.js';
import { Slime } from '../slime.js';

const g = new IcosahedronGeometry(.8, 12); g.deleteAttribute('uv'); g.deleteAttribute('normal');
const m = mergeVertices(g), make = () => new Slime(Float32Array.from(m.attributes.position.array), m.index.array);
const run = (s, sec) => { for (let i = 0; i < sec * 60; i++) s.step(1 / 60); };
const most = s => Math.max(...s.off.map(Math.abs));

test('끌면 늘어나고, 놓으면 제자리로 돌아온다', () => {
  const s = make(), h = s.grab(0, [0, 0, 0]);
  assert.equal(s.pull(h, [0, 1.2, 0]), false); run(s, 1);
  assert.ok(most(s) > .6 && most(s) < 1.3, `늘어난 길이 ${most(s)}`);
  s.free(h); run(s, 8);
  assert.ok(s.still, `남은 길이 ${most(s)}`);
});
test('너무 늘리면 끊어진다', () => {
  const s = make(), h = s.grab(0, [0, 0, 0]);
  assert.equal(s.pull(h, [0, 2.5, 0]), true); assert.equal(s.grabs.length, 0);
});
