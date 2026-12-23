import { createSim, summary, dump } from "./sim.js";
onmessage = ({ data: { seed, days } }) => {
  try {
    const t0 = performance.now();
    const s = createSim(seed);
    let line = `#${seed}`;
    for (let d = 1; d <= days; d++) { s.advance(24); if (d % 40 === 0) line += ` | d${d} e${s.era} p${s.people.length} j${Math.round(s.avgJoy)} n${s.market.level.toFixed(1)} t${s.techs.size}`; }
    const eras = s.eraAt.map((t) => Math.round(t / 24));
    postMessage({ seed, eras, pop: s.people.length, era: s.era, level: s.market.level, deaths: s.deaths, text: `${line}\n  eras ${eras} mortes ${JSON.stringify(s.deaths)} ${Math.round(performance.now() - t0)}ms`, full: summary(s) + "\n" + dump(s) });
  } catch (e) { postMessage({ seed, text: e.stack, error: true }); }
};
