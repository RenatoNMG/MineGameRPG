import { isSolidTile, tileCost } from "./tiles.js";

/* CAMINHOS — A* sobre os tiles, preferindo trilhas e estradas. Reaproveita os vetores entre buscas. */
export class PathFinder {
  constructor(world) {
    this.w = world;
    const n = world.cols * world.rows;
    this.g = new Float32Array(n);
    this.from = new Int32Array(n);
    this.mark = new Uint32Array(n);
    this.closed = new Uint32Array(n);
    this.run = 0;
  }

  /** Lista de índices de tile até ficar a `near` tiles do alvo, ou null. */
  find(c0, r0, c1, r1, near = 0) {
    const { w, g, from, mark, closed } = this;
    const { cols, rows } = w;
    const run = ++this.run;
    const heap = [];
    const push = (f, k) => { let i = heap.push([f, k]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= f) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) { const l = i * 2 + 1; if (l >= heap.length) break; const m = l + 1 < heap.length && heap[l + 1][0] < heap[l][0] ? l + 1 : l; if (heap[m][0] >= heap[i][0]) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; }
      }
      return top[1];
    };
    const h = (c, r) => Math.hypot(c - c1, r - r1) * 0.6;
    const s = r0 * cols + c0;
    g[s] = 0; from[s] = -1; mark[s] = run;
    push(h(c0, r0), s);
    for (let guard = 0; heap.length && guard < 24000; guard++) {
      const k = pop();
      if (closed[k] === run) continue;
      closed[k] = run;
      const c = k % cols;
      const r = (k - c) / cols;
      if (Math.abs(c - c1) <= near && Math.abs(r - r1) <= near) {
        const out = [];
        for (let i = k; i !== -1; i = from[i]) out.push(i);
        return out.reverse();
      }
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue;
        const x = c + a;
        const y = r + b;
        if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
        const q = y * cols + x;
        if (closed[q] === run || w.solid[q]) continue;
        if (a && b && (w.solid[r * cols + x] || w.solid[y * cols + c])) continue;
        const cost = g[k] + tileCost(w.tiles[q]) * (a && b ? 1.414 : 1);
        if (mark[q] === run && g[q] <= cost) continue;
        g[q] = cost; from[q] = k; mark[q] = run;
        push(cost + h(x, y), q);
      }
    }
    return null;
  }
}
export { isSolidTile };
