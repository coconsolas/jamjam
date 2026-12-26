// 화면 아래에 늘 떠 있는 한 줄 메뉴. 넘치는 버튼은 옆으로 밀어서 본다.
export function createMenu(bar, calm) {
  const items = [...bar.children];
  let drag = null, moved = false;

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
  return { reveal };
}
