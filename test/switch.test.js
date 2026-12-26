import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Ray, Vector3 } from 'three';
import { blueSwitch } from '../toys.js';

const down = new Ray(new Vector3(0, 5, 0), new Vector3(0, -1, 0));
const make = () => { const said = [], toy = blueSwitch(new Group(), n => said.push(n)); return { said, toy, run: n => { for (let i = 0; i < n; i++) toy.step(1 / 60); } }; };

test('청축: 누르면 딸깍, 떼면 다시 딸깍하고, 누르고 있으면 조용하다', () => {
  const { said, toy, run } = make(), h = toy.press(down);
  run(60); assert.deepEqual(said, ['click', 'bottom']);
  h.end(); run(60); assert.deepEqual(said, ['click', 'bottom', 'unclick', 'bottom']);
});
test('청축: 톡 쳐도 끝까지 눌리고, 빈 곳은 눌리지 않는다', () => {
  const { said, toy, run } = make(); toy.press(down).end(); run(60);
  assert.deepEqual(said, ['click', 'bottom', 'unclick', 'bottom']);
  assert.equal(toy.press(new Ray(new Vector3(5, 5, 0), new Vector3(0, -1, 0))), null);
});
