import { voorbeeld } from "./voorbeeld.js";

export const pagina = (origin, vandaag) => {
  const json = JSON.stringify(voorbeeld(vandaag), null, 2);
  return `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ritme API</title>
<style>
  :root { color-scheme: light dark; --rand: light-dark(#c9d1cc, #3c4742); --vlak: light-dark(#f2f5f3, #1d2421); --accent: light-dark(#14603f, #7fd1a8); }
  * { box-sizing: border-box; }
  body { margin: 0 auto; max-width: 46rem; padding: 2.5rem 1.25rem 4rem; font: 1rem/1.6 system-ui, sans-serif; background: light-dark(#fff, #141917); color: light-dark(#1b2320, #e4eae7); }
  h1 { font-size: 2rem; line-height: 1.2; margin: 0 0 .5rem; }
  h2 { font-size: 1.25rem; margin: 2.5rem 0 .75rem; }
  a { color: var(--accent); }
  label { display: block; font-weight: 600; margin-bottom: .35rem; }
  textarea, pre, code { font-family: ui-monospace, monospace; font-size: .875rem; }
  textarea { width: 100%; min-height: 17rem; resize: vertical; color: inherit; background: transparent; border: 1px solid var(--rand); border-radius: 6px; padding: .75rem; }
  button { font: inherit; font-weight: 600; margin: .75rem 0; padding: .6rem 1rem; border: 0; border-radius: 6px; background: var(--accent); color: light-dark(#fff, #10241a); cursor: pointer; }
  button:disabled { opacity: .6; cursor: wait; }
  :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  pre { background: var(--vlak); border-radius: 6px; padding: 1rem; margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  table { border-collapse: collapse; width: 100%; }
  th, td { text-align: left; vertical-align: top; padding: .5rem .75rem .5rem 0; border-bottom: 1px solid var(--rand); }
</style>
</head>
<body>
<h1>Ritme API</h1>
<p>Je geeft een doel, een deadline en je vrije minuten per dag. Je krijgt JSON terug met een plan: kleine stappen, vaste pauzes en een rustige opbouw. Voor een examen of voor een nieuwe gewoonte.</p>

<h2>Probeer het</h2>
<label for="invoer">Aanvraag (JSON)</label>
<textarea id="invoer" spellcheck="false">${json}</textarea>
<button id="knop" type="button">Maak mijn plan</button>
<pre id="uitvoer" aria-live="polite">Het antwoord verschijnt hier. Dat duurt meestal 10 tot 30 seconden.</pre>

<h2>Aanroepen vanuit code</h2>
<pre>curl -X POST ${origin}/v1/plan -H 'Content-Type: application/json' -d '${JSON.stringify(voorbeeld(vandaag))}'</pre>

<h2>Velden</h2>
<table>
  <tr><th>Veld</th><th>Uitleg</th></tr>
  <tr><td><code>doel</code></td><td>Verplicht, 5 tot 300 tekens</td></tr>
  <tr><td><code>deadline</code></td><td>Verplicht, JJJJ-MM-DD, een plan duurt maximaal 28 dagen</td></tr>
  <tr><td><code>vrije_minuten</code></td><td>Verplicht, minuten per dag: ma, di, wo, do, vr, za, zo</td></tr>
  <tr><td><code>soort</code></td><td>studie (standaard) of gewoonte</td></tr>
  <tr><td><code>start</code></td><td>Standaard vandaag</td></tr>
  <tr><td><code>taal</code></td><td>nl (standaard), en of fr</td></tr>
</table>
<p>Limiet: 10 aanvragen per minuut per IP-adres. De API bewaart je gegevens niet. De volledige beschrijving staat in <a href="/openapi.json">openapi.json</a>.</p>

<script>
  const $ = (id) => document.getElementById(id);
  $("knop").addEventListener("click", async () => {
    $("knop").disabled = true;
    $("uitvoer").textContent = "Bezig met plannen...";
    try {
      const antwoord = await fetch("/v1/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: $("invoer").value,
      });
      $("uitvoer").textContent = "HTTP " + antwoord.status + "\\n" + JSON.stringify(await antwoord.json(), null, 2);
    } catch {
      $("uitvoer").textContent = "De API is niet bereikbaar. Controleer je verbinding en probeer opnieuw.";
    } finally {
      $("knop").disabled = false;
    }
  });
</script>
</body>
</html>`;
};
