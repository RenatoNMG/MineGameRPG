/* SAVE — um único registro no navegador. Mudou o formato ou a ordem dos mapas? Aumente a versão. */
const KEY = "minegame-civilizacao-save";
export const SAVE_VERSION = 1;

export function readSave() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    return data?.version === SAVE_VERSION ? data : null;
  } catch { return null; }
}
export function writeSave(data) {
  try { localStorage.setItem(KEY, JSON.stringify({ version: SAVE_VERSION, ...data })); return true; } catch { return false; }
}
export function clearSave() { try { localStorage.removeItem(KEY); } catch { /* armazenamento bloqueado */ } }
