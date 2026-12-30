// Voegt het rooster (code) en de taken (AI) samen tot één plan.

import { verdeelTaken } from "./ai.js";
import { maakBlokken, maakSessies } from "./rooster.js";
import { ApiFout } from "./validatie.js";

export async function maakPlan(env, aanvraag) {
  const sessies = maakSessies(aanvraag);
  if (sessies.length === 0) {
    throw new ApiFout(422, "geen_vrije_tijd", "Tussen de start en de deadline valt geen enkele dag met vrije tijd.");
  }
  const ai = await verdeelTaken(env, aanvraag, sessies);

  const weken = [];
  sessies.forEach(({ week, datum, dag, minuten }, i) => {
    if (weken.at(-1)?.week !== week) weken.push({ week, minuten: 0, sessies: [] });
    const huidige = weken.at(-1);
    huidige.minuten += minuten;
    huidige.sessies.push({ datum, dag, minuten, taak: ai.taken[i].taak, blokken: maakBlokken(minuten) });
  });

  return {
    doel: aanvraag.doel,
    soort: aanvraag.soort,
    start: aanvraag.start,
    deadline: aanvraag.deadline,
    haalbaarheid: { oordeel: ai.haalbaarheid, uitleg: ai.uitleg },
    totaal_minuten: weken.reduce((som, week) => som + week.minuten, 0),
    weken,
    tips: ai.tips,
    meta: {
      taal: aanvraag.taal,
      model: env.MODEL,
      let_op: "Taken, tips en haalbaarheid zijn gemaakt met AI. Pas ze aan waar nodig.",
    },
  };
}
