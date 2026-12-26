import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Ray, Vector3 } from 'three';
import { dupont, lighterGas } from '../toys.js';

const front = new Ray(new Vector3(0, -.3, 6), new Vector3(0, 0, -1));
const make = f => { const said = [], toy = f(new Group(), n => said.push(n)); return { said, toy, run: sec => { for (let i = 0; i < sec * 60; i++) toy.step(1 / 60); }, tap() { toy.press(front).end(); } }; };

test('듀퐁: 열고, 불을 붙이고, 닫으면 꺼진다', () => {
  const { said, toy, run, tap } = make(dupont);
  tap(); run(2); assert.ok(toy.it.open > 1.9 && !toy.it.flame.lit); assert.deepEqual(said, ['ping']);
  tap(); run(2); assert.ok(toy.it.flame.size > .95);
  tap(); run(2); assert.ok(toy.it.open < .01 && toy.it.flame.size < .01); assert.deepEqual(said, ['ping', 'flint', 'ignite', 'shut']);
});
test('치익: 누르고 있는 동안만 불이 붙는다', () => {
  const { said, toy, run } = make(lighterGas), h = toy.press(front);
  run(1); assert.ok(toy.it.flame.size > .95); h.end(); run(1); assert.ok(toy.it.flame.size < .01);
  assert.deepEqual(said, ['flint', 'ignite', 'out']);
});
test('메뉴의 장난감 id마다 버튼이 있다', async () => {
  const { readFile } = await import('node:fs/promises'), read = f => readFile(new URL('../' + f, import.meta.url), 'utf8');
  const ids = (await read('main.js')).match(/const TOYS = \{(.*?)\}/)[1].split(',').map(s => s.split(':')[0].trim()), html = await read('index.html');
  for (const id of ids) assert.ok(html.includes(`id="${id}"`), `${id} 버튼이 없다`);
});
