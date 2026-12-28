import { rumble } from "./Pads.js";
/*
 * ENTRADA DE UM JOGADOR — teclado, mouse, toque e controle viram as mesmas intenções: eixo, ações e ponteiro.
 * `keys` diz se este jogador usa o teclado; `pad` é o índice do controle, "any" (o que mexer) ou null.
 * `device` acompanha o último aparelho usado, e a interface troca os botões mostrados.
 */
const MOVE = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0], ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0] };
const ACTIONS = { " ": ["act"], e: ["interact"], Enter: ["interact"], r: ["eat"], Escape: ["escape"], n: ["mute"], p: ["speed", 0], 1: ["speed", 1], 2: ["speed", 2], 3: ["speed", 3], "+": ["zoom", 0.25], "=": ["zoom", 0.25], "-": ["zoom", -0.25], q: ["rotate"], x: ["remove"], z: ["view"], Delete: ["remove"], Tab: ["piece", 1], ",": ["tab", -1], ".": ["tab", 1],
  i: ["panel", "bag"], c: ["panel", "craft"], b: ["panel", "build"], m: ["panel", "map"], k: ["panel", "market"], t: ["panel", "tech"], g: ["panel", "society"], f: ["panel", "finance"], o: ["panel", "people"], j: ["panel", "jobs"], h: ["panel", "you"], v: ["panel", "company"], l: ["panel", "property"], u: ["panel", "clans"], y: ["panel", "feats"] };

/** Nome do botão de cada ação, por aparelho. */
export const KEYS = {
  act: { keys: "E", pad: "A", touch: "Agir" }, eat: { keys: "R", pad: "X", touch: "Comer" }, back: { keys: "Esc", pad: "B", touch: "Cancelar" }, run: { keys: "Shift", pad: "RT" }, bag: { keys: "I", pad: "Y" },
  rotate: { keys: "Q", pad: "Y" }, remove: { keys: "X", pad: "X" }, piece: { keys: "Tab", pad: "LB RB" }, menu: { keys: "Esc", pad: "Start" }
};
const PAD_PLAY = { A: ["interact"], B: ["escape-soft"], X: ["eat"], Y: ["panel", "bag"], LB: ["faster", -1], RB: ["faster", 1], LT: ["panel", "you"], BACK: ["panel", "map"], START: ["escape"], UP: ["panel", "build"], DOWN: ["panel", "craft"], LEFT: ["panel", "jobs"], RIGHT: ["panel", "company"], R3: ["zoom-cycle"] };
const PAD_BUILD = { A: ["interact"], B: ["escape"], X: ["remove"], Y: ["rotate"], LB: ["piece", -1], RB: ["piece", 1], LT: ["tab", -1], RT: ["tab", 1], UP: ["cursor", [0, -1]], DOWN: ["cursor", [0, 1]], LEFT: ["cursor", [-1, 0]], RIGHT: ["cursor", [1, 0]], START: ["escape"] };

export class Input {
  constructor(canvas, onAction, { keys = true, pad = "any" } = {}) {
    this.useKeys = keys; this.pad = pad; this.device = !keys ? "pad" : matchMedia("(pointer: coarse)").matches ? "touch" : "keys"; this.state = null; this.lockRun = false;
    this.keys = new Set();
    this.stick = { x: 0, y: 0 };
    this.held = false;
    this.pointer = { x: 0, y: 0, active: false };
    this.emit = onAction;
    this.off = new AbortController();
    const on = (el, type, f, o = {}) => el.addEventListener(type, f, { ...o, signal: this.off.signal });
    const name = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);

    on(window, "keydown", (e) => {
      if (!this.useKeys || e.ctrlKey || e.metaKey || e.altKey) return;
      this.saw("keys");
      const k = name(e);
      if (k === "Shift") { this.shift = true; return; }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) { if (k !== "Escape") return; e.target.blur(); }
      const onButton = e.target instanceof HTMLButtonElement && (k === " " || k === "Enter" || k === "Tab");
      if (onButton) return;
      if (MOVE[k]) { e.preventDefault(); this.keys.add(k); return; }
      if (ACTIONS[k]) {
        if (k === "Tab" && !this.building) return;
        e.preventDefault();
        if (k === " " || k === "e") this.held = true;
        if (!e.repeat) onAction(...ACTIONS[k]);
      }
    });
    on(window, "keyup", (e) => { const k = name(e); if (k === "Shift") this.shift = false; this.keys.delete(k); if (k === " " || k === "e") this.held = false; });
    on(window, "blur", () => this.reset());

    // Arrastar gira a câmera (dedo ou qualquer botão do mouse); na obra, move a mira. Dois dedos aproximam e afastam.
    const down = new Map(); let gap = 0; const spread = () => { const [a, b] = [...down.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    on(canvas, "pointermove", (e) => {
      if (!this.useKeys) return; const mouse = e.pointerType === "mouse"; const q = down.get(e.pointerId);
      if (mouse) { this.point(e); if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) this.saw("keys"); if (this.held === "mouse") onAction("drag"); }
      if (!q) return; const dx = e.clientX - q.x; const dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY; q.far += Math.abs(dx) + Math.abs(dy);
      if (down.size > 1) { const g = spread(); if (Math.abs(g - gap) > 34) { onAction("zoom", g > gap ? 0.25 : -0.25); gap = g; } return; }
      if (!mouse) this.point(e); if (this.building) return; if (q.far > 5) { clearTimeout(q.wait); q.wait = null; } if (q.far > 5) onAction("turn", mouse ? [dx, dy] : [dx * 1.35, dy * 1.2]);
    });
    on(canvas, "pointerdown", (e) => {
      if (!this.useKeys) return;
      this.point(e); down.set(e.pointerId, { x: e.clientX, y: e.clientY, far: 0 }); if (down.size === 2) gap = spread(); try { canvas.setPointerCapture(e.pointerId); } catch { /* Ponteiro já solto. */ }
      if (e.pointerType !== "mouse") { this.saw("touch"); if (down.size === 1) { if (this.building) this.held = "touch"; onAction("tap", "touch"); } return; }
      // Com a câmera de trás, o clique só age se o mouse não sair arrastando.
      if (e.button === 0) { const act = () => { q.wait = null; this.held = "mouse"; onAction("act", "mouse"); }; const q = down.get(e.pointerId); if (this.orbit) q.wait = setTimeout(act, 150); else act(); }
      if (e.button === 2 && this.building) onAction("remove");
    });
    const up = (e) => { const q = down.get(e.pointerId); down.delete(e.pointerId); if (q?.wait) { clearTimeout(q.wait); if (e.type === "pointerup") onAction("act", "mouse"); } if (e.pointerType === "mouse" || this.held === "touch") this.held = false; if (q && e.type === "pointerup" && e.button === 2 && q.far < 6 && !this.building) onAction("escape"); };
    on(window, "pointerup", up); on(window, "pointercancel", up);
    on(canvas, "wheel", (e) => { e.preventDefault(); onAction("zoom", e.deltaY < 0 ? 0.25 : -0.25); }, { passive: false });
    on(canvas, "contextmenu", (e) => e.preventDefault());
  }
  destroy() { this.off.abort(); }
  saw(device) { if (this.device !== device) { this.device = device; this.onDevice?.(device); } }
  label(action) { const k = KEYS[action]; return k[this.device] || k.keys; }

  point(e) { const b = e.currentTarget.getBoundingClientRect(); this.pointer.x = e.clientX - b.left; this.pointer.y = e.clientY - b.top; this.pointer.active = true; }
  reset() { this.keys.clear(); this.held = false; this.shift = false; this.stick.x = this.stick.y = 0; }

  /** Lê o controle deste jogador. `menu` (PadNav) recebe os botões enquanto há janela aberta. */
  poll(pads, menu) {
    const s = this.pad === "any" ? pads.states.find((p) => p.active) || pads.get(this.state?.index) : this.pad == null ? null : pads.get(this.pad);
    this.state = s;
    if (!s) return;
    if (s.active) { this.saw("pad"); this.pointer.active = false; }
    if (this.device !== "pad") return;
    if (menu) { this.padHeld = false; menu.poll(s); return; }
    const map = this.building ? PAD_BUILD : PAD_PLAY;
    for (const b of Object.keys(map)) if (s.hit(b)) this.emit(...map[b]);
    if (s.down("A") !== !!this.padHeld) { this.padHeld = s.down("A"); this.held = this.padHeld; }
  }
  rumble(k, ms) { if (this.device === "pad") rumble(this.state, k, ms); }

  axis() {
    let { x, y } = this.stick;
    for (const k of this.keys) { x += MOVE[k][0]; y += MOVE[k][1]; }
    if (this.device === "pad" && this.state) { x += this.state.move.x; y += this.state.move.y; }
    const n = Math.hypot(x, y);
    return n > 1 ? { x: x / n, y: y / n } : { x, y };
  }
  look() { return (this.device === "pad" && this.state?.look) || { x: 0, y: 0 }; }
  get running() { return !!(this.shift || (this.lockRun && this.device === "touch") || (this.device === "pad" && this.state && (this.state.down("RT") || this.state.down("L3")))); }

  /** O analógico nasce onde o polegar toca, dentro da área esquerda da tela. */
  bindTouch(stickEl, buttons) {
    const base = stickEl.firstElementChild; const knob = base.firstElementChild; const R = 48;
    let id = null; let cx = 0; let cy = 0;
    const move = (e) => {
      if (e.pointerId !== id) return;
      let dx = (e.clientX - cx) / R;
      let dy = (e.clientY - cy) / R;
      const n = Math.hypot(dx, dy);
      if (n > 1) { dx /= n; dy /= n; }
      this.stick.x = n < 0.2 ? 0 : dx; this.stick.y = n < 0.2 ? 0 : dy;
      knob.style.transform = `translate(${dx * 34}px, ${dy * 34}px)`;
    };
    const end = (e) => { if (e.pointerId !== id) return; id = null; this.stick.x = this.stick.y = 0; knob.style.transform = ""; base.style.transform = ""; stickEl.classList.remove("on"); };
    stickEl.addEventListener("pointerdown", (e) => {
      e.preventDefault(); if (id != null) return; this.saw("touch"); id = e.pointerId; try { stickEl.setPointerCapture(id); } catch { /* Ponteiro já solto. */ }
      base.style.transform = ""; const b = base.getBoundingClientRect(); const z = stickEl.getBoundingClientRect(); const fit = (v, a, n) => Math.max(a + 40, Math.min(a + n - 40, v)); cx = fit(e.clientX, z.left, z.width); cy = fit(e.clientY, z.top, z.height);
      base.style.transform = `translate(${cx - b.left - b.width / 2}px, ${cy - b.top - b.height / 2}px)`; stickEl.classList.add("on"); move(e);
    });
    stickEl.addEventListener("pointermove", move);
    stickEl.addEventListener("pointerup", end);
    stickEl.addEventListener("pointercancel", end);
    for (const b of buttons) {
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); this.saw("touch"); if (b.dataset.act === "act") this.held = true; this.emit(b.dataset.act); });
      for (const ev of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(ev, () => { if (b.dataset.act === "act") this.held = false; });
    }
  }
}
