/** Sahneyi giriş ekranındayken bir kez çizer (ilk kare takılmasın) ve çizim hızına göre çözünürlük seçer. */
export function pickPixelRatio(renderer, draw) {
  const gl = renderer.getContext(), px = new Uint8Array(4);
  const timed = () => {
    const t = performance.now();
    draw();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);   // ekran kartı bitirene kadar bekler
    return performance.now() - t;
  };
  renderer.setPixelRatio(1);
  renderer.setSize(1200, 640, false);
  timed();
  const ms = Math.min(timed(), timed());
  if (ms > 60) return .5;
  if (ms > 28) return .75;
  return Math.min(window.devicePixelRatio || 1, ms > 12 ? 1 : 2);
}
