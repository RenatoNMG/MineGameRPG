export class Camera {
  constructor() { this.x = 0; this.y = 0; this.w = 960; this.h = 540; }

  follow(target, world, dt = 1) {
    const k = 1 - Math.exp(-9 * dt);
    // Mapa menor que a tela fica centralizado.
    const fit = (v, view, size) => (size <= view ? (size - view) / 2 : Math.max(0, Math.min(size - view, v)));
    const tx = fit(target.x - this.w / 2, this.w, world.width);
    const ty = fit(target.y - 16 - this.h / 2, this.h, world.height);
    this.x += (tx - this.x) * k;
    this.y += (ty - this.y) * k;
  }
}
