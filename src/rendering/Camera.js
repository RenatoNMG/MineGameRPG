import { clamp } from "../core/util.js";

const TURN = Math.PI * 2;
/** Menor caminho entre dois ângulos. */
export const arc = (a) => { const v = ((a % TURN) + TURN) % TURN; return v > Math.PI ? v - TURN : v; };
const KEY = "minegame-view";

/*
 * CÂMERA DE UM JOGADOR — guarda duas vistas: a de cima (x, y: canto da tela no mundo) e a de trás (px, py: quem ela segue;
 * yaw: para onde olha, com 0 no sul e π no norte; pitch: quanto se inclina para baixo). O desenho plano só usa a de cima.
 */
export class Camera {
  constructor() {
    this.x = 0; this.y = 0; this.w = 960; this.h = 540; this.lx = 0; this.ly = 0;
    this.px = 0; this.py = 0; this.yaw = Math.PI; this.pitch = 0.3; this.goal = null; this.still = 9;
    try { this.behind = localStorage.getItem(KEY) !== "top"; } catch { this.behind = true; }
  }
  flip() { this.behind = !this.behind; try { localStorage.setItem(KEY, this.behind ? "behind" : "top"); } catch { /* Sem armazenamento, a escolha vale só agora. */ } }
  /** Gira pela mão do jogador, em radianos. */
  turn(side, down) { this.yaw = arc(this.yaw - side); this.pitch = clamp(this.pitch + down, 0.06, 1.2); this.goal = null; this.still = 0; }
  /** Quem anda de lado leva a câmera para as costas aos poucos. Andando de frente ou de ré, ela não mexe. */
  trail(way, dt) { if (this.still > 1.2 && this.goal == null) this.yaw = arc(this.yaw + Math.sin(arc(way - this.yaw)) * 0.7 * dt); }

  /** `look` (analógico direito) desloca a vista de cima até 45% da tela e ela volta quando se solta. */
  follow(target, world, dt = 1, look = null) {
    const k = 1 - Math.exp(-9 * dt);
    const q = 1 - Math.exp(-5 * dt);
    this.lx += ((look?.x || 0) * this.w * 0.45 - this.lx) * q;
    this.ly += ((look?.y || 0) * this.h * 0.45 - this.ly) * q;
    // Mapa menor que a tela fica centralizado.
    const fit = (v, view, size) => (size <= view ? (size - view) / 2 : Math.max(0, Math.min(size - view, v)));
    const tx = fit(target.x + this.lx - this.w / 2, this.w, world.width);
    const ty = fit(target.y + this.ly - 16 - this.h / 2, this.h, world.height);
    this.x += (tx - this.x) * k;
    this.y += (ty - this.y) * k;
    const far = Math.hypot(target.x - this.px, target.y - this.py) > 160; const j = far ? 1 : 1 - Math.exp(-16 * dt);
    this.px += (target.x - this.px) * j; this.py += (target.y - this.py) * j; this.still += dt;
    if (this.goal != null) { const a = arc(this.goal - this.yaw); this.yaw = arc(this.yaw + a * (1 - Math.exp(-9 * dt))); if (Math.abs(a) < 0.02) this.goal = null; }
  }
}
