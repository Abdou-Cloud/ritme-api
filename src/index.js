import { openapi } from "./openapi.js";
import { pagina } from "./pagina.js";
import { maakPlan } from "./plan.js";
import { vandaagInBrussel } from "./rooster.js";
import { ApiFout, leesAanvraag } from "./validatie.js";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...CORS,
      ...headers,
    },
  });
}

async function plan(request, env) {
  const ip = request.headers.get("cf-connecting-ip") ?? "onbekend";
  const { success } = await env.LIMITER.limit({ key: ip });
  if (!success) {
    throw new ApiFout(429, "te_veel_aanvragen", "Maximaal 10 aanvragen per minuut. Wacht even.", {
      "Retry-After": "60",
    });
  }
  const aanvraag = await leesAanvraag(request, vandaagInBrussel());
  return json(await maakPlan(env, aanvraag));
}

const ROUTES = {
  "/": {
    GET: (request) =>
      new Response(pagina(new URL(request.url).origin, vandaagInBrussel()), {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Security-Policy":
            "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
          "X-Content-Type-Options": "nosniff",
        },
      }),
  },
  "/health": { GET: () => json({ status: "ok" }) },
  "/openapi.json": { GET: (request) => json(openapi(new URL(request.url).origin, vandaagInBrussel())) },
  "/v1/plan": { POST: plan },
};

export default {
  async fetch(request, env) {
    try {
      const { pathname } = new URL(request.url);
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

      const route = Object.hasOwn(ROUTES, pathname) ? ROUTES[pathname] : null;
      if (!route) throw new ApiFout(404, "niet_gevonden", "Dit adres bestaat niet. Zie / voor de documentatie.");
      const handler = Object.hasOwn(route, request.method) ? route[request.method] : null;
      if (!handler) {
        const toegestaan = Object.keys(route).join(", ");
        throw new ApiFout(405, "methode_niet_toegestaan", `Gebruik ${toegestaan} voor dit adres.`, {
          Allow: toegestaan,
        });
      }
      return await handler(request, env);
    } catch (fout) {
      if (fout instanceof ApiFout) {
        return json({ fout: { code: fout.code, bericht: fout.message } }, fout.status, fout.headers);
      }
      console.error("Onverwachte fout:", fout?.name);
      return json({ fout: { code: "interne_fout", bericht: "Er ging iets mis aan onze kant." } }, 500);
    }
  },
};
