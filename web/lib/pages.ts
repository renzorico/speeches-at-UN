export const PAGES = [
  { href: "/search", label: "Search", description: "Full-text search across all speeches with keyword highlighting." },
  { href: "/map", label: "Speech Map", description: "Which countries focused on which topics, year by year." },
  { href: "/umap", label: "Similarity", description: "A 2D projection of speech similarity — how close countries are in topic space." },
  { href: "/trends", label: "Topic Trends", description: "How topics evolve over time globally or for a specific country." },
  { href: "/mentioned", label: "Mentioned Countries", description: "Which countries were named in speeches, broken down by topic." },
  { href: "/histogram", label: "Topic Histogram", description: "Compare the volume of paragraphs across topics." },
  { href: "/wordcloud", label: "Word Cloud", description: "Key vocabulary for any country and year." },
] as const;
