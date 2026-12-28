import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Ray, Vector3 } from 'three';
import { Ball, makeShards, WAX } from '../ball.js';
import { butter, tanghulu, waxStar } from '../toys.js';

let n = 7; const rng = () => (n = n * 16807 % 2147483647) / 2147483647;

test('왁스 조각이 볼 겉면을 빈틈없이 덮는다', () => {
  let area = 0, folded = 0; const a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (const { dir, geometry: g } of makeShards(WAX, rng)) {
    const p = g.attributes.position, o = g.attributes.normal, i = g.index.array;
    for (let k = 0; k < i.length; k += 3) {
      if (new Vector3().fromBufferAttribute(o, i[k]).dot(dir) < .7) continue;   // 겉면만
      a.fromBufferAttribute(p, i[k]); b.fromBufferAttribute(p, i[k + 1]).sub(a); c.fromBufferAttribute(p, i[k + 2]).sub(a);
      const x = b.cross(c); if (x.dot(dir) > 0) area += x.length() / 2; else folded += x.length() / 2;
    }
  }
  assert.ok(folded < .02 * area, `접힌 면 ${folded}`);   // 금이 들쭉날쭉해 아주 작은 접힘은 생긴다
  assert.ok(Math.abs(area / (4 * Math.PI * WAX.out ** 2) - 1) < .03, `넓이 비율 ${area / 4 / Math.PI}`);
});

test('누르면 그 자리만 깨지고, 떼면 멈춘다', () => {
  const ball = new Ball({}, rng), dir = new Vector3(0, 0, 1), dent = ball.press(dir);
  for (let i = 0; i < 60; i++) ball.step(1 / 60);
  assert.ok(ball.events.some(e => e.type === 'crack'));
  assert.ok(ball.shards.every(s => s.state === 0 || s.dir.z > .5));
  dent.held = false; const left = ball.left;
  for (let i = 0; i < 240; i++) ball.step(1 / 60);
  assert.equal(ball.left, left); assert.equal(ball.dents.length, 0);
});

test('골고루 누르면 다 깨지고 조각은 바닥에 멈춘다', () => {
  const ball = new Ball({}, rng); let t = 0;
  while (!ball.bare && t < 60) {
    const s = ball.shards.find(s => s.state < 2), d = ball.press(s.dir);
    for (let i = 0; i < 60; i++, t += 1 / 60) ball.step(1 / 60);
    d.held = false;
  }
  assert.ok(ball.bare && t > 5 && t < 45, `${t}초`); console.log('다 깨는 데', t.toFixed(0), '초');
  for (let i = 0; i < 600; i++) ball.step(1 / 60);
  assert.ok(ball.shards.every(s => s.pos.y > -1 && s.pos.length() < 8 && s.rest), `안 멈춘 조각 ${ball.shards.filter(s => !s.rest).length}`);
});

test('왁뿌볼2: 별 모양도 다 깨지고, 돌려도 바닥을 뚫지 않는다', () => {
  let said = ''; const toy = waxStar(new Group(), () => {}, text => { said = text; }), [ball] = toy.parts;
  for (let t = 0; !said && t < 60; t++) {
    const d = ball.press(ball.shards.find(s => s.state < 2).dir); toy.turn(.5, .3);
    for (let i = 0; i < 60; i++) toy.step(1 / 60);
    d.held = false;
    for (const s of ball.shards) assert.ok(s.pos.y > -1.06, `바닥 아래 조각 ${s.pos.y}`);
  }
  assert.match(said, /왁뿌볼2를/);
  for (let i = 0; i < 600; i++) toy.step(1 / 60);
  assert.ok(ball.shards.every(s => s.rest), `안 멈춘 조각 ${ball.shards.filter(s => !s.rest).length}`);
});

test('버터스틱: 하나를 누르면 납작해지고 위의 버터도 내려오며, 세 개가 다 깨지면 끝난다', () => {
  let said = 0; const toy = butter(new Group(), () => {}, () => said++), [low, , top] = toy.parts, run = sec => { for (let i = 0; i < sec * 60; i++) toy.step(1 / 60); };
  run(.1); const was = top.pos.y, h = toy.press(new Ray(new Vector3(0, -.6, 6), new Vector3(0, 0, -1)), 0);
  run(.5); assert.ok(low.squash < .95 && top.pos.y < was - .02, `눌린 정도 ${low.squash}`);
  h.end();
  for (const ball of toy.parts) for (let n = 0; !ball.bare && n < 60; n++) { const d = ball.press(ball.shards.find(s => s.state < 2).dir); run(.8); d.held = false; }
  assert.equal(said, 1); run(10);
  for (const ball of toy.parts) assert.ok(ball.shards.every(s => s.rest), `안 멈춘 조각 ${ball.shards.filter(s => !s.rest).length}`);
  assert.ok(Math.abs(low.squash - 1) < .01);
});

test('탕후루는 옆으로 돌려 가며 몇 번만 누르면 과일의 설탕이 다 깨진다', () => {
  const toy = tanghulu(new Group(), () => {}, () => {}), run = s => { for (let i = 0; i < s * 60; i++) toy.step(1 / 60); };
  for (const [i, y] of [1.28, .42, -.42].entries()) {
    let taps = 0;
    while (!toy.parts[i].bare && taps < 9) { const t = toy.press(new Ray(new Vector3(0, y, 6), new Vector3(0, 0, -1))); run(1); t.end(); run(.3); toy.turn(2.1, 0); taps++; }
    assert.ok(taps <= 6, `${i}번 과일을 ${taps}번 눌렀다`);
  }
});
