import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../src/index.js";
import { plusDagen, vandaagInBrussel } from "../src/rooster.js";
import { MAX_BYTES } from "../src/validatie.js";
import { voorbeeld } from "../src/voorbeeld.js";
import { alsChat, nepPlan } from "./nep-ai.js";

const vandaag = vandaagInBrussel();
const goed = voorbeeld(vandaag);

function maakEnv({ antwoorden = [(invoer) => alsChat(nepPlan(invoer))], toegelaten = true } = {}) {
  const oproepen = [];
  return {
    MODEL: "test",
    LIMITER: { limit: async () => ({ success: toegelaten }) },
    AI: {
      run: async (_model, invoer) => {
        const antwoord = antwoorden[Math.min(oproepen.length, antwoorden.length - 1)];
        oproepen.push(invoer);
        return antwoord(invoer);
      },
    },
    oproepen,
  };
}

async function post(body, { env = maakEnv(), type = "application/json" } = {}) {
  const response = await worker.fetch(
    new Request("https://api.test/v1/plan", {
      method: "POST",
      headers: { "Content-Type": type },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    env,
  );
  return { status: response.status, headers: response.headers, data: await response.json(), env };
}

test("geldige aanvraag geeft een volledig plan", async () => {
  const { status, data } = await post(goed);
  assert.equal(status, 200);
  const sessies = data.weken.flatMap((week) => week.sessies);
  assert.ok(sessies.length > 0);
  assert.ok(sessies.every((s) => s.taak && s.minuten <= goed.vrije_minuten[s.dag]));
  assert.ok(sessies.every((s) => s.datum >= goed.start && s.datum <= goed.deadline));
  assert.equal(sessies.reduce((som, s) => som + s.minuten, 0), data.totaal_minuten);
});

for (const [naam, body, opties, status, code] of [
  ["geen JSON", "hallo", {}, 400, "ongeldige_json"],
  ["lege body", "", {}, 400, "ongeldige_json"],
  ["lijst in plaats van object", [], {}, 400, "ongeldige_json"],
  ["verkeerde Content-Type", "x", { type: "text/plain" }, 415, "verkeerd_type"],
  ["te grote body", { ...goed, doel: "a".repeat(MAX_BYTES) }, {}, 413, "te_groot"],
  ["onbekend veld", { ...goed, model: "duur" }, {}, 422, "onbekend_veld"],
  ["doel ontbreekt", { ...goed, doel: undefined }, {}, 422, "doel_ongeldig"],
  ["doel is geen tekst", { ...goed, doel: 12345 }, {}, 422, "doel_ongeldig"],
  ["doel is te lang", { ...goed, doel: "a".repeat(301) }, {}, 422, "doel_ongeldig"],
  ["soort onbekend", { ...goed, soort: "sport" }, {}, 422, "soort_onbekend"],
  ["taal uit het prototype", { ...goed, taal: "constructor" }, {}, 422, "taal_onbekend"],
  ["deadline ontbreekt", { ...goed, deadline: undefined }, {}, 422, "datum_ongeldig"],
  ["start voorbij", { ...goed, start: plusDagen(vandaag, -1) }, {}, 422, "start_voorbij"],
  ["deadline voor start", { ...goed, deadline: vandaag }, {}, 422, "deadline_te_vroeg"],
  ["29 dagen", { ...goed, deadline: plusDagen(goed.start, 28) }, {}, 422, "periode_te_lang"],
  ["vrije minuten leeg", { ...goed, vrije_minuten: {} }, {}, 422, "vrije_minuten_ontbreekt"],
  ["onbekende dag", { ...goed, vrije_minuten: { mon: 60 } }, {}, 422, "dag_onbekend"],
  ["negatieve minuten", { ...goed, vrije_minuten: { ma: -5 } }, {}, 422, "minuten_ongeldig"],
  ["te veel minuten", { ...goed, vrije_minuten: { ma: 1000 } }, {}, 422, "minuten_ongeldig"],
  ["minuten als tekst", { ...goed, vrije_minuten: { ma: "60" } }, {}, 422, "minuten_ongeldig"],
  ["nergens vrije tijd", { ...goed, vrije_minuten: { ma: 0 } }, {}, 422, "geen_vrije_tijd"],
]) {
  test(`geweigerd: ${naam}`, async () => {
    const antwoord = await post(body, opties);
    assert.equal(antwoord.data.fout.code, code);
    assert.equal(antwoord.status, status);
    assert.equal(antwoord.env.oproepen.length, 0, "het AI-model mag niet aangeroepen zijn");
  });
}

test("28 dagen mag wel", async () => {
  assert.equal((await post({ ...goed, deadline: plusDagen(goed.start, 27) })).status, 200);
});

test("te veel aanvragen geeft 429", async () => {
  const { status, headers } = await post(goed, { env: maakEnv({ toegelaten: false }) });
  assert.equal(status, 429);
  assert.equal(headers.get("retry-after"), "60");
});

test("tweede poging als er een taak ontbreekt", async () => {
  const env = maakEnv({
    antwoorden: [
      (invoer) => alsChat(nepPlan(invoer, { taken: [] })),
      (invoer) => alsChat("```json\n" + JSON.stringify(nepPlan(invoer)) + "\n```"),
    ],
  });
  assert.equal((await post(goed, { env })).status, 200);
  assert.equal(env.oproepen.length, 2);
});

test("502 als het model onbruikbaar blijft antwoorden", async () => {
  const { status, data } = await post(goed, { env: maakEnv({ antwoorden: [() => alsChat("sorry")] }) });
  assert.equal(status, 502);
  assert.equal(data.fout.code, "ai_fout");
});

test("ongeschikt doel geeft 422", async () => {
  const { status, data } = await post(goed, { env: maakEnv({ antwoorden: [() => alsChat({ geschikt: false })] }) });
  assert.equal(status, 422);
  assert.equal(data.fout.code, "doel_ongeschikt");
});

test("dagtegoed op geeft 503 zonder tweede poging", async () => {
  const env = maakEnv({
    antwoorden: [
      () => {
        throw new Error("3036: you have used up your daily free allocation");
      },
    ],
  });
  const { status, data } = await post(goed, { env });
  assert.equal(status, 503);
  assert.equal(data.fout.code, "daglimiet_bereikt");
  assert.equal(env.oproepen.length, 1);
});

test("overige adressen", async () => {
  const haal = (pad, init) => worker.fetch(new Request("https://api.test" + pad, init), maakEnv());
  assert.equal((await haal("/")).status, 200);
  assert.equal((await haal("/health")).status, 200);
  assert.equal((await (await haal("/openapi.json")).json()).openapi, "3.1.0");
  assert.equal((await haal("/bestaat-niet")).status, 404);
  assert.equal((await haal("/v1/plan")).status, 405);
  assert.equal((await haal("/v1/plan", { method: "OPTIONS" })).status, 204);
});
