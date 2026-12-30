import { DAGEN } from "./rooster.js";
import { MAX_DAGEN, MAX_DOEL, MAX_MINUTEN, MIN_DOEL } from "./validatie.js";
import { voorbeeld } from "./voorbeeld.js";

const DAGNAMEN = ["Maandag", "Dinsdag", "Woensdag", "Donderdag", "Vrijdag", "Zaterdag", "Zondag"];

const STIJL = `
  :root { color-scheme: light dark; --tekst: light-dark(#1b2320, #e4eae7); --zacht: light-dark(#55625c, #a3b0aa); --rand: light-dark(#d3dad6, #36413c); --vlak: light-dark(#f2f5f3, #1d2421); --accent: light-dark(#14603f, #7fd1a8); --opaccent: light-dark(#fff, #10241a); --pauze: light-dark(#c4d6cc, #3f5a4d); --fout: light-dark(#a3261b, #ff9c90); }
  * { box-sizing: border-box; }
  body { margin: 0 auto; max-width: 46rem; padding: 2.5rem 1.25rem 4rem; font: 1rem/1.6 system-ui, sans-serif; background: light-dark(#fff, #141917); color: var(--tekst); }
  h1 { font-size: 2rem; line-height: 1.2; margin: 0 0 .5rem; }
  h2 { font-size: 1.35rem; line-height: 1.3; margin: 3rem 0 .75rem; }
  h3 { font-size: 1.05rem; margin: 2rem 0 0; display: flex; justify-content: space-between; gap: 1rem; }
  h3 span, .zacht { color: var(--zacht); font-weight: 400; }
  a { color: var(--accent); }
  p { margin: .5rem 0; }
  form { display: grid; gap: 1.25rem; margin-top: 1.75rem; }
  label, legend { font-weight: 600; }
  legend { padding: 0; }
  fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
  input, select { display: block; width: 100%; margin-top: .3rem; min-height: 2.9rem; font: inherit; font-weight: 400; color: inherit; background: light-dark(#fff, #141917); border: 1px solid var(--rand); border-radius: 6px; padding: .55rem .7rem; }
  .drie { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: 1rem; }
  .dagen { display: grid; grid-template-columns: repeat(auto-fit, minmax(5.4rem, 1fr)); gap: .6rem; margin-top: .4rem; }
  .dagen label { font-weight: 400; font-size: .9rem; }
  button { justify-self: start; font: inherit; font-weight: 600; padding: .65rem 1.2rem; border: 0; border-radius: 6px; background: var(--accent); color: var(--opaccent); cursor: pointer; }
  button:disabled { opacity: .6; cursor: wait; }
  :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .fout { color: var(--fout); font-weight: 600; }
  .sessies { list-style: none; margin: .5rem 0 0; padding: 0; }
  .sessies li { display: grid; grid-template-columns: 7rem 1fr; gap: .25rem 1rem; padding: .9rem 0; border-top: 1px solid var(--rand); }
  .datum { font-weight: 600; }
  .datum span { display: block; }
  .taak { font-size: 1.05rem; line-height: 1.45; }
  .balk { display: flex; gap: 3px; height: .5rem; margin: .6rem 0 .3rem; }
  .balk i { border-radius: 2px; background: var(--accent); }
  .balk i.pauze { background: var(--pauze); }
  .blokken { font-size: .875rem; }
  pre, code { font-family: ui-monospace, monospace; font-size: .875rem; }
  pre { background: var(--vlak); border-radius: 6px; padding: 1rem; margin: .5rem 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  summary { cursor: pointer; font-weight: 600; }
  details { margin-top: 2rem; }
  table { border-collapse: collapse; width: 100%; }
  th, td { text-align: left; vertical-align: top; padding: .5rem .75rem .5rem 0; border-bottom: 1px solid var(--rand); }
  @media (max-width: 30rem) { .sessies li { grid-template-columns: 1fr; } .datum span { display: inline; margin-left: .5rem; } }
`;

// Draait in de browser. Zet alle tekst met textContent, nooit als HTML,
// want het doel en de taken zijn niet te vertrouwen invoer.
const SCRIPT = `
  const $ = (id) => document.getElementById(id);
  const maak = (soort, tekst = "", klasse = "") => {
    const el = document.createElement(soort);
    el.textContent = tekst;
    if (klasse) el.className = klasse;
    return el;
  };
  const duur = (minuten) => {
    const uren = Math.floor(minuten / 60);
    const rest = minuten % 60;
    return [uren && uren + " uur", rest && rest + " min"].filter(Boolean).join(" ");
  };
  const datum = (iso, opties) =>
    new Intl.DateTimeFormat("nl-BE", { timeZone: "UTC", ...opties }).format(new Date(iso + "T00:00:00Z"));
  const OORDEEL = { "goed": "Haalbaar", "krap": "Krap", "niet haalbaar": "Niet haalbaar" };

  function toonSessie(sessie) {
    const li = maak("li");
    const wanneer = maak("div", datum(sessie.datum, { weekday: "short", day: "numeric", month: "short" }), "datum");
    wanneer.append(maak("span", duur(sessie.minuten), "zacht"));
    const wat = maak("div");
    const balk = maak("div", "", "balk");
    balk.setAttribute("aria-hidden", "true");
    for (const blok of sessie.blokken) {
      const deel = maak("i", "", blok.type);
      deel.style.flex = blok.minuten + " 0 0";
      balk.append(deel);
    }
    const blokken = sessie.blokken.map((b) => b.minuten + " min " + (b.type === "focus" ? "werken" : "pauze"));
    wat.append(maak("div", sessie.taak, "taak"), balk, maak("div", blokken.join(", "), "blokken zacht"));
    li.append(wanneer, wat);
    return li;
  }

  function toonPlan(plan) {
    const aantal = plan.weken.reduce((som, week) => som + week.sessies.length, 0);
    const dag = { day: "numeric", month: "long" };
    const delen = [
      maak("h2", plan.doel),
      maak("p", datum(plan.start, dag) + " tot " + datum(plan.deadline, dag) + ", " + aantal +
        (aantal === 1 ? " sessie, " : " sessies, ") + duur(plan.totaal_minuten) + " in totaal", "zacht"),
    ];
    const oordeel = maak("p");
    oordeel.append(maak("strong", OORDEEL[plan.haalbaarheid.oordeel] + ". "), plan.haalbaarheid.uitleg);
    delen.push(oordeel);
    for (const week of plan.weken) {
      const kop = maak("h3", "Week " + week.week);
      kop.append(maak("span", duur(week.minuten)));
      const lijst = maak("ul", "", "sessies");
      lijst.append(...week.sessies.map(toonSessie));
      delen.push(kop, lijst);
    }
    const tips = maak("ul");
    tips.append(...plan.tips.map((tip) => maak("li", tip)));
    if (plan.tips.length) delen.push(maak("h3", "Tips"), tips);
    delen.push(maak("p", plan.meta.let_op, "zacht"));
    $("plan").replaceChildren(...delen);
  }

  $("formulier").addEventListener("submit", async (gebeurtenis) => {
    gebeurtenis.preventDefault();
    const vrij = {};
    for (const veld of document.querySelectorAll("[data-dag]")) {
      if (Number(veld.value) > 0) vrij[veld.dataset.dag] = Number(veld.value);
    }
    const aanvraag = {
      doel: $("doel").value, soort: $("soort").value, start: $("start").value,
      deadline: $("deadline").value, vrije_minuten: vrij,
    };
    $("knop").disabled = true;
    $("ruw").hidden = true;
    $("plan").replaceChildren(maak("p", "Je plan wordt gemaakt. Dat duurt een paar seconden tot een halve minuut."));
    try {
      const antwoord = await fetch("/v1/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(aanvraag),
      });
      const data = await antwoord.json();
      $("verzoek").textContent = JSON.stringify(aanvraag, null, 2);
      $("status").textContent = "Antwoord (HTTP " + antwoord.status + ")";
      $("antwoord").textContent = JSON.stringify(data, null, 2);
      $("ruw").hidden = false;
      if (antwoord.ok) toonPlan(data);
      else $("plan").replaceChildren(maak("p", data.fout.bericht, "fout"));
    } catch {
      $("plan").replaceChildren(
        maak("p", "De API is niet bereikbaar. Controleer je verbinding en probeer opnieuw.", "fout"),
      );
    } finally {
      $("knop").disabled = false;
    }
  });
`;

export const pagina = (origin, vandaag) => {
  const vb = voorbeeld(vandaag);
  const dagen = DAGEN.map(
    (dag, i) =>
      `<label>${DAGNAMEN[i]}<input type="number" data-dag="${dag}" min="0" max="${MAX_MINUTEN}" step="5" value="${vb.vrije_minuten[dag] ?? 0}"></label>`,
  ).join("");
  return `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ritme API</title>
<style>${STIJL}</style>
</head>
<body>
<h1>Ritme API</h1>
<p>Geef een doel, een deadline en je vrije tijd. Je krijgt een plan met kleine stappen, vaste pauzes en een rustige opbouw. Voor een examen of voor een nieuwe gewoonte.</p>

<form id="formulier">
  <label>Wat wil je bereiken?<input id="doel" required minlength="${MIN_DOEL}" maxlength="${MAX_DOEL}" value="${vb.doel}"></label>
  <div class="drie">
    <label>Soort<select id="soort"><option value="studie">Studie</option><option value="gewoonte">Gewoonte</option></select></label>
    <label>Start<input id="start" type="date" required min="${vandaag}" value="${vb.start}"></label>
    <label>Deadline<input id="deadline" type="date" required min="${vandaag}" value="${vb.deadline}"></label>
  </div>
  <fieldset>
    <legend>Vrije minuten per dag</legend>
    <div class="dagen">${dagen}</div>
  </fieldset>
  <button id="knop">Maak mijn plan</button>
</form>

<section id="plan" aria-live="polite"></section>

<details id="ruw" hidden>
  <summary>Bekijk de JSON van deze aanvraag</summary>
  <p>Verzoek: POST /v1/plan</p>
  <pre id="verzoek"></pre>
  <p id="status"></p>
  <pre id="antwoord"></pre>
</details>

<h2>Aanroepen vanuit code</h2>
<pre>curl -X POST ${origin}/v1/plan -H 'Content-Type: application/json' -d '${JSON.stringify(vb)}'</pre>
<table>
  <tr><th>Veld</th><th>Uitleg</th></tr>
  <tr><td><code>doel</code></td><td>Verplicht, ${MIN_DOEL} tot ${MAX_DOEL} tekens</td></tr>
  <tr><td><code>deadline</code></td><td>Verplicht, JJJJ-MM-DD, een plan duurt maximaal ${MAX_DAGEN} dagen</td></tr>
  <tr><td><code>vrije_minuten</code></td><td>Verplicht, minuten per dag: ${DAGEN.join(", ")}</td></tr>
  <tr><td><code>soort</code></td><td>studie (standaard) of gewoonte</td></tr>
  <tr><td><code>start</code></td><td>Standaard vandaag</td></tr>
  <tr><td><code>taal</code></td><td>nl (standaard), en of fr</td></tr>
</table>
<p>Limiet: 10 aanvragen per minuut per IP-adres. De API bewaart je gegevens niet. De volledige beschrijving staat in <a href="/openapi.json">openapi.json</a>.</p>

<script>${SCRIPT}</script>
</body>
</html>`;
};
