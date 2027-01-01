/** Where a speech bubble hangs. The street moves it every frame, so it stays out of React. */
export const bubble = {
  el: null as HTMLElement | null, x: 0, y: 0,
  move(x: number, y: number) {
    this.x = x; this.y = y; const el = this.el; if (!el) return;
    const w = el.offsetWidth / 2 + 10, left = Math.min(window.innerWidth - w, Math.max(w, x)), top = Math.min(window.innerHeight - 150, Math.max(el.offsetHeight + 158, y));
    el.style.transform = `translate3d(${left.toFixed(1)}px,${top.toFixed(1)}px,0) translate(-50%,-100%)`; el.style.setProperty("--tail", `${Math.max(-w + 34, Math.min(w - 34, x - left)).toFixed(0)}px`);
  },
};
