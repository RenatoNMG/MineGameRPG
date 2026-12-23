/* PINTURA — pixel art desenhada por código. 1 pixel de arte = 2 pixels do mundo. */
export const PX = 2;

function surface(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}

export function brush(ctx, ox = 0, oy = 0) {
  const p = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(Math.round(x) + ox, Math.round(y) + oy, w, h); };
  p.dot = (x, y, color) => p(x, y, 1, 1, color);
  p.oval = (cx, cy, rx, ry, color) => {
    for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) {
      const half = rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2));
      const x0 = Math.round(cx - half);
      const x1 = Math.round(cx + half);
      if (x1 >= x0) p(x0, y, x1 - x0 + 1, 1, color);
    }
  };
  p.line = (x0, y0, x1, y1, color, t = 1) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) p(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, t, t, color);
  };
  return p;
}

/** Cria um sprite com contorno escuro de 1 pixel. */
export function sprite(w, h, draw, outline = "#15120f") {
  const c = surface(w + 2, h + 2);
  const ctx = c.getContext("2d", { willReadFrequently: true });
  draw(brush(ctx, 1, 1));
  if (outline) {
    const img = ctx.getImageData(0, 0, c.width, c.height);
    const a = (x, y) => x >= 0 && y >= 0 && x < c.width && y < c.height && img.data[(y * c.width + x) * 4 + 3] > 200;
    ctx.fillStyle = outline;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
      if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

const whites = new WeakMap();
export function white(spr) {
  if (!whites.has(spr)) {
    const c = surface(spr.width, spr.height);
    const x = c.getContext("2d");
    x.drawImage(spr, 0, 0);
    x.globalCompositeOperation = "source-in";
    x.fillStyle = "#fff";
    x.fillRect(0, 0, c.width, c.height);
    whites.set(spr, c);
  }
  return whites.get(spr);
}

/** Desenha apoiado na base: (x, y) é o ponto entre os pés. */
export function stamp(ctx, spr, x, y, { flip = false, scale = PX, sx = 1, sy = 1, flash = false, alpha = 1 } = {}) {
  const w = spr.width * scale * sx;
  const h = spr.height * scale * sy;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(Math.round(x), Math.round(y + scale));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(flash ? white(spr) : spr, Math.round(-w / 2), Math.round(-h), Math.round(w), Math.round(h));
  ctx.restore();
}

const cache = new Map();
export function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return "#" + [n >> 16, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, "0")).join("");
}
