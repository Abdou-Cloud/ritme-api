// Het rooster: welke dagen, hoeveel minuten en welke pauzes. Dit is gewone code
// en geen AI, zodat datums en minuten altijd kloppen met wat de gebruiker opgaf.

export const DAGEN = ["ma", "di", "wo", "do", "vr", "za", "zo"];

const DAG_MS = 86_400_000;
const FOCUS = 25;
const PAUZE = 5;
const KORTSTE_SESSIE = 10;

// Welk deel van de vrije tijd je per week gebruikt. Een gewoonte bouw je trager op.
const OPBOUW = {
  studie: [0.8, 1, 1, 1],
  gewoonte: [0.5, 0.7, 0.85, 1],
};

const naarMs = (datum) => Date.parse(`${datum}T00:00:00Z`);
const naarDatum = (ms) => new Date(ms).toISOString().slice(0, 10);

export const dagenTussen = (van, tot) => Math.round((naarMs(tot) - naarMs(van)) / DAG_MS);
export const plusDagen = (datum, aantal) => naarDatum(naarMs(datum) + aantal * DAG_MS);

export function isDatum(waarde) {
  if (typeof waarde !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(waarde)) return false;
  const ms = naarMs(waarde);
  // 2027-02-30 bestaat niet: na omrekenen moet dezelfde datum overblijven.
  return !Number.isNaN(ms) && naarDatum(ms) === waarde;
}

export function vandaagInBrussel(nu = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Brussels",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(nu);
}

// Wisselt 25 minuten werken af met 5 minuten pauze. Samen precies `minuten`.
// Een restje van minder dan 10 minuten werk komt bij het vorige blok.
export function maakBlokken(minuten) {
  const blokken = [];
  let over = minuten;
  while (over >= FOCUS + PAUZE + KORTSTE_SESSIE) {
    blokken.push({ type: "focus", minuten: FOCUS }, { type: "pauze", minuten: PAUZE });
    over -= FOCUS + PAUZE;
  }
  blokken.push({ type: "focus", minuten: over });
  return blokken;
}

export function maakSessies({ soort, start, deadline, vrije_minuten }) {
  const sessies = [];
  for (let i = 0; i <= dagenTussen(start, deadline); i++) {
    const datum = plusDagen(start, i);
    const dag = DAGEN[(new Date(naarMs(datum)).getUTCDay() + 6) % 7];
    const vrij = vrije_minuten[dag] ?? 0;
    if (vrij === 0) continue;
    const week = Math.floor(i / 7) + 1;
    const minuten = Math.max(KORTSTE_SESSIE, Math.floor((vrij * OPBOUW[soort][week - 1]) / 5) * 5);
    sessies.push({ nr: sessies.length + 1, week, datum, dag, minuten });
  }
  return sessies;
}
