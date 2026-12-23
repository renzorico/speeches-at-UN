const CONTEXT_CHARS = 300;
const MIN_SENTENCE_LENGTH = 50;
const SENTENCES_BEFORE = 1;
const SENTENCES_AFTER = 2;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Terms worth highlighting, taken from a web-style query ("quoted phrase", -excluded, OR). */
export function queryTerms(query: string): string[] {
  const terms: string[] = [];
  for (const match of query.matchAll(/"([^"]+)"|(\S+)/g)) {
    const term = (match[1] ?? match[2]).trim();
    if (!term || term.startsWith("-") || term.toLowerCase() === "or") continue;
    terms.push(term);
  }
  return terms;
}

/** Source for a regex matching each term and its inflections (the database stems words). */
function termsPattern(terms: string[]): string | null {
  if (terms.length === 0) return null;
  return `\\b(?:${terms.map(escapeRegExp).join("|")})\\w*`;
}

export function extractSnippet(text: string, terms: string[]): string {
  const source = termsPattern(terms);
  if (!source) return text.slice(0, CONTEXT_CHARS * 2);

  const first = new RegExp(source, "i").exec(text);
  if (!first) return text.slice(0, CONTEXT_CHARS * 2);

  const window = text.slice(Math.max(0, first.index - CONTEXT_CHARS), first.index + first[0].length + CONTEXT_CHARS);
  const sentences = window.split(/(?<=[.!?])\s+/);
  const matcher = new RegExp(source, "i");
  const hits = sentences.flatMap((sentence, index) => (matcher.test(sentence) ? [index] : []));
  if (hits.length === 0) return window;

  const from = Math.max(0, hits[0] - SENTENCES_BEFORE);
  const to = Math.min(hits[hits.length - 1] + SENTENCES_AFTER, sentences.length);
  const joined = sentences
    .slice(from, to)
    .filter((sentence) => sentence.length > MIN_SENTENCE_LENGTH)
    .join(" ");
  const snippet = joined || window;

  // Drop a leading partial word/fragment before the first capital letter.
  const capital = /[A-Z]/.exec(snippet);
  return capital && capital.index > 0 ? snippet.slice(capital.index) : snippet;
}

export interface Segment {
  text: string;
  match: boolean;
}

export function highlightSegments(text: string, terms: string[]): Segment[] {
  const source = termsPattern(terms);
  if (!source) return [{ text, match: false }];
  // The capture group makes split() keep the matches at odd indices.
  return text
    .split(new RegExp(`(${source})`, "gi"))
    .map((part, index) => ({ text: part, match: index % 2 === 1 }))
    .filter((segment) => segment.text !== "");
}
