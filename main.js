import { Game } from "./src/Game.js";
import { readSave } from "./src/core/Save.js";

const game = new Game(document.getElementById("game"));
window.minegame = game; // Usado pelos testes automatizados e útil para depurar.

// Com gente na sessão o mundo não pode parar quando a aba some: um relógio à parte continua batendo.
const tick = new Worker(URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 50)"], { type: "text/javascript" })));
tick.onmessage = () => { if (document.hidden && game.session?.far.length) loopHidden(performance.now()); };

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
      if (game.online) return; // Recarregar agora derrubaria a sessão; fica para depois.
      if (game.mode === "play") { game.save(); sessionStorage.setItem("minegame-resume", "1"); }
      window.location.reload();
    }
  } catch { /* Falhas de rede não interrompem o jogo. */ }
}
checkForNewBuild();
window.setInterval(checkForNewBuild, 60000);
const back = sessionStorage.getItem("minegame-resume");
if (back) { sessionStorage.removeItem("minegame-resume"); if (readSave()) game.start(true); }

document.addEventListener("visibilitychange", () => { if (document.hidden) { for (const q of game.seats) q.input.reset(); game.save(); } });
window.addEventListener("pagehide", () => { game.save(); game.session?.close(); game.session = null; game.link?.close(); });

let previous = 0;
function loopHidden(now) { const dt = Math.min((now - previous) / 1000, 0.25); previous = now; game.frame(dt); }
function loop(now) {
  const dt = previous ? Math.min((now - previous) / 1000, 0.05) : 0;
  previous = now;
  requestAnimationFrame(loop); // Agendado antes: um erro isolado não congela o jogo.
  game.frame(dt);
}
requestAnimationFrame(loop);
