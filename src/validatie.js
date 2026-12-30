// Controle van alles wat de gebruiker instuurt, vóór er een AI-model aan te pas komt.

import { DAGEN, dagenTussen, isDatum } from "./rooster.js";

export const MAX_BYTES = 10_000;
export const MIN_DOEL = 5;
export const MAX_DOEL = 300;
export const MAX_DAGEN = 28;
export const MIN_MINUTEN = 10;
export const MAX_MINUTEN = 480;
export const SOORTEN = ["studie", "gewoonte"];
export const TALEN = { nl: "Nederlands", en: "Engels", fr: "Frans" };

const VELDEN = ["doel", "soort", "start", "deadline", "vrije_minuten", "taal"];

export class ApiFout extends Error {
  constructor(status, code, bericht, headers = {}) {
    super(bericht);
    this.status = status;
    this.code = code;
    this.headers = headers;
  }
}

const ongeldig = (code, bericht) => new ApiFout(422, code, bericht);

// Leest de body in stukken en stopt zodra de limiet bereikt is. De header
// Content-Length alleen is niet genoeg: die kan ontbreken of niet kloppen.
async function leesBody(request) {
  if (!request.body) return "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let tekst = "";
  for await (const stuk of request.body) {
    bytes += stuk.byteLength;
    if (bytes > MAX_BYTES) {
      throw new ApiFout(413, "te_groot", `De aanvraag is groter dan ${MAX_BYTES} bytes.`);
    }
    tekst += decoder.decode(stuk, { stream: true });
  }
  return tekst + decoder.decode();
}

const isObject = (waarde) => waarde !== null && typeof waarde === "object" && !Array.isArray(waarde);

function controleerMinuten(vrij) {
  if (!isObject(vrij) || Object.keys(vrij).length === 0) {
    throw ongeldig("vrije_minuten_ontbreekt", "'vrije_minuten' is verplicht, bijvoorbeeld {\"ma\": 60, \"za\": 120}.");
  }
  for (const [dag, minuten] of Object.entries(vrij)) {
    if (!DAGEN.includes(dag)) {
      throw ongeldig("dag_onbekend", `Gebruik in 'vrije_minuten' alleen deze dagen: ${DAGEN.join(", ")}.`);
    }
    if (minuten !== 0 && (!Number.isInteger(minuten) || minuten < MIN_MINUTEN || minuten > MAX_MINUTEN)) {
      throw ongeldig(
        "minuten_ongeldig",
        `Het aantal minuten per dag is 0 of een geheel getal van ${MIN_MINUTEN} tot ${MAX_MINUTEN}.`,
      );
    }
  }
}

export async function leesAanvraag(request, vandaag) {
  const type = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (type !== "application/json") {
    throw new ApiFout(415, "verkeerd_type", "Stuur JSON met de header Content-Type: application/json.");
  }

  let body;
  try {
    body = JSON.parse(await leesBody(request));
  } catch (fout) {
    if (fout instanceof ApiFout) throw fout;
    throw new ApiFout(400, "ongeldige_json", "De body is geen geldige JSON.");
  }
  if (!isObject(body)) throw new ApiFout(400, "ongeldige_json", "De body moet een JSON-object zijn.");

  if (Object.keys(body).some((veld) => !VELDEN.includes(veld))) {
    throw ongeldig("onbekend_veld", `Alleen deze velden zijn toegestaan: ${VELDEN.join(", ")}.`);
  }

  // Regeleinden weg: het doel is één regel in de opdracht aan het model.
  const doel = typeof body.doel === "string" ? body.doel.replace(/\s+/g, " ").trim() : "";
  if (doel.length < MIN_DOEL || doel.length > MAX_DOEL) {
    throw ongeldig("doel_ongeldig", `'doel' is verplicht en moet ${MIN_DOEL} tot ${MAX_DOEL} tekens lang zijn.`);
  }

  const { soort = "studie", taal = "nl", start = vandaag, deadline } = body;
  if (!SOORTEN.includes(soort)) throw ongeldig("soort_onbekend", `'soort' moet een van deze zijn: ${SOORTEN.join(", ")}.`);
  if (typeof taal !== "string" || !Object.hasOwn(TALEN, taal)) {
    throw ongeldig("taal_onbekend", `'taal' moet een van deze codes zijn: ${Object.keys(TALEN).join(", ")}.`);
  }
  if (!isDatum(start) || !isDatum(deadline)) {
    throw ongeldig("datum_ongeldig", "'deadline' (verplicht) en 'start' zijn bestaande datums in de vorm JJJJ-MM-DD.");
  }
  if (start < vandaag) throw ongeldig("start_voorbij", "'start' mag niet in het verleden liggen.");
  if (deadline < start) throw ongeldig("deadline_te_vroeg", "'deadline' mag niet vóór de start liggen.");
  if (dagenTussen(start, deadline) + 1 > MAX_DAGEN) {
    throw ongeldig("periode_te_lang", `Een plan duurt maximaal ${MAX_DAGEN} dagen. Kies een latere start of een tussendoel.`);
  }

  controleerMinuten(body.vrije_minuten);
  return { doel, soort, taal, start, deadline, vrije_minuten: body.vrije_minuten };
}
