// 화면 아래에 한 줄로 놓이는 메뉴. '메뉴' 버튼을 누르면 올라오고, 넘치는 버튼은 옆으로 밀어서 본다.
export function createMenu(bar, openers, calm) {
  const items = [...bar.children];
  let left = false, drag = null, moved = false;

  const reveal = b => bar.scrollTo({ left: b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });

  // 손가락과 트랙패드는 브라우저가 밀어 준다. 마우스는 끌기와 휠을 직접 옮긴다.
  bar.addEventListener('pointerdown', e => { moved = false; drag = e.pointerType === 'mouse' && e.button === 0 ? { x: e.clientX, from: bar.scrollLeft } : null; });
  bar.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!moved) { if (Math.abs(dx) < 7) return; moved = true; bar.setPointerCapture(e.pointerId); }
    bar.scrollLeft = drag.from - dx;
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { drag = null; });
  // 밀다 놓은 버튼은 눌린 것이 아니다. detail이 0이면 키보드로 누른 것이다.
  bar.addEventListener('click', e => { if (moved && e.detail) e.stopPropagation(); }, true);
  bar.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); bar.scrollLeft += e.deltaY; } }, { passive: false });
  bar.addEventListener('keydown', e => {
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], i = items.indexOf(document.activeElement);
    if (!d || i < 0) return;
    const b = items[(i + d + items.length) % items.length];
    e.preventDefault(); b.focus({ preventScroll: true }); reveal(b);
  });
  for (const o of openers) o.addEventListener('click', e => {
    if ((o.dataset.side === 'left') !== left) return side(!left);   // 빈 구석을 누르면 '메뉴' 버튼만 옮겨 온다
    show(o);
    if (!e.detail) { const b = items.find(b => b.ariaPressed === 'true'); b.focus({ preventScroll: true }); reveal(b); }   // 키보드로 열었을 때
  });
  // 메뉴 바깥을 만지면 닫는다. 그 터치는 막지 않으므로 볼은 바로 눌린다.
  addEventListener('pointerdown', e => { if (!bar.contains(e.target)) show(null); }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !bar.inert) { show(null); openers.find(o => (o.dataset.side === 'left') === left).focus(); } });

  function side(l) {
    left = l;
    for (const o of openers) {
      const here = (o.dataset.side === 'left') === l;
      o.classList.toggle('away', !here); o.setAttribute('aria-label', here ? '메뉴' : '메뉴 버튼을 이쪽으로 옮기기');
    }
  }
  function show(by) {                    // by: 누른 '메뉴' 버튼. null이면 닫는다
    bar.inert = !by; bar.classList.toggle('shut', !by);
    for (const o of openers) { o.classList.toggle('gone', !!by); o.setAttribute('aria-expanded', o === by); }
  }
  side(false); show(null);
  return { reveal };
}
