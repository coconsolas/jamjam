import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Ray, Vector3 } from 'three';
import { blueSwitch, keycaps, redcaps, browncaps, pebbles } from '../toys.js';

globalThis.document = { createElement: () => ({ getContext: () => ({ fillText() {} }) }) };   // 키캡 글자를 그리는 자리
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
test('키캡: 키 열 개가 따로 눌리고, 옆 키로 미끄러지면 그 키가 눌린다', () => {
  const said = [], toy = keycaps(new Group(), n => said.push(n)), run = n => { for (let i = 0; i < n; i++) toy.step(1 / 60); };
  const on = (col, row) => new Ray(new Vector3((col - 2) * .46, 5, (row - .5) * .46), new Vector3(0, -1, 0));
  const clicks = () => said.filter(n => n === 'click').length;
  const all = []; for (let row = 0; row < 2; row++) for (let col = 0; col < 5; col++) all.push(toy.press(on(col, row)));
  run(60); assert.equal(clicks(), 10); all.forEach(h => h.end()); run(60);
  const h = toy.press(on(0, 0)); run(30); h.move(on(1, 0)); run(30); h.end(); run(60);
  assert.equal(clicks(), 12); assert.equal(said.filter(n => n === 'unclick').length, 12);
});
test('적축과 조약돌 축은 걸리지 않고, 갈축은 살짝 걸리며, 모두 딸깍하지 않는다', () => {
  for (const [make, want] of [[redcaps, ['muffle', 'muffle']], [browncaps, ['bump', 'thock', 'thock']], [pebbles, ['pebble', 'pebble']]]) {
    const said = [], toy = make(new Group(), n => said.push(n)), h = toy.press(new Ray(new Vector3(0, 5, -.23), new Vector3(0, -1, 0)));
    for (let i = 0; i < 60; i++) toy.step(1 / 60);
    h.end(); for (let i = 0; i < 60; i++) toy.step(1 / 60);
    assert.deepEqual(said, want);
  }
});
