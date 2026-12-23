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
    land(speed = 1, x = 0) { grain(ctx.currentTime, { f: R(4200, 7500), q: 5, dur: .045, gain: Math.min(7, speed * 2.2), pan: x * .4 }); },
    thud() { const t = ctx.currentTime; tone(t, 150, 55, .2, 2); grain(t, { type: 'lowpass', f: 900, to: 200, dur: .1, gain: 2.5 }); },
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
