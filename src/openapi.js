import { HAALBAARHEID } from "./ai.js";
import { DAGEN } from "./rooster.js";
import { MAX_DOEL, MAX_MINUTEN, MIN_DOEL, SOORTEN, TALEN } from "./validatie.js";
import { voorbeeld } from "./voorbeeld.js";

const tekst = { type: "string" };
const datum = { type: "string", format: "date" };
const getal = { type: "integer" };
const object = (properties) => ({ type: "object", properties, required: Object.keys(properties) });
const lijst = (items) => ({ type: "array", items });

const PLAN = object({
  doel: tekst,
  soort: { type: "string", enum: SOORTEN },
  start: datum,
  deadline: datum,
  haalbaarheid: object({ oordeel: { type: "string", enum: HAALBAARHEID }, uitleg: tekst }),
  totaal_minuten: getal,
  weken: lijst(
    object({
      week: getal,
      minuten: getal,
      sessies: lijst(
        object({
          datum,
          dag: { type: "string", enum: DAGEN },
          minuten: getal,
          taak: tekst,
          blokken: lijst(object({ type: { type: "string", enum: ["focus", "pauze"] }, minuten: getal })),
        }),
      ),
    }),
  ),
  tips: lijst(tekst),
  meta: object({ taal: tekst, model: tekst, let_op: tekst }),
});

const json = (schema) => ({ "application/json": { schema } });
const fout = (description) => ({ description, content: json({ $ref: "#/components/schemas/Fout" }) });

export const openapi = (origin, vandaag) => ({
  openapi: "3.1.0",
  info: {
    title: "Ritme API",
    version: "1.0.0",
    description: "Zet een doel, een deadline en je vrije tijd om in een haalbaar plan met kleine stappen en pauzes.",
  },
  servers: [{ url: origin }],
  paths: {
    "/v1/plan": {
      post: {
        summary: "Maak een plan voor een examen of een gewoonte",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["doel", "deadline", "vrije_minuten"],
                properties: {
                  doel: { type: "string", minLength: MIN_DOEL, maxLength: MAX_DOEL },
                  soort: { type: "string", enum: SOORTEN, default: "studie" },
                  start: { ...datum, description: "Standaard vandaag (Belgische tijd)" },
                  deadline: { ...datum, description: "Maximaal 28 dagen, de startdag meegerekend" },
                  vrije_minuten: {
                    type: "object",
                    additionalProperties: false,
                    minProperties: 1,
                    description: "Vrije minuten per weekdag: 0 of 10 tot 480",
                    properties: Object.fromEntries(
                      DAGEN.map((dag) => [dag, { type: "integer", minimum: 0, maximum: MAX_MINUTEN }]),
                    ),
                  },
                  taal: { type: "string", enum: Object.keys(TALEN), default: "nl" },
                },
              },
              example: voorbeeld(vandaag),
            },
          },
        },
        responses: {
          200: { description: "Het plan", content: json(PLAN) },
          400: fout("Ongeldige JSON"),
          413: fout("Aanvraag te groot"),
          415: fout("Verkeerde Content-Type"),
          422: fout("Een veld ontbreekt of klopt niet, of het doel is ongeschikt"),
          429: fout("Te veel aanvragen"),
          502: fout("Geen bruikbaar antwoord van het AI-model"),
          503: fout("AI-model overbelast of gratis dagtegoed op"),
          504: fout("AI-model antwoordde niet op tijd"),
        },
      },
    },
    "/health": { get: { summary: "Controleer of de API draait", responses: { 200: { description: "OK" } } } },
  },
  components: { schemas: { Fout: object({ fout: object({ code: tekst, bericht: tekst }) }) } },
});
