import { Game } from "./src/Game.js";

const canvas = document.getElementById("game-canvas");
const game = new Game(canvas);
window.minegame = game; // Usado pelos testes automatizados e útil para depurar.

// Detecta uma nova publicação do GitHub Pages: salva antes de recarregar para não perder progresso.
let deployed = null;
async function checkForNewBuild() {
  try {
    const response = await fetch("./version.json?ts=" + Date.now(), { cache: "no-store" });
    if (!response.ok) return;
    const { version } = await response.json();
    if (!version) return;
    if (deployed === null) deployed = version;
    else if (version !== deployed) {
      if (game.mode === "play") { game.save(); sessionStorage.setItem("minegame-resume", "1"); }
      window.location.reload();
    }
  } catch { /* Falhas de rede não interrompem o jogo. */ }
}
checkForNewBuild();
window.setInterval(checkForNewBuild, 60000);
if (sessionStorage.getItem("minegame-resume")) { sessionStorage.removeItem("minegame-resume"); game.start(true); }

document.addEventListener("visibilitychange", () => { if (document.hidden) { game.input.reset(); game.save(); } });
window.addEventListener("pagehide", () => game.save());

let previous = 0;
function loop(now) {
  const dt = previous ? Math.min((now - previous) / 1000, 0.05) : 0;
  previous = now;
  requestAnimationFrame(loop); // Agendado antes: um erro isolado não congela o jogo.
  game.frame(dt);
}
requestAnimationFrame(loop);
