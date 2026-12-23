/*
 * CONTROLES (Gamepad API) — lê o estado dos controles uma vez por quadro e entrega eixos e botões recém-apertados.
 * Mapa padrão "standard" do navegador, o mesmo do controle de Xbox.
 */
export const BUTTONS = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const DEAD = 0.22;
const curve = (x, y) => { const n = Math.hypot(x, y); if (n < DEAD) return { x: 0, y: 0 }; const k = Math.min(1, (n - DEAD) / (1 - DEAD)) / n; return { x: x * k, y: y * k }; };

export class Pads {
  constructor() { this.last = new Map(); this.states = []; }
  static raw() { try { return [...(navigator.getGamepads?.() || [])].filter((p) => p && p.connected !== false && p.buttons.length >= 12); } catch { return []; } }

  poll() {
    this.states = Pads.raw().map((p) => {
      const down = p.buttons.map((b) => b.pressed || b.value > 0.45);
      const was = this.last.get(p.index) || [];
      this.last.set(p.index, down);
      const s = { index: p.index, id: p.id, raw: p, move: curve(p.axes[0] || 0, p.axes[1] || 0), look: curve(p.axes[2] || 0, p.axes[3] || 0), down: (n) => !!down[BUTTONS[n]], hit: (n) => !!down[BUTTONS[n]] && !was[BUTTONS[n]] };
      s.active = down.some(Boolean) || !!(s.move.x || s.move.y || s.look.x || s.look.y);
      return s;
    });
    return this.states;
  }
  get(index) { return this.states.find((s) => s.index === index) || null; }
}

/** Vibração curta: sinal de esforço ou de recusa. Nem todo navegador oferece. */
export function rumble(state, strong = 0.3, ms = 70) { state?.raw.vibrationActuator?.playEffect?.("dual-rumble", { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.7 }).catch(() => {}); }
