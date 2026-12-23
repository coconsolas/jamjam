// 화면 아래 구석을 축으로 도는 메뉴. '메뉴' 버튼이 있는 쪽 구석에 뜬다. 버튼은 끝없이 이어지고 네 개씩 보인다.
const STEP = 22, TOP = 78;               // 버튼 사이 각도, 맨 위 버튼의 각도(0은 화면 안쪽, 90은 위)

export function createDial(dial, openers, calm) {
  const items = [...dial.children], round = items.length * STEP;
  let left = false, rot = 0, goal = 0, speed = 0, drag = null, moved = false, drawn;

  function place() {
    if (drawn === rot) return; drawn = rot;
    const far = dial.offsetWidth - 41;
    items.forEach((b, i) => {
      const a = ((TOP - i * STEP + rot - 45) % round + round * 1.5) % round - round / 2 + 45, t = a * Math.PI / 180;
      b.style.transform = `translate(${(left ? 1 : -1) * Math.cos(t) * far}px, ${-Math.sin(t) * far}px)`;
      b.style.visibility = a > -9 && a < 99 ? '' : 'hidden';
    });
  }
  const snap = r => Math.round(r / STEP) * STEP;
  const angle = e => Math.atan2(innerHeight - e.clientY, left ? e.clientX : innerWidth - e.clientX) * 180 / Math.PI;

  dial.addEventListener('pointerdown', e => { if (drag) return; drag = { id: e.pointerId, a: angle(e), t: e.timeStamp, x: e.clientX, y: e.clientY }; moved = false; speed = 0; goal = rot; });
  dial.addEventListener('pointermove', e => {
    if (e.pointerId !== drag?.id) return;
    if (!moved) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
      moved = true; dial.setPointerCapture(e.pointerId);
    }
    const a = angle(e), dt = Math.max(1, e.timeStamp - drag.t);
    speed = speed * .6 + (a - drag.a) / dt * 1000 * .4;
    rot = goal = rot + a - drag.a; drag.a = a; drag.t = e.timeStamp;
  });
  const drop = e => {
    if (e.pointerId !== drag?.id) return;
    if (e.timeStamp - drag.t > 80) speed = 0;   // 멈췄다 놓으면 더 돌지 않는다
    goal = snap(rot + speed * .22); drag = null;
  };
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, drop);
  // 돌리다 놓은 버튼은 눌린 것이 아니다. detail이 0이면 키보드로 누른 것이다.
  dial.addEventListener('click', e => { if (moved && e.detail) e.stopPropagation(); }, true);
  dial.addEventListener('wheel', e => { e.preventDefault(); rot += (e.deltaY || e.deltaX) * .12; goal = snap(rot); }, { passive: false });
  dial.addEventListener('keydown', e => {
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], i = items.indexOf(document.activeElement);
    if (!d || i < 0) return;
    e.preventDefault(); rot = goal = snap(goal) + d * STEP; place(); items[(i + d + items.length) % items.length].focus({ preventScroll: true });
  });
  for (const o of openers) o.addEventListener('click', e => {
    if ((o.dataset.side === 'left') !== left) return side(!left);   // 빈 구석을 누르면 '메뉴' 버튼만 옮겨 온다
    show(o);
    if (!e.detail) { place(); items.find(b => b.style.visibility !== 'hidden').focus({ preventScroll: true }); }   // 키보드로 열었을 때
  });
  // 메뉴 바깥을 만지면 닫는다. 그 터치는 막지 않으므로 볼은 바로 눌린다.
  addEventListener('pointerdown', e => { if (!dial.contains(e.target)) show(null); }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !dial.inert) { show(null); openers.find(o => (o.dataset.side === 'left') === left).focus(); } });
  new ResizeObserver(() => { drawn = null; }).observe(dial);

  function side(l) {
    left = l; drawn = null; dial.classList.toggle('left', l);
    for (const o of openers) {
      const here = (o.dataset.side === 'left') === l;
      o.classList.toggle('away', !here); o.setAttribute('aria-label', here ? '메뉴' : '메뉴 버튼을 이쪽으로 옮기기');
    }
  }
  function show(by) {                    // by: 누른 '메뉴' 버튼. null이면 닫는다
    dial.inert = !by; dial.classList.toggle('shut', !by);
    for (const o of openers) { o.classList.toggle('gone', o === by); o.setAttribute('aria-expanded', o === by); }
  }
  side(false); show(null);
  return {
    show(b) { rot = goal = (items.indexOf(b) - 1) * STEP; },   // 이 버튼이 보이는 자리로
    step(dt) { if (!drag) rot = calm || Math.abs(goal - rot) < .05 ? goal : rot + (goal - rot) * (1 - Math.exp(-dt * 11)); place(); },
  };
}
