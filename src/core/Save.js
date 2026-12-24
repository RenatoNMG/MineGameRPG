/* SAVE — um único registro. Mudou o formato? Aumente a versão. Os jogos dos modos antigos não têm como continuar aqui e são apagados. */
const KEY = "minegame-fronteira-save";
const OLD = ["minegame-civilizacao-save", "minegame-cidade-save"];
const VERSION = 1;
try { for (const k of OLD) localStorage.removeItem(k); } catch { /* armazenamento bloqueado */ }

export function readSave() {
  try { const data = JSON.parse(localStorage.getItem(KEY)); return data?.version === VERSION ? data : null; } catch { return null; }
}
export function writeSave(data) { try { localStorage.setItem(KEY, JSON.stringify({ version: VERSION, ...data })); return true; } catch { return false; } }
export function clearSave() { try { localStorage.removeItem(KEY); } catch { /* armazenamento bloqueado */ } }
