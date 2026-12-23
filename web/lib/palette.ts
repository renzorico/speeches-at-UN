import type { CSSProperties } from "react";

const INK = "#15171c";
const WHITE = "#ffffff";

interface TopicStyle {
  label: string;
  colour: string;
  /** Text that is readable on the colour. */
  ink: string;
}

const STYLES: Record<string, TopicStyle> = {
  peace_war_security: { label: "War and peace", colour: "#e3342a", ink: WHITE },
  regional_geopolitical: { label: "Regional disputes", colour: "#2a49b8", ink: WHITE },
  decolonization_historical_justice: { label: "Decolonisation", colour: "#ff8a1c", ink: INK },
  global_economy_trade_debt: { label: "Economy", colour: "#ffc91f", ink: INK },
  climate_environment: { label: "Climate", colour: "#0fa968", ink: INK },
  global_health_pandemics: { label: "Health", colour: "#f56fb4", ink: INK },
  human_rights_democracy: { label: "Human rights", colour: "#8748d8", ink: WHITE },
  sustainable_development_poverty: { label: "Development", colour: "#95cb35", ink: INK },
  crime_terrorism_illicit_flows: { label: "Terrorism and crime", colour: "#7c2a1c", ink: WHITE },
  humanitarian_crises: { label: "Humanitarian crises", colour: "#c77a3d", ink: INK },
  migration_refugees_displacement: { label: "Migration", colour: "#15b5c6", ink: INK },
  gender_equality_inclusion: { label: "Gender equality", colour: "#c21c63", ink: WHITE },
  technology_ai_cyber: { label: "Technology", colour: "#15171c", ink: WHITE },
  multilateralism_un_reform: { label: "The UN itself", colour: "#8aa2c2", ink: INK },
  bla_bla: { label: "Polite formulas", colour: "#c5cad3", ink: INK },
};

export const styleOf = (topic: string): TopicStyle => STYLES[topic] ?? STYLES.bla_bla;
export const TOPIC_ORDER = Object.keys(STYLES);
export const DEFAULT_TOPIC = "peace_war_security";
/** Left out when countries are compared: every country speaks about the United Nations. */
export const SHARED_TOPIC = "multilateralism_un_reform";
export const NO_DATA = "#dde2e9";

export const formatTopic = (name: string): string => styleOf(name).label;

/** The same name in the middle of a sentence: 'war and peace'. */
export function topicInSentence(name: string): string {
  return formatTopic(name).toLowerCase().replace("the un ", "the UN ");
}

/** Gives a page or an element the colour of a topic, and a readable one for the text on it. */
export function topicVars(name: string): CSSProperties {
  const { colour, ink } = styleOf(name);
  return { "--c": colour, "--k": ink } as CSSProperties;
}

const channels = (hex: string): number[] => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** Above this brightness, dark text is easier to read than white. */
const BRIGHT = 125;

/** Text that is readable on any colour. */
export function inkOn(colour: string): string {
  const [red, green, blue] = channels(colour);
  return red * 0.299 + green * 0.587 + blue * 0.114 > BRIGHT ? INK : WHITE;
}

/** `share` of the first colour, the rest of the second. */
export function mix(colour: string, other: string, share: number): string {
  const [one, two] = [channels(colour), channels(other)];
  return `rgb(${one.map((value, index) => Math.round(value * share + two[index] * (1 - share))).join(" ")})`;
}
