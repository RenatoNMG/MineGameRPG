export class Camera {
  constructor() { this.x = 0; this.y = 0; this.w = 960; this.h = 540; this.lx = 0; this.ly = 0; }

  /** `look` (analógico direito) desloca a vista até 45% da tela e ela volta quando se solta. */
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
  }
}
