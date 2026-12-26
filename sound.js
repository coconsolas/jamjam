// 모든 소리는 여기서 합성한다. 녹음 파일로 바꾸려면 createSound가 돌려주는 함수들만 갈아 끼우면 된다.
export function createSound(ctx) {
  const out = ctx.createGain(), comp = ctx.createDynamicsCompressor(), room = ctx.createConvolver(), wet = ctx.createGain();
  comp.threshold.value = -10; comp.ratio.value = 8; comp.attack.value = .002; comp.release.value = .09;
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const ir = ctx.createBuffer(2, ctx.sampleRate * .16, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 6); }
  room.buffer = ir; wet.gain.value = .16;
  out.connect(comp); out.connect(room).connect(wet).connect(comp); comp.connect(ctx.destination);
  const R = (a, b) => a + Math.random() * (b - a);

  // 짧은 잡음 한 알. 이 알갱이 여러 개가 모여 '바삭'이 된다.
  function grain(t, { type = 'bandpass', f, to = f, q = 1, dur, gain, pan = 0, attack = .0006 }) {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
    s.buffer = noise; b.type = type; b.Q.value = q;
    b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    p.pan.value = Math.max(-1, Math.min(1, pan));
    s.connect(b).connect(g).connect(p).connect(out); s.start(t, Math.random() * .7, dur + .02);
  }
  function tone(t, f, to, dur, gain) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
  }
  return {
    out,
    crack(size = 1, x = 0) {             // 두꺼운 조각일수록 낮고 길다
      const t = ctx.currentTime + R(0, .035), pan = x * .5;
      grain(t, { f: R(2600, 5200) / size, q: 1.6, dur: R(.03, .06) * size, gain: R(1.6, 3), pan });
      for (let i = 0, u = t; i < 3; i++) grain(u += R(.003, .016), { f: R(3500, 8200), q: 2.5, dur: R(.01, .026), gain: R(.8, 2.2), pan });
      tone(t, R(260, 520) / size, 130, .05, .3);
    },
    crumble(size = 1, x = 0) {           // 두껍고 거친 껍질: 왁스보다 낮고 퍼석하게 '오독'
      const t = ctx.currentTime + R(0, .04), pan = x * .5;
      grain(t, { f: R(900, 1700) / size, q: 1.2, dur: R(.05, .09) * size, gain: R(2.5, 4), pan });
      for (let i = 0, u = t; i < 5; i++) grain(u += R(.006, .024), { f: R(1300, 3400), q: 2, dur: R(.012, .035), gain: R(.8, 2.4), pan });
      tone(t, R(150, 260) / size, 80, .07, .5);
    },
    land(speed = 1, x = 0) { grain(ctx.currentTime, { f: R(4200, 7500), q: 5, dur: .045, gain: Math.min(7, speed * 2.2), pan: x * .4 }); },
    thud() { const t = ctx.currentTime; tone(t, 150, 55, .2, 2); grain(t, { type: 'lowpass', f: 900, to: 200, dur: .1, gain: 2.5 }); },
    glass(size = 1, x = 0) {             // 설탕 껍질: 왁스보다 높고 유리처럼 울린다
      const t = ctx.currentTime + R(0, .03), pan = x * .5;
      grain(t, { f: R(5200, 9000), q: 1.2, dur: R(.02, .04) * size, gain: R(2, 3.6), pan });
      for (let i = 0, u = t; i < 3; i++) grain(u += R(.004, .02), { f: R(6000, 11000), q: 4, dur: R(.01, .03), gain: R(1, 2.6), pan });
      for (let i = 0; i < 2; i++) { const f = R(2600, 5200) / size; tone(t + R(0, .012), f, f * .985, R(.05, .11), R(.05, .11)); }
    },
    chip(speed = 1, x = 0) { const f = R(4200, 7600), t = ctx.currentTime; tone(t, f, f * .99, .05, Math.min(.09, speed * .02)); grain(t, { f, q: 6, dur: .03, gain: Math.min(4, speed), pan: x * .4 }); },
    click(x = 0) {                          // 청축을 누를 때: 얇고 높은 '딸깍'. 아주 짧은 두 번의 부딪힘
      const t = ctx.currentTime, k = R(.96, 1.04);
      grain(t, { f: 4300 * k, q: 1.8, dur: .014, gain: 9, pan: x * .4 }); grain(t + .0035, { f: 7600 * k, q: 1.5, dur: .009, gain: 8, pan: x * .4 });
      tone(t, 3650 * k, 3500 * k, .022, .24); tone(t + .003, 5400 * k, 5300 * k, .014, .2); tone(t, 1250 * k, 900 * k, .012, .25);
    },
    unclick(x = 0) {                        // 뗄 때: 조금 작고 낮은 '깍'
      const t = ctx.currentTime, k = R(.96, 1.04);
      grain(t, { f: 3500 * k, q: 1.8, dur: .012, gain: 10, pan: x * .4 }); grain(t + .003, { f: 6300 * k, q: 1.5, dur: .008, gain: 8, pan: x * .4 });
      tone(t, 2950 * k, 2850 * k, .02, .24);
    },
    bottom(x = 0, force = 1) {           // 바닥이나 천장에 닿는 플라스틱 '탁'
      const t = ctx.currentTime, k = R(.95, 1.05);
      grain(t, { type: 'lowpass', f: 2200, to: 500, dur: .035, gain: 4.5 * force, pan: x * .4 }); grain(t, { f: 1900 * k, q: 2, dur: .018, gain: 2 * force, pan: x * .4 });
      tone(t, 270 * k, 160, .045, 1 * force);
    },
    bump(x = 0) {                        // 갈축이 걸릴 때: 딸깍보다 훨씬 작고 둔한 '도'
      const t = ctx.currentTime, k = R(.95, 1.05);
      grain(t, { f: 1500 * k, q: 2, dur: .016, gain: 8, pan: x * .4 }); tone(t, 620 * k, 480 * k, .02, .6);
    },
    thock(x = 0, force = 1) {            // 갈축이 바닥에 닿을 때: 딸깍 없이 낮고 둥근 '톡'
      const t = ctx.currentTime, k = R(.95, 1.05);
      grain(t, { type: 'lowpass', f: 1500, to: 300, dur: .045, gain: 5 * force, pan: x * .4 }); grain(t, { f: 1050 * k, q: 2.5, dur: .022, gain: 2.4 * force, pan: x * .4 });
      tone(t, 215 * k, 125, .06, 1.3 * force);
    },
    muffle(x = 0, force = 1) {           // 적축이 바닥에 닿을 때: 두꺼운 천을 댄 듯 먹먹한 '톡'. 높은 소리가 없다
      const t = ctx.currentTime, k = R(.95, 1.05);
      grain(t, { type: 'lowpass', f: 480, to: 160, q: .5, dur: .07, gain: 9 * force, pan: x * .4, attack: .004 });
      tone(t, 235 * k, 135, .08, 1.1 * force);
    },
    pebble(x = 0, force = 1) {           // 조약돌 두 개가 부딪듯 맑은 '도각'. 올라올 때(force가 작을 때)는 가볍게 '각'만
      const t = ctx.currentTime, k = R(.94, 1.07), pan = x * .4;
      const knock = (t, f, g) => { tone(t, f, f * .96, .038, g); tone(t, f * 2.32, f * 2.28, .02, g * .45); grain(t, { f: f * 1.9, q: 2.2, dur: .014, gain: g * 7, pan }); };
      if (force > .5) { knock(t, 560 * k, .28 * force); knock(t + .034, 930 * k, .38 * force); tone(t + .034, 230 * k, 150, .05, .3 * force); }
      else knock(t, 1050 * k, force * 1.9);
    },
    ridge(x = 0, speed = 1) {            // 3D프린터 나선 둘이 쓸리며 결을 넘는 소리. 이어지면 '드르르륵', 빠를수록 높고 크다
      const t = ctx.currentTime, k = R(.92, 1.08) * (.8 + speed * .4);
      grain(t, { f: 2300 * k, q: 3, dur: .016, gain: 8.5 * speed, pan: x * .4 }); grain(t, { f: 5200 * k, q: 2, dur: .008, gain: 4 * speed, pan: x * .4 });
      tone(t, 820 * k, 700 * k, .014, .26 * speed);
    },
    ping(x = 0) {                        // 금속 라이터 뚜껑이 열릴 때: 길게 울리는 맑은 '퐁'
      const t = ctx.currentTime, k = R(.99, 1.01);
      grain(t, { f: 5200, q: 2, dur: .012, gain: 4, pan: x * .4 });
      for (const [f, d, g] of [[1480, .5, .1], [2637, 1.5, .2], [2649, 1.3, .1], [4190, .9, .11], [6270, .5, .07], [8900, .25, .04]]) tone(t, f * k, f * k * .9995, d, g);
    },
    shut(x = 0) {                        // 뚜껑이 닫힐 때: 묵직한 금속 '탁'
      const t = ctx.currentTime;
      grain(t, { f: 2600, q: 1.5, dur: .025, gain: 5, pan: x * .4 }); tone(t, 300, 170, .07, .7); tone(t, 1480, 1470, .09, .12); tone(t, 3300, 3280, .06, .08);
    },
    flint(x = 0, force = 1) {            // 부싯돌을 긁는 '치익'. 톱니가 드르륵 지나간 뒤 불티 소리가 남는다
      const t = ctx.currentTime, pan = x * .4;
      for (let i = 0; i < 9 * force; i++) grain(t + i * .009, { f: R(3200, 5200), q: 2, dur: .014, gain: 1.9 * (.5 + force / 2), pan });
      grain(t + .02, { f: 3800, to: 7600, q: 1, dur: .1 + .24 * force, gain: 1.2 * (.5 + force / 2), pan, attack: .02 });
    },
    ignite(x = 0) { grain(ctx.currentTime + .03, { type: 'lowpass', f: 900, to: 220, dur: .3, gain: 2.6, pan: x * .4, attack: .04 }); },   // 불이 붙는 '훅'
    snuff(x = 0) { grain(ctx.currentTime, { type: 'lowpass', f: 700, to: 200, dur: .1, gain: 1.6, pan: x * .4, attack: .01 }); },
    puff(x = 0) {                        // 말랑이를 누를 때: 공기가 빠지는 '푸욱'
      const t = ctx.currentTime, pan = x * .4;
      grain(t, { type: 'lowpass', f: 1100, to: 260, q: .8, dur: .42, gain: 1.5, pan, attack: .04 }); tone(t, 130, 62, .24, .7);
    },
    rub(x = 0) { grain(ctx.currentTime, { f: R(500, 900), to: R(300, 500), q: 3, dur: .16, gain: 2.4, pan: x * .4, attack: .03 }); },
    sigh(x = 0, depth = .4) {            // 뗄 때: 깊이 눌렀을수록 길게 '스으'
      grain(ctx.currentTime, { f: 420, to: 1500, q: 1.4, dur: .35 + depth * 1.4, gain: 1.1, pan: x * .4, attack: .12 });
    },
    goo(x = 0, force = 1) {              // 슬라임을 누르거나 놓을 때: '찔꺽'
      const t = ctx.currentTime, pan = x * .4;
      grain(t, { f: 340, to: 1300, q: 6, dur: .2, gain: 7 * force, pan, attack: .02 }); grain(t + .07, { f: 1500, to: 480, q: 6, dur: .18, gain: 6 * force, pan, attack: .012 });
      for (let i = 0; i < 5; i++) grain(t + R(.02, .22), { f: R(1400, 3600), q: 9, dur: .025, gain: R(2, 5) * force, pan });
      tone(t, 150, 70, .16, .6 * force);
    },
    stick(x = 0, speed = .2) {           // 늘어나는 동안: 끈적한 소리와 알갱이 부딪는 소리. 빨리 끌수록 높고 크다
      const t = ctx.currentTime, k = Math.min(2, .7 + speed * 2), pan = x * .4;
      grain(t, { f: R(700, 1100) * k, to: R(1300, 2100) * k, q: 8, dur: .09, gain: 3.4 * k, pan, attack: .008 });
      for (let i = 0; i < 2; i++) grain(t + R(0, .07), { f: R(3800, 6500), q: 5, dur: .02, gain: R(.8, 2), pan });
    },
    snap(x = 0) {                        // 끊어질 때: '쫙'
      const t = ctx.currentTime;
      grain(t, { f: 2600, to: 600, q: 1.5, dur: .12, gain: 4, pan: x * .4 }); tone(t, 480, 110, .13, .9);
    },
    crunch(x = 0, force = 1) {           // 슬랑이 속 알갱이가 서로 부딪는 '사각사각'
      const t = ctx.currentTime;
      for (let i = 0; i < 2 + force * 5; i++) grain(t + R(0, .07), { f: R(2400, 6800), q: 3, dur: R(.012, .03), gain: R(1.2, 3) * force, pan: x * .4 });
      grain(t, { f: R(600, 900), to: R(1000, 1500), q: 5, dur: .08, gain: 2.5 * force, pan: x * .4, attack: .01 });
    },
    squish(x = 0) {                      // 말랑한 속을 누를 때: 젖은 '쭈욱'
      const t = ctx.currentTime, pan = x * .4;
      grain(t, { f: R(420, 560), to: R(1100, 1500), q: 4, dur: .4, gain: 8, pan, attack: .03 });
      for (let i = 0; i < 6; i++) grain(t + R(.02, .2), { f: R(700, 1900), q: 7, dur: .07, gain: R(2.5, 6), pan, attack: .006 });
      tone(t, 170, 80, .22, 1);
    },
    release(x = 0) {                     // 손을 뗄 때: '뽁'
      const t = ctx.currentTime;
      tone(t, 210, 520, .12, 1.3); grain(t, { f: 1300, to: 500, q: 3, dur: .2, gain: 4, pan: x * .4, attack: .01 });
    },
  };
}
