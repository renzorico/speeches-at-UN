"use client";

import { type CSSProperties, useState } from "react";
import { formatCountry } from "@/lib/countries";
import type { ModelData } from "@/lib/model";
import { styleOf } from "@/lib/palette";
import css from "./home.module.css";

const SHOWN_SCORES = 8;

/** One real paragraph, and how close the model puts it to each topic. */
export default function Decision({ data }: { data: ModelData }) {
  const [chosen, setChosen] = useState(0);
  const example = data.examples[chosen];
  const ranked = example.scores
    .map((score, index) => ({ topic: data.topics[index], score }))
    .sort((one, other) => other.score - one.score);
  const winner = styleOf(ranked[0].topic);

  return (
    <div className={css.decision} style={{ "--c": winner.colour, "--k": winner.ink } as CSSProperties}>
      <div className={css.examples} role="group" aria-label="Choose a paragraph">
        {data.examples.map((item, index) => (
          <button
            key={`${item.country}${item.year}`}
            type="button"
            aria-pressed={index === chosen}
            onClick={() => setChosen(index)}
          >
            {formatCountry(item.country)} {item.year}
          </button>
        ))}
      </div>
      <blockquote>
        <p>{example.text}</p>
      </blockquote>
      <div className={css.verdict} aria-live="polite">
        <p>
          The model says <strong>{winner.label}</strong>
        </p>
        {example.note ? <p className={css.wrong}>{example.note}</p> : null}
        <ol>
          {ranked.slice(0, SHOWN_SCORES).map(({ topic, score }, position) => (
            <li key={topic} data-winner={position === 0 || undefined} style={{ "--share": score } as CSSProperties}>
              <span>{styleOf(topic).label}</span>
              <i />
              <b>{score.toFixed(2)}</b>
            </li>
          ))}
        </ol>
        <p className={css.unit}>Cosine similarity with the definition of each topic. The highest wins.</p>
      </div>
    </div>
  );
}
