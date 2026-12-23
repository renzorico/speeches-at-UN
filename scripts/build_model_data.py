"""Build web/public/data/model.json: what the topic model sees, for the machine learning section.

Encodes a random sample of paragraphs and a few chosen ones with the model used in project/classify_topics.py,
then projects the sample to two dimensions with UMAP. Run from the repo root:
    pip install sentence-transformers umap-learn pandas
    python scripts/build_model_data.py
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd
import umap
from sentence_transformers import SentenceTransformer

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "web" / "public" / "data" / "model.json"
MODEL_NAME = "all-mpnet-base-v2"
SAMPLE_SIZE = 9000
SEED = 1946
BATCH_SIZE = 64
SNIPPET_LENGTH = 110
GRID = 1000
# iso, year, words that find one paragraph, and what to say when the model is wrong.
EXAMPLES = [
    ("TUV", 2014, "if we save Tuvalu", None),
    ("HTI", 1994, "coffee of reconciliation", None),
    ("IDN", 1960, "Imperialism is not yet dead", None),
    ("PRT", 1979, "following poem", None),
    ("IRN", 1987, "Women as scientists", None),
    ("HUN", 1957, "banning of nuclear weapons", "It is wrong here. The subject is nuclear weapons, but the formal tone wins."),
]


def tidy(text: str) -> str:
    return " ".join(str(text).split())


def find_examples(frame: pd.DataFrame) -> pd.DataFrame:
    """The shortest paragraph that matches each example, so it can be read at a glance."""
    found = []
    for iso, year, words, note in EXAMPLES:
        rows = frame[(frame["iso"] == iso) & (frame["year"] == year) & frame["speeches"].str.contains(words, case=False)]
        if rows.empty:
            print(f"No paragraph for {iso} {year} {words!r}")
            continue
        found.append(rows.loc[rows["speeches"].str.len().idxmin()].to_dict() | {"note": note})
    return pd.DataFrame(found).astype({"note": object}).reset_index(drop=True)


def main() -> None:
    columns = ["iso", "year", "country", "speeches", "topic", "topic_similarity"]
    frame = pd.read_csv(ROOT / "data" / "speeches_paragraphs.csv", usecols=columns)
    frame["speeches"] = frame["speeches"].fillna("").map(tidy)
    definitions = pd.read_csv(ROOT / "raw_data" / "topic_definitions.csv")
    topics = definitions["Name"].str.strip().tolist()

    sample = frame.sample(SAMPLE_SIZE, random_state=SEED)
    examples = find_examples(frame)
    model = SentenceTransformer(MODEL_NAME)
    anchors = model.encode(definitions["Text"].str.strip().tolist(), normalize_embeddings=True)
    texts = pd.concat([sample["speeches"], examples["speeches"]]).tolist()
    vectors = model.encode(texts, batch_size=BATCH_SIZE, normalize_embeddings=True, show_progress_bar=True)
    scores = vectors @ anchors.T
    best = scores.argmax(axis=1)

    stored = pd.concat([sample["topic"], examples["topic"]]).tolist()
    agreement = np.mean([topics[index] == name for index, name in zip(best, stored)])
    ordered = np.sort(scores, axis=1)
    margin = ordered[:, -1] - ordered[:, -2]
    print(f"Same topic as the stored one: {agreement:.1%}; margin below 0.02: {np.mean(margin < 0.02):.1%}")

    points = umap.UMAP(n_neighbors=20, min_dist=0.12, metric="cosine", random_state=SEED).fit_transform(
        vectors[:SAMPLE_SIZE]
    )
    low, high = np.percentile(points, 0.3, axis=0), np.percentile(points, 99.7, axis=0)
    placed = (np.clip((points - low) / (high - low), 0, 1) * GRID).round().astype(int)

    data = {
        "topics": topics,
        "points": [
            [int(x), int(y), int(topics.index(topic)), int(year), country, text[:SNIPPET_LENGTH]]
            for (x, y), topic, year, country, text in zip(
                placed, sample["topic"], sample["year"], sample["country"], sample["speeches"]
            )
        ],
        "examples": [
            {
                "country": row["country"],
                "year": int(row["year"]),
                "text": row["speeches"],
                "topic": topics.index(row["topic"]),
                "note": row["note"],
                "scores": [round(float(score), 3) for score in scores[SAMPLE_SIZE + position]],
            }
            for position, (_, row) in enumerate(examples.iterrows())
        ],
        "agreement": round(float(agreement), 3),
        "closeCalls": round(float(np.mean(margin < 0.02)), 3),
        "vectorSize": int(vectors.shape[1]),
    }
    OUT_PATH.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"{OUT_PATH.name}: {OUT_PATH.stat().st_size / 1e6:.1f} MB, {len(data['examples'])} examples")


if __name__ == "__main__":
    main()
