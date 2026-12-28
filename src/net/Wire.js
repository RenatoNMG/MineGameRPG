/*
 * FIO — liga dois navegadores diretamente (WebRTC). Um serviço público de apresentação, o do PeerJS, só troca o aperto de mão
 * entre quem criou a sessão e quem digitou o código; depois disso o jogo vai de um aparelho ao outro, sem servidor nosso.
 * Com `?net=local` as abas do mesmo navegador conversam entre si: é assim que os testes jogam em dois sem internet.
 */
const SERVER = "wss://0.peerjs.com/peerjs"; const PREFIX = "minas-de-eldor-"; const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const ICE = [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun.cloudflare.com:3478" }]; // Só ligação direta: sem um servidor de retransmissão, algumas redes de celular não se alcançam.
const BLOCKED = "Os dois aparelhos se acharam, mas as redes não deixam um ligar no outro. Isso acontece em algumas redes de celular e de empresa. O mais garantido é os dois usarem o mesmo Wi-Fi.";
const PART = 14000; // Letras por pacote: abaixo do limite de todos os navegadores.
const random = (n, from) => Array.from(crypto.getRandomValues(new Uint32Array(n)), (v) => from[v % from.length]).join("");
export const newCode = () => random(6, LETTERS);
export const newKey = () => random(20, "abcdefghijklmnopqrstuvwxyz0123456789");
export const cleanCode = (t) => String(t).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
const local = () => new URLSearchParams(location.search).get("net") === "local";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Texto que vem de fora nunca vira HTML, e nenhuma chave mexe nos objetos do jogo. */
const tame = (k, v) => (k === "__proto__" || k === "constructor" || k === "prototype" ? undefined : typeof v === "string" ? v.replace(/</g, "‹").replace(/"/g, "”") : v);
/** Números com três casas: metade do tamanho e nada que se note. */
const trim = (k, v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v);

/** Conversa em mensagens JSON sobre um canal de texto; o que é grande vai em partes. */
export class Channel {
  constructor(raw, end) { this.raw = raw; this.end = end; this.parts = []; this.open = true; this.heard = performance.now(); this.onmessage = this.onclose = this.onpart = null; }
  send(o) { if (!this.open) return; const t = JSON.stringify(o, trim); try { for (let i = 0; i < t.length; i += PART) this.raw((i + PART >= t.length ? "." : "+") + t.slice(i, i + PART)); } catch { this.close(); } }
  take(t) {
    this.heard = performance.now(); if (typeof t !== "string") return; this.parts.push(t.slice(1)); if (t[0] === "+") { this.size = (this.size || 0) + t.length; if (this.size > 3e7) this.close(); else this.onpart?.(this.size); return; }
    const all = this.parts.join(""); this.parts = []; this.size = 0; let o; try { o = JSON.parse(all, tame); } catch { return; } this.onmessage?.(o);
  }
  close() { if (!this.open) return; this.open = false; this.end?.(); this.onclose?.(); }
}

/* ---------- Apresentação ---------- */
class Broker {
  constructor(id, key) { this.id = id; this.key = key; }
  open() {
    return new Promise((ok, no) => {
      const ws = (this.ws = new WebSocket(`${SERVER}?key=peerjs&id=${encodeURIComponent(this.id)}&token=${this.key}&version=1.5.4`)); const late = setTimeout(() => { no(new Error("O serviço que apresenta os jogadores não respondeu. Tente de novo em instantes.")); ws.close(); }, 12000);
      ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.type === "OPEN") { clearTimeout(late); this.beat = setInterval(() => this.send({ type: "HEARTBEAT" }), 5000); ok(this); } else if (m.type === "ID-TAKEN") { clearTimeout(late); no(Object.assign(new Error("Este código já está em uso."), { taken: true })); ws.close(); } else this.onmessage?.(m); };
      ws.onclose = ws.onerror = () => { clearTimeout(late); clearInterval(this.beat); no(new Error("Sem conexão com a internet, ou o serviço que apresenta os jogadores está fora do ar.")); const f = this.onclose; this.onclose = null; f?.(); };
    });
  }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  close() { this.onclose = null; clearInterval(this.beat); this.ws?.close(); }
}
/** Descrição completa, já com os caminhos de rede encontrados em até três segundos. */
const described = async (pc) => { await Promise.race([new Promise((r) => { const see = () => pc.iceGatheringState === "complete" && r(); pc.addEventListener("icegatheringstatechange", see); see(); }), wait(3000)]); return { type: pc.localDescription.type, sdp: pc.localDescription.sdp }; };
function channelOf(pc, dc) {
  const ch = new Channel((t) => dc.send(t), () => { try { dc.close(); } catch { /* já fechado */ } setTimeout(() => pc.close(), 200); }); dc.onmessage = (e) => ch.take(e.data); dc.onclose = () => ch.close(); pc.onconnectionstatechange = () => { if (["failed", "closed"].includes(pc.connectionState)) ch.close(); }; return ch;
}

/** Atende convidados neste código até `close()`. `on.peer(canal)` a cada um que chega; `on.state(texto, pronto)` conta como vai. */
export function listen(code, key, on) {
  if (local()) return listenLocal(code, on);
  let off = false; let broker = null; let tries = 0; const pcs = new Set();
  const greet = async (m) => {
    const sdp = m.payload?.sdp; if (m.type !== "OFFER" || !sdp || pcs.size > 12) return; const pc = new RTCPeerConnection({ iceServers: ICE }); pcs.add(pc); const drop = setTimeout(() => { if (pc.connectionState !== "connected") { pc.close(); pcs.delete(pc); } }, 40000);
    pc.ondatachannel = (e) => { const dc = e.channel; const ch = channelOf(pc, dc); const old = pc.onconnectionstatechange; pc.onconnectionstatechange = () => { old(); if (["failed", "closed"].includes(pc.connectionState)) pcs.delete(pc); }; const go = () => { clearTimeout(drop); on.peer(ch); }; if (dc.readyState === "open") go(); else dc.onopen = go; const end = ch.end; ch.end = () => { pcs.delete(pc); end(); }; };
    try { await pc.setRemoteDescription(sdp); await pc.setLocalDescription(await pc.createAnswer()); broker?.send({ type: "ANSWER", dst: m.src, payload: { sdp: await described(pc), type: "data", connectionId: m.payload.connectionId } }); } catch { pc.close(); pcs.delete(pc); }
  };
  (async function stay() {
    while (!off) {
      on.state(tries ? "Reconectando ao serviço de códigos…" : "Abrindo a sessão…", false); broker = new Broker(PREFIX + code, key);
      try { broker.onmessage = greet; const lost = new Promise((r) => { broker.onclose = r; }); await broker.open(); if (off) { broker.close(); return; } tries = 0; on.state("Sessão aberta: o código já funciona.", true); await lost; } catch (e) { if (off) return; on.state(e.message, false, e.taken); if (e.taken) return; }
      tries++; await wait(Math.min(20000, 1500 * tries));
    }
  })();
  return { close() { off = true; broker?.close(); setTimeout(() => { for (const pc of pcs) pc.close(); }, 400); } };
}

/** Bate à porta de uma sessão. Devolve o canal aberto ou falha com o motivo. */
export async function knock(code, on = () => {}, gone = () => false) {
  if (local()) return knockLocal(code); let met = false; on("Procurando a sessão…"); const broker = new Broker(PREFIX + "v-" + newKey(), newKey()); await broker.open(); const pc = new RTCPeerConnection({ iceServers: ICE });
  try {
    const dc = pc.createDataChannel("jogo", { ordered: true }); const ch = channelOf(pc, dc); const id = "dc_" + newKey();
    const open = new Promise((ok, no) => {
      dc.onopen = () => ok(ch); ch.onclose = () => no(new Error(BLOCKED));
      broker.onmessage = (m) => { if (m.type === "ANSWER" && m.payload?.sdp) { met = true; on("Sessão encontrada. Conectando…"); pc.setRemoteDescription(m.payload.sdp).catch(no); } if (m.type === "EXPIRE" || m.type === "LEAVE") no(new Error("Nenhuma sessão aberta com este código. Confira as letras e se a pessoa está com o jogo aberto.")); };
    });
    open.catch(() => {}); await pc.setLocalDescription(await pc.createOffer()); const sdp = await described(pc); if (gone()) throw new Error("Cancelado.");
    broker.send({ type: "OFFER", dst: PREFIX + code, payload: { sdp, type: "data", connectionId: id, label: "jogo", reliable: true, serialization: "raw" } });
    const got = await Promise.race([open, wait(30000).then(() => { throw new Error(met ? BLOCKED : "Ninguém respondeu. Confira o código e se a pessoa está com o jogo aberto."); })]); ch.onclose = null; return got;
  } catch (e) { pc.close(); throw e; } finally { broker.close(); }
}

/* ---------- Entre abas do mesmo navegador ---------- */
const bus = (code) => new BroadcastChannel("eldor-" + code);
function listenLocal(code, on) {
  const b = bus(code); const all = new Map();
  b.onmessage = ({ data: m }) => { if (m.to !== "host") return; if (m.k === "hi") { const ch = new Channel((t) => b.postMessage({ to: m.from, k: "t", t }), () => { all.delete(m.from); b.postMessage({ to: m.from, k: "bye" }); }); all.set(m.from, ch); b.postMessage({ to: m.from, k: "hi" }); on.peer(ch); } else if (m.k === "t") all.get(m.from)?.take(m.t); else all.get(m.from)?.close(); };
  setTimeout(() => on.state("Sessão aberta: o código já funciona.", true)); return { close() { setTimeout(() => b.close(), 100); } };
}
function knockLocal(code) {
  const b = bus(code); const me = newKey(); const ch = new Channel((t) => b.postMessage({ from: me, to: "host", k: "t", t }), () => { b.postMessage({ from: me, to: "host", k: "bye" }); setTimeout(() => b.close(), 100); });
  return new Promise((ok, no) => { const late = setTimeout(() => { b.close(); no(new Error("Nenhuma sessão aberta com este código. Confira as letras e se a pessoa está com o jogo aberto.")); }, 1500); b.onmessage = ({ data: m }) => { if (m.to !== me) return; if (m.k === "hi") { clearTimeout(late); ok(ch); } else if (m.k === "t") ch.take(m.t); else ch.close(); }; b.postMessage({ from: me, to: "host", k: "hi" }); });
}
