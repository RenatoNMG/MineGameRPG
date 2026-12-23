/* ERAS — o que cada passagem exige. `coin` é o nome do dinheiro na época. */
export const ERAS = [
  { n: 1, name: "Era Primitiva", place: "Acampamento", coin: ["concha", "conchas"], accent: "#e0a35a", text: "Fogo, frutas e pedra lascada." },
  { n: 2, name: "Era Tribal", place: "Aldeia", coin: ["concha", "conchas"], accent: "#d3b04a", text: "A terra passa a ser cultivada e a aldeia cria raízes.",
    need: { pop: 10, techs: 4, built: { field: 1, shelter: 2 } } },
  { n: 3, name: "Era Artesanal", place: "Povoado", coin: ["cobre", "cobres"], accent: "#e08a5c", text: "Cada um com seu ofício. O comércio floresce.",
    need: { pop: 18, techs: 5, built: { workshop: 1, market: 1, pasture: 1 } } },
  { n: 4, name: "Era Medieval", place: "Vila", coin: ["prata", "pratas"], accent: "#d8655f", text: "Mercados, leis e muros de pedra.",
    need: { pop: 30, techs: 5, built: { mine: 1, smithy: 1, bakery: 1 } } },
  { n: 5, name: "Era Industrial", place: "Cidade", coin: ["libra", "libras"], accent: "#c9a37c", text: "O carvão move o mundo e as chaminés mudam o céu.",
    need: { pop: 46, techs: 5, built: { school: 1, townhall: 1 } } },
  { n: 6, name: "Era Moderna", place: "Metrópole", coin: ["crédito", "créditos"], accent: "#6cc3cf", text: "Luz elétrica, concreto e informação.",
    need: { pop: 64, techs: 5, built: { factory: 2 } } }
];
export const eraOf = (n) => ERAS[n - 1];
