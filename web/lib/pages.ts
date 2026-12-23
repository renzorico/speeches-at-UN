export interface Page {
  href: string;
  label: string;
  /** One line under the title. */
  line: string;
}

export const HOME: Page = {
  href: "/",
  label: "UN Speeches",
  line: "What governments have said to the world, every year since 1946.",
};

export const PAGES: Page[] = [
  {
    href: "/overview",
    label: "One picture",
    line: "Every country, every year. The colour is its main topic.",
  },
  {
    href: "/countries",
    label: "Countries",
    line: "What sets a country apart from the rest.",
  },
  {
    href: "/search",
    label: "Search",
    line: "Look for a word in 117,496 paragraphs.",
  },
  {
    href: "/map",
    label: "Map",
    line: "Who speaks about a topic, and how much.",
  },
  {
    href: "/trends",
    label: "Trends",
    line: "The most discussed topic is always on top.",
  },
  {
    href: "/mentioned",
    label: "Mentioned",
    line: "The countries that the others talk about.",
  },
  {
    href: "/umap",
    label: "Similarity",
    line: "Countries close together spoke in similar words.",
  },
  {
    href: "/histogram",
    label: "Topics",
    line: "The fourteen topics, by size.",
  },
  {
    href: "/wordcloud",
    label: "Words",
    line: "The words a country used most.",
  },
];

export function pageAt(pathname: string): Page {
  return PAGES.find((page) => page.href === pathname) ?? HOME;
}
