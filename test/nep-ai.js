// Vervangt het AI-model: geeft voor elke sessie in de opdracht één vaste taak terug.
export function nepPlan(invoer, aanpassing = {}) {
  const aantal = invoer.messages[1].content.match(/^\d+: week/gm).length;
  return {
    geschikt: true,
    haalbaarheid: "goed",
    uitleg: "Er is genoeg tijd.",
    taken: Array.from({ length: aantal }, (_, i) => ({ nr: i + 1, taak: `Maak oefening ${i + 1}` })),
    tips: ["Leg je spullen klaar."],
    ...aanpassing,
  };
}

export const alsChat = (content) => ({
  choices: [{ message: { content: typeof content === "string" ? content : JSON.stringify(content) } }],
});
