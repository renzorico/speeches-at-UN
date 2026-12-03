"""Export the Streamlit app's data as static JSON for the Next.js frontend.

Run from the repo root:
    python scripts/export_web_data.py

Reads from streamlit/ (parquet + CSVs) and writes to web/public/data/.
Every array row is a compact list so files stay small; the frontend decodes
them using the lookup tables stored alongside the rows.
"""

from __future__ import annotations

import ast
import json
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Any

import nltk
import pandas as pd
from nltk.corpus import stopwords

REPO_ROOT = Path(__file__).resolve().parent.parent
SOURCE_DIR = REPO_ROOT / "streamlit"
OUT_DIR = REPO_ROOT / "web" / "public" / "data"

sys.path.insert(0, str(SOURCE_DIR))
from clean_countries import name_to_iso3  # noqa: E402  (needs SOURCE_DIR on path)

NOISE_TOPICS = {"bla_bla", "data_stats"}
WORDCLOUD_TOP_WORDS = 100
MIN_BIGRAM_COUNT = 5
MIN_WORD_COUNT = 2
TOKEN_PATTERN = re.compile(r"\w[\w']+")

CUSTOM_STOPWORDS = [
    "united nations",
    "general assembly",
    "international law",
    "international community",
    "international criminal",
    "international criminal court",
    "international peace",
    "international security",
    "international tribunal",
    "international cooperation",
    "united nations general assembly",
    "united kingdom",
    "united nations security",
    "united nations general",
    "sierra leonean",
    "sierra leoneans",
    "per cent",
    "mr president",
    "small island",
    "democratic republic",
    "people republic",
    "republic congo",
    "republic iran",
    "republic korea",
    "united",
    "nations",
    "people",
    "shall",
    "president",
    "delegation",
    "world",
    "herzegovina",
    "year",
    "argentine",
    "today",
    "state",
    "country",
    "also",
    "must",
    "states",
    "continue",
    "one",
    "need",
    "region",
    "however",
    "new",
    "many",
    "time",
    "countries",
    "international",
    "well",
    "like",
    "area",
    "take",
    "end",
    "rule",
    "great",
    "mr",
]


def write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, separators=(",", ":"), ensure_ascii=False))
    print(f"wrote {path.relative_to(REPO_ROOT)} ({path.stat().st_size / 1024:.0f} KB)")


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def export_meta_and_counts() -> None:
    topics_meta = pd.read_csv(SOURCE_DIR / "topics_meta.csv")
    labels = pd.read_csv(SOURCE_DIR / "topic_labels.csv")

    topic_names = [t for t in labels["topic_name"] if t not in NOISE_TOPICS]
    topic_info = []
    for _, row in labels.iterrows():
        if row["topic_name"] in NOISE_TOPICS:
            continue
        topic_info.append(
            {
                "name": row["topic_name"],
                "words": ast.literal_eval(row["top_5_words"]),
            }
        )

    topics_meta = topics_meta[~topics_meta["topic"].isin(NOISE_TOPICS)].dropna(
        subset=["country", "topic"]
    )
    countries = sorted(topics_meta["country"].unique())
    country_index = {name: i for i, name in enumerate(countries)}
    topic_index = {name: i for i, name in enumerate(topic_names)}

    iso_by_country = (
        topics_meta.groupby("country")["iso"].agg(lambda s: s.mode().iat[0]).to_dict()
    )
    continent_by_country = (
        topics_meta.groupby("country")["continent"]
        .agg(lambda s: s.mode().iat[0] if not s.mode().empty else "")
        .to_dict()
    )

    grouped = (
        topics_meta.groupby(["year", "country", "topic"])
        .size()
        .reset_index(name="count")
    )
    topic_totals = grouped.groupby("topic")["count"].sum().to_dict()
    for info in topic_info:
        info["count"] = int(topic_totals.get(info["name"], 0))

    rows = [
        [int(r.year), country_index[r.country], topic_index[r.topic], int(r.count)]
        for r in grouped.itertuples(index=False)
    ]

    write_json(
        OUT_DIR / "meta.json",
        {
            "topics": topic_info,
            "countries": countries,
            "iso": [iso_by_country[c] for c in countries],
            "continents": [continent_by_country[c] for c in countries],
            "yearMin": int(grouped["year"].min()),
            "yearMax": int(grouped["year"].max()),
        },
    )
    write_json(OUT_DIR / "counts.json", {"rows": rows})


def export_umap() -> None:
    umap = pd.read_csv(SOURCE_DIR / "speeches_umap.csv")
    umap = umap[~umap["topic"].isin(NOISE_TOPICS)].dropna(subset=["country", "topic"])
    countries = sorted(umap["country"].unique())
    topics = sorted(umap["topic"].unique())
    continents = sorted(umap["continent"].dropna().unique())
    country_index = {n: i for i, n in enumerate(countries)}
    topic_index = {n: i for i, n in enumerate(topics)}
    continent_index = {n: i for i, n in enumerate(continents)}
    continent_by_country = (
        umap.groupby("country")["continent"]
        .agg(lambda s: s.mode().iat[0] if not s.mode().empty else "")
        .to_dict()
    )

    rows = [
        [
            int(r.year),
            country_index[r.country],
            topic_index[r.topic],
            int(r.count),
            round(float(r.umap_1), 3),
            round(float(r.umap_2), 3),
            continent_index.get(r.continent, -1),
        ]
        for r in umap.itertuples(index=False)
    ]
    write_json(
        OUT_DIR / "umap.json",
        {
            "countries": countries,
            "topics": topics,
            "continents": continents,
            "continentOfCountry": [continent_by_country.get(c, "") for c in countries],
            "rows": rows,
        },
    )


def export_mentioned() -> None:
    mentioned = pd.read_csv(SOURCE_DIR / "mentioned_countries_agg.csv").dropna()
    mentioned = mentioned[~mentioned["topic"].isin(NOISE_TOPICS)]
    countries = sorted(mentioned["country_mentioned"].unique())
    topics = sorted(mentioned["topic"].unique())
    country_index = {n: i for i, n in enumerate(countries)}
    topic_index = {n: i for i, n in enumerate(topics)}

    rows = [
        [
            int(r.year),
            topic_index[r.topic],
            country_index[r.country_mentioned],
            int(r.country_count),
        ]
        for r in mentioned.itertuples(index=False)
    ]
    write_json(
        OUT_DIR / "mentioned.json",
        {
            "countries": countries,
            "iso3": [name_to_iso3(c) for c in countries],
            "topics": topics,
            "rows": rows,
        },
    )


def build_stopword_sets() -> tuple[set[str], set[str]]:
    nltk.download("stopwords", quiet=True)
    all_stop = {w.lower() for w in stopwords.words("english")} | {
        w.lower() for w in CUSTOM_STOPWORDS
    }
    single = {w for w in all_stop if " " not in w}
    phrases = {w for w in all_stop if " " in w}
    return single, phrases


def count_terms(
    text: str, single_stop: set[str], phrase_stop: set[str], extra_stop: str
) -> Counter:
    extra = {extra_stop.lower()} if extra_stop else set()
    words = []
    for token in TOKEN_PATTERN.findall(text):
        word = token.lower()
        if word.endswith("'s"):
            word = word[:-2]
        if word.isdigit() or word in single_stop or word in extra:
            continue
        words.append(word)

    counts: Counter = Counter(words)
    bigrams = Counter(f"{a} {b}" for a, b in zip(words, words[1:]))
    for phrase, n in bigrams.items():
        if n >= MIN_BIGRAM_COUNT and phrase not in phrase_stop:
            counts[phrase] = n
    return Counter({w: n for w, n in counts.items() if n >= MIN_WORD_COUNT})


def top_words(counter: Counter) -> list[list[Any]]:
    return [[w, n] for w, n in counter.most_common(WORDCLOUD_TOP_WORDS)]


def export_wordclouds() -> None:
    slim = pd.read_parquet(SOURCE_DIR / "speeches_slim.parquet")
    for col in ("country", "iso", "topic"):
        slim[col] = slim[col].astype(str)
    single_stop, phrase_stop = build_stopword_sets()

    merged = slim.groupby(["year", "country"], observed=True)["speeches"].apply(
        " ".join
    )

    by_country: dict[str, Counter] = {}
    by_year: dict[int, Counter] = {}
    overall: Counter = Counter()
    per_country_years: dict[str, dict[int, list]] = {}

    for (year, country), text in merged.items():
        counts = count_terms(text, single_stop, phrase_stop, extra_stop=country)
        by_country.setdefault(country, Counter()).update(counts)
        by_year.setdefault(int(year), Counter()).update(counts)
        overall.update(counts)
        per_country_years.setdefault(country, {})[int(year)] = top_words(counts)

    countries = sorted(per_country_years)
    for country in countries:
        write_json(
            OUT_DIR / "wordcloud" / "country" / f"{slugify(country)}.json",
            {
                "all": top_words(by_country[country]),
                "years": {
                    str(y): w for y, w in sorted(per_country_years[country].items())
                },
            },
        )
    for year, counter in sorted(by_year.items()):
        write_json(OUT_DIR / "wordcloud" / "year" / f"{year}.json", top_words(counter))
    write_json(OUT_DIR / "wordcloud" / "all.json", top_words(overall))
    write_json(
        OUT_DIR / "wordcloud" / "index.json",
        {
            "countries": [{"name": c, "slug": slugify(c)} for c in countries],
            "years": sorted(by_year),
        },
    )


def main() -> None:
    export_meta_and_counts()
    export_umap()
    export_mentioned()
    export_wordclouds()


if __name__ == "__main__":
    main()
