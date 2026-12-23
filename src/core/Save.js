/* SAVE — um registro por modo de jogo. A Fogueira mantém a chave antiga; mudou o formato? Aumente a versão. */
const KEYS = { fire: "minegame-civilizacao-save", city: "minegame-cidade-save" };
const VERSION = { fire: [1, 2], city: [1] };

export function readSave(kind = "fire") {
  try {
    const data = JSON.parse(localStorage.getItem(KEYS[kind]));
    return VERSION[kind].includes(data?.version) ? data : null;
  } catch { return null; }
}
export function writeSave(kind, data) {
  try { localStorage.setItem(KEYS[kind], JSON.stringify({ version: VERSION[kind].at(-1), ...data })); return true; } catch { return false; }
}
export function clearSave(kind) { try { localStorage.removeItem(KEYS[kind]); } catch { /* armazenamento bloqueado */ } }
