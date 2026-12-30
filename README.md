# Ritme API

Veel studenten stellen uit omdat een doel te groot voelt: "ik moet voor wiskunde leren" is geen eerste stap. De Ritme API maakt van zo'n doel een haalbaar plan. Je geeft een doel, een deadline en je vrije minuten per dag. Je krijgt per dag één kleine, concrete taak terug, met vaste pauzes en een rustige opbouw. Dat werkt voor een examen en voor een nieuwe gewoonte.

**Publieke URL:** https://ritme-api.abdou-cloud.workers.dev (documentatie en testformulier)

## Gebruik

`POST /v1/plan`

| Veld | Type | Uitleg |
| --- | --- | --- |
| `doel` | string, verplicht | Wat je wilt bereiken, 5 tot 300 tekens |
| `deadline` | datum, verplicht | `JJJJ-MM-DD`. Een plan duurt maximaal 28 dagen |
| `vrije_minuten` | object, verplicht | Minuten per weekdag (`ma` tot `zo`): 0, of 10 tot 480 |
| `soort` | string | `studie` (standaard) of `gewoonte` |
| `start` | datum | Standaard vandaag, Belgische tijd |
| `taal` | string | `nl` (standaard), `en` of `fr` |

Andere adressen: `/openapi.json` (OpenAPI 3.1) en `/health`.

### Fouten

Elke fout heeft dezelfde vorm: `{"fout": {"code": "...", "bericht": "..."}}`.

| Status | Betekenis |
| --- | --- |
| 400 | Ongeldige JSON |
| 413 | Aanvraag groter dan 10 000 bytes |
| 415 | Content-Type is geen `application/json` |
| 422 | Een veld ontbreekt of klopt niet, of het doel is ongeschikt |
| 429 | Meer dan 10 aanvragen per minuut |
| 502, 503, 504 | AI-model gaf geen bruikbaar antwoord, is overbelast (of het gratis dagtegoed is op), of antwoordde te traag |

## Hoe het werkt

1. Gewone code maakt het rooster: welke dagen, hoeveel minuten en welke pauzes. Zo kloppen de datums altijd en plant de API nooit meer tijd dan je hebt.
2. Het AI-model verdeelt het doel in één taak per sessie, schat de haalbaarheid in en geeft tips.
3. De code controleert of elke sessie precies één taak kreeg. Klopt dat niet, dan volgt één nieuwe poging.

De sessies wisselen 25 minuten werken af met 5 minuten pauze. In de eerste week gebruikt een studieplan 80% van je vrije tijd. Een gewoonte begint op 50% en groeit in vier weken naar 100%.

De taken en de inschatting komen van een AI-model en kunnen fout zijn. Kijk ze na.

## Beveiliging

- **Rate limiting:** 10 aanvragen per minuut per IP-adres. Cloudflare telt per datacenter en bij benadering, dus het is geen exacte limiet.
- **Validatie:** types, lengtes, datums, dagen en onbekende velden worden gecontroleerd vóór het AI-model wordt aangeroepen.
- **Geen sleutels in de code:** de toegang tot het AI-model loopt via een Cloudflare-binding.
- **Prompt injection:** het model krijgt de instructie om opdrachten in het doel te negeren, en het antwoord moet een vaste vorm hebben. Dat verkleint het risico, maar sluit het niet uit.
- **Privacy:** de API slaat je gegevens niet op en logt je doel niet.

## Zelf draaien

Je hebt Node.js 22 of hoger nodig.

```bash
npm install
npm test            # tests, zonder Cloudflare-account
npm run dev:mock    # lokale server met een vast antwoord in plaats van AI
npm run dev         # lokale server met het echte model (vraagt een Cloudflare-login)
npm run deploy      # online zetten op Cloudflare Workers
```

## Opbouw

| Bestand | Taak |
| --- | --- |
| `src/index.js` | Adressen, rate limiting en foutafhandeling |
| `src/validatie.js` | Controle van de invoer |
| `src/rooster.js` | Dagen, minuten en pauzes |
| `src/ai.js` | Opdracht aan het model en controle van het antwoord |
| `src/plan.js` | Voegt rooster en taken samen |
| `src/openapi.js`, `src/pagina.js` | Documentatie |

Gebouwd met Cloudflare Workers en Workers AI (model `@cf/google/gemma-4-26b-a4b-it`). Licentie: MIT.
