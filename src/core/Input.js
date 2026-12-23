/*
 * ENTRADA — teclado, mouse e toque viram intenções: eixo de movimento, ações e ponteiro.
 * Não conhece regras do jogo; quem reage é Game.
 */
const MOVE = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0], ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0] };
const ACTIONS = { " ": ["act"], e: ["interact"], Enter: ["interact"], r: ["eat"], Escape: ["escape"], n: ["mute"], p: ["speed", 0], 1: ["speed", 1], 2: ["speed", 2], 3: ["speed", 3], "+": ["zoom", 0.25], "=": ["zoom", 0.25], "-": ["zoom", -0.25],
  i: ["panel", "bag"], c: ["panel", "craft"], b: ["panel", "build"], m: ["panel", "map"], k: ["panel", "market"], t: ["panel", "tech"], g: ["panel", "society"], f: ["panel", "finance"], o: ["panel", "people"], j: ["panel", "jobs"], h: ["panel", "you"] };

export class Input {
  constructor(canvas, onAction) {
    this.keys = new Set();
    this.stick = { x: 0, y: 0 };
    this.held = false;
    this.pointer = { x: 0, y: 0, active: false };
    this.emit = onAction;
    const name = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);

    window.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = name(e);
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) { if (k !== "Escape") return; e.target.blur(); }
      const onButton = e.target instanceof HTMLButtonElement && (k === " " || k === "Enter" || k === "Tab");
      if (onButton) return;
      if (MOVE[k]) { e.preventDefault(); this.keys.add(k); this.pointer.active = false; return; }
      if (ACTIONS[k]) {
        e.preventDefault();
        if (k === " ") this.held = true;
        if (!e.repeat) onAction(...ACTIONS[k]);
      }
    });
    window.addEventListener("keyup", (e) => { const k = name(e); this.keys.delete(k); if (k === " ") this.held = false; });
    window.addEventListener("blur", () => this.reset());

    canvas.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") this.point(e); });
    canvas.addEventListener("pointerdown", (e) => {
      this.point(e);
      if (e.pointerType !== "mouse") { onAction("tap"); return; }
      if (e.button === 0) { this.held = "mouse"; onAction("act", "mouse"); }
      if (e.button === 2) onAction("escape");
    });
    window.addEventListener("pointerup", (e) => { if (e.pointerType === "mouse") this.held = false; });
    canvas.addEventListener("wheel", (e) => { e.preventDefault(); onAction("zoom", e.deltaY < 0 ? 0.25 : -0.25); }, { passive: false });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  point(e) { this.pointer.x = e.clientX; this.pointer.y = e.clientY; this.pointer.active = true; }
  reset() { this.keys.clear(); this.held = false; this.stick.x = this.stick.y = 0; }

  axis() {
    let { x, y } = this.stick;
    for (const k of this.keys) { x += MOVE[k][0]; y += MOVE[k][1]; }
    const n = Math.hypot(x, y);
    return n > 1 ? { x: x / n, y: y / n } : { x, y };
  }

  bindTouch(stickEl, buttons) {
    const knob = stickEl.firstElementChild;
    let id = null;
    const move = (e) => {
      if (e.pointerId !== id) return;
      const b = stickEl.getBoundingClientRect();
      let dx = (e.clientX - b.left - b.width / 2) / (b.width / 2);
      let dy = (e.clientY - b.top - b.height / 2) / (b.height / 2);
      const n = Math.hypot(dx, dy);
      if (n > 1) { dx /= n; dy /= n; }
      this.stick.x = n < 0.2 ? 0 : dx; this.stick.y = n < 0.2 ? 0 : dy;
      knob.style.transform = `translate(${dx * 34}px, ${dy * 34}px)`;
    };
    const end = (e) => { if (e.pointerId !== id) return; id = null; this.stick.x = this.stick.y = 0; knob.style.transform = ""; };
    stickEl.addEventListener("pointerdown", (e) => { e.preventDefault(); id = e.pointerId; stickEl.setPointerCapture(id); move(e); });
    stickEl.addEventListener("pointermove", move);
    stickEl.addEventListener("pointerup", end);
    stickEl.addEventListener("pointercancel", end);
    for (const b of buttons) {
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); if (b.dataset.act === "act") this.held = true; this.emit(b.dataset.act); });
      for (const ev of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(ev, () => { if (b.dataset.act === "act") this.held = false; });
    }
  }
}
