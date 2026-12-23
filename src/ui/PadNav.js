/*
 * MENUS PELO CONTROLE — um foco próprio de cada jogador (o foco do navegador é um só e não serviria a dois).
 * Direcional ou analógico esquerdo: mover. A: confirmar. B: voltar. LB/RB: trocar de painel. Analógico direito: rolar.
 */
const NEXT = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] };
const sign = (el) => el.id || [...el.attributes].filter((a) => a.name.startsWith("data-") || a.name === "value").map((a) => a.name + a.value).join();

export class PadNav {
  constructor(ui) { this.ui = ui; this.el = null; this.sig = ""; this.wait = 0; }
  area() { const { ui } = this; const q = (id) => { const e = ui.$(id); return e && !e.hidden && e.childElementCount ? e : null; }; return (ui.modal && q("overlay")) || q("dialog") || q("book"); }
  items(area) { return [...area.querySelectorAll("button, input")].filter((e) => e.offsetParent && e.getClientRects().length && !e.closest("#tabs")); }
  mark(el) {
    if (this.el && this.el !== el) this.el.classList.remove("pad-focus");
    this.el = el; if (!el) return;
    el.classList.add("pad-focus"); this.sig = sign(el);
    const r = el.getBoundingClientRect(); this.at = [r.left + r.width / 2, r.top + r.height / 2];
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  /** Os painéis são redesenhados a cada comando: o foco é reencontrado pelo que o botão faz. */
  keep(area) {
    if (this.el?.isConnected && area.contains(this.el) && this.el.offsetParent) return;
    const list = this.items(area);
    if (!list.length) { this.el = null; return; }
    let el = list.find((e) => sign(e) === this.sig && this.sig);
    if (!el && this.at && this.area0 === area.id) el = list.map((e) => { const r = e.getBoundingClientRect(); return [Math.hypot(r.left + r.width / 2 - this.at[0], r.top + r.height / 2 - this.at[1]), e]; }).sort((a, b) => a[0] - b[0])[0][1];
    this.area0 = area.id;
    this.mark(el || list.find((e) => e.classList.contains("primary")) || list.find((e) => !("close" in e.dataset)) || list[0]);
  }
  move(area, [dx, dy]) {
    const list = this.items(area); if (!this.el) { this.mark(list[0]); return; }
    const a = this.el.getBoundingClientRect(); let best = null; let bv = Infinity;
    for (const e of list) {
      if (e === this.el) continue;
      const b = e.getBoundingClientRect();
      const ox = b.left + b.width / 2 - (a.left + a.width / 2); const oy = b.top + b.height / 2 - (a.top + a.height / 2);
      const ahead = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : dy > 0 ? b.top - a.bottom : a.top - b.bottom;
      if (ahead < -4 || ox * dx + oy * dy <= 0) continue;
      const side = dx ? Math.max(0, Math.abs(oy) - (a.height + b.height) / 2) : Math.max(0, Math.abs(ox) - (a.width + b.width) / 2);
      const v = Math.max(0, ahead) + side * 3 + (dx ? Math.abs(oy) : Math.abs(ox)) * 0.12;
      if (v < bv) { bv = v; best = e; }
    }
    if (best) this.mark(best); else if (dy) { const box = this.scroller(area); box.scrollTop += dy * 80; }
  }
  scroller(area) { return area.querySelector("#page") || area; }
  clear() { this.el?.classList.remove("pad-focus"); this.el = null; this.sig = ""; this.at = null; }

  poll(s) {
    const area = this.area();
    if (!area) return;
    this.keep(area);
    const now = performance.now();
    const go = (d, first) => { if (first || now > this.wait) { this.wait = now + (first ? 320 : 110); this.move(area, NEXT[d]); } };
    for (const d of Object.keys(NEXT)) if (s.hit(d)) go(d, true); else if (s.down(d)) go(d, false);
    const { x, y } = s.move; const strong = Math.max(Math.abs(x), Math.abs(y)) > 0.5;
    if (strong) go(Math.abs(x) > Math.abs(y) ? (x > 0 ? "RIGHT" : "LEFT") : y > 0 ? "DOWN" : "UP", !this.pushed);
    this.pushed = strong;
    if (s.look.y) this.scroller(area).scrollTop += s.look.y * 14;
    if (s.look.x) { const t = area.querySelector(".tree, .scroll-x"); if (t) t.scrollLeft += s.look.x * 14; }
    if (s.hit("LB")) this.ui.cycle(-1); if (s.hit("RB")) this.ui.cycle(1);
    if (s.hit("B")) { this.ui.back(); return; }
    if (s.hit("START") && !this.ui.modal) { this.ui.back(); return; }
    if (s.hit("A") && this.el) this.el.click();
  }
}
