import { Renderer } from "../rendering/Renderer.js";
import { Renderer3D } from "./Renderer3D.js";

/** A cena é 3D. Sem placa de vídeo com WebGL2 (ou com ?2d no endereço), o jogo segue inteiro no desenho plano. ?3d força o 3D. */
export function makeRenderer(canvas, root) {
  const ask = new URLSearchParams(location.search);
  if (!ask.has("2d")) {
    try { return new Renderer3D(canvas, root, ask.has("3d")); } catch (e) {
      console.warn("Sem 3D neste aparelho; usando o desenho plano.", e.message);
      if (canvas.getContext("webgl2")) { const c = canvas.cloneNode(); canvas.replaceWith(c); return new Renderer(c, root); }
    }
  }
  return new Renderer(canvas, root);
}
