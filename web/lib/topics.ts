const ACRONYMS = new Set(["ai", "un", "ussr", "usa", "eu", "nato", "aids", "hiv"]);

export const DEFAULT_TOPIC = "peace_war_security";

/** 'technology_ai_cyber' -> 'Technology AI Cyber' */
export function formatTopic(name: string): string {
  return name
    .replace(/_/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((word) =>
      ACRONYMS.has(word) ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");
}
