// Dezelfde Worker, maar met een vast antwoord in plaats van het AI-model.
import worker from "../src/index.js";
import { alsChat, nepPlan } from "./nep-ai.js";

export default {
  fetch: (request, env) =>
    worker.fetch(request, { ...env, AI: { run: async (_model, invoer) => alsChat(nepPlan(invoer)) } }),
};
