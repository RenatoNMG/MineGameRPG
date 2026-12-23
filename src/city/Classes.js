import { CLASSES } from "../data/companies.js";
import { ADULT } from "../sim/People.js";

/*
 * CLASSES SOCIAIS — ninguém nasce preso a uma: a classe sai do patrimônio, da renda e do teto, medidos em dias de salário.
 * Ela decide onde a pessoa mora, o que compra, que móveis deseja, se investe e quanto paga de imposto.
 */
export const unit = (s) => Math.max(8, s.wageAvg * 8);
export const classOf = (p) => CLASSES[p.cls || 0];
export const companiesOf = (s, p) => s.buildings.filter((b) => b.biz && s.bossId(b) === p.id);

export function classFor(s, p) {
  const u = unit(s); const net = s.wealthOf(p) / u; const day = (p.income || 0) / u;
  let k = 0; CLASSES.forEach((c, i) => { if (net >= c.at) k = i; });
  // Salário alto sustenta uma vida melhor do que o patrimônio sozinho diria; miséria é não ter teto nem reserva.
  if (k < 2 && day > 0.7 && p.home != null) k = 2; if (k < 3 && day > 1.7 && p.home != null) k = 3;
  if (k === 7 && companiesOf(s, p).length < 3) k = 6;
  if (p.home == null && k < 3) k = net < 1 ? 0 : Math.min(k, 1);
  return k;
}
export function classesDaily(s) {
  s.classes = CLASSES.map(() => 0);
  for (const p of s.people) {
    if (p.age < ADULT) { const g = s.person(p.guardian); p.cls = g?.cls ?? 1; s.classes[p.cls]++; continue; }
    const now = classFor(s, p); const was = p.cls;
    // Subir ou cair leva alguns dias: um dia bom não muda a vida de ninguém.
    p.clsDrift = now === was ? 0 : (p.clsDrift || 0) + Math.sign(now - was);
    if (was == null) p.cls = now; else if (Math.abs(p.clsDrift) >= 3) {
      p.cls = was + Math.sign(now - was); p.clsDrift = 0;
      if (p.you) { s.log(`Você agora é da ${p.cls > was ? "classe acima" : "classe abaixo"}: ${CLASSES[p.cls].name}.`, p.cls > was ? "gov" : "bad"); s.emit("class", { p, up: p.cls > was }); } else if (p.cls >= 5 && p.cls > was) s.log(`${p.name} ${p.family} enriqueceu: agora está entre os ${CLASSES[p.cls].name.toLowerCase()}.`, "people"); else if (p.cls <= 1 && p.cls < was) s.log(`${p.name} ${p.family} empobreceu.`, "people");
      s.moves[p.cls > was ? "up" : "down"]++;
    }
    s.classes[p.cls]++;
  }
}
