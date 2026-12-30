import { plusDagen } from "./rooster.js";

// Een voorbeeldaanvraag met datums die altijd in de toekomst liggen.
export const voorbeeld = (vandaag) => ({
  doel: "Examen wiskunde over afgeleiden en integralen",
  soort: "studie",
  start: plusDagen(vandaag, 1),
  deadline: plusDagen(vandaag, 10),
  vrije_minuten: { ma: 60, wo: 90, vr: 45, za: 120 },
});
