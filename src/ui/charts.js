import { num } from "./html.js";

/* GRÁFICOS — linhas de série única, uma medida por quadro. Passe o mouse para ler; a tabela mostra os mesmos números. */
const W = 300;
const H = 110;
const store = new Map();

function niceMax(v) { const p = 10 ** Math.floor(Math.log10(Math.max(1, v))); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= v) || v; }

export function lineChart(id, title, points, { suffix = "", digits = 0, label = (p) => p.x } = {}) {
  if (points.length < 2) return `<figure class="chart"><figcaption><b>${title}</b></figcaption><p class="none">Os números aparecem a partir do segundo dia.</p></figure>`;
  const max = niceMax(Math.max(...points.map((p) => p.y), 1));
  const px = (i) => 34 + (i / (points.length - 1)) * (W - 42);
  const py = (y) => H - 14 - (Math.max(0, y) / max) * (H - 24);
  store.set(id, { points, px, py, suffix, digits, label });
  const last = points[points.length - 1];
  return `<figure class="chart" data-chart="${id}"><figcaption><b>${title}</b><span>${num(last.y, digits)}${suffix}</span></figcaption>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}: agora ${num(last.y, digits)}${suffix}">
      ${[0, 0.5, 1].map((k) => `<line class="grid-line" x1="34" x2="${W - 8}" y1="${py(max * k)}" y2="${py(max * k)}"/><text x="30" y="${py(max * k) + 3}">${num(max * k, max < 4 ? 1 : 0)}</text>`).join("")}
      <polyline points="${points.map((p, i) => `${px(i).toFixed(1)},${py(p.y).toFixed(1)}`).join(" ")}"/>
      <circle class="end" cx="${px(points.length - 1)}" cy="${py(last.y)}" r="4"/>
      <g class="cross" hidden><line y1="8" y2="${H - 14}"/><circle r="4"/></g>
    </svg><output hidden></output></figure>`;
}

export function bindCharts(root) {
  const clear = () => root.querySelectorAll(".chart .cross, .chart output").forEach((e) => e.setAttribute("hidden", ""));
  root.addEventListener("pointermove", (e) => {
    const fig = e.target.closest?.("[data-chart]");
    clear();
    const c = fig && store.get(fig.dataset.chart);
    if (!c) return;
    const svg = fig.querySelector("svg");
    const b = svg.getBoundingClientRect();
    const k = ((e.clientX - b.left) / b.width) * W;
    const i = Math.max(0, Math.min(c.points.length - 1, Math.round(((k - 34) / (W - 42)) * (c.points.length - 1))));
    const p = c.points[i];
    const g = svg.querySelector(".cross");
    g.removeAttribute("hidden");
    g.firstElementChild.setAttribute("x1", c.px(i)); g.firstElementChild.setAttribute("x2", c.px(i));
    g.lastElementChild.setAttribute("cx", c.px(i)); g.lastElementChild.setAttribute("cy", c.py(p.y));
    const o = fig.querySelector("output");
    o.removeAttribute("hidden");
    o.textContent = `${c.label(p)}: ${num(p.y, c.digits)}${c.suffix}`;
  });
  root.addEventListener("pointerleave", clear);
}
