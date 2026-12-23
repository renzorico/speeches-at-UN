"use client";

import Decision from "@/components/home/Decision";
import Galaxy from "@/components/home/Galaxy";
import { useJson } from "@/lib/data";
import type { ModelData } from "@/lib/model";
import css from "./home.module.css";

const percent = (share: number) => `${Math.round(share * 100)}%`;

/** The machine learning behind the race, shown with real paragraphs. */
export default function Machine() {
  const model = useJson<ModelData>("/data/model.json");
  if (!model.data) {
    return (
      <p className={css.waiting} role="status">
        {model.error ?? "Loading the model’s view…"}
      </p>
    );
  }
  const { data } = model;
  return (
    <>
      <section className={css.section}>
        <header>
          <h2>How a machine reads a speech</h2>
          <p>
            A language model turns each paragraph into {data.vectorSize} numbers that describe its meaning. Then it
            compares them with the definition of every topic. Try it on real paragraphs.
          </p>
        </header>
        <Decision data={data} />
      </section>
      <section className={css.section}>
        <header>
          <h2>Similar meanings land close together</h2>
          <p>
            Each dot is one of {data.points.length.toLocaleString("en-US")} random paragraphs. UMAP squeezes the{" "}
            {data.vectorSize} numbers into two, without seeing the topics. The colours were added afterwards, and they
            still form groups. Point at a dot to read it.
          </p>
        </header>
        <Galaxy data={data} />
      </section>
      <section className={css.section}>
        <header>
          <h2>How it was built, and how sure it is</h2>
          <p>
            Not always sure. In {percent(data.closeCalls)} of these paragraphs, the second topic is less than 0.02 behind the
            first. Nobody has labelled the speeches by hand, so there is no accuracy score. Read the colours as a strong
            hint, not as the truth.
          </p>
        </header>
        <dl className={css.steps}>
          <div>
            <dt>117,496</dt>
            <dd>paragraphs, split from the speeches of 76 years</dd>
          </div>
          <div>
            <dt>{data.vectorSize}</dt>
            <dd>numbers for each one, from all-mpnet-base-v2 (Sentence Transformers)</dd>
          </div>
          <div>
            <dt>15</dt>
            <dd>topic definitions, compared by cosine similarity, with no training</dd>
          </div>
          <div>
            <dt>2</dt>
            <dd>dimensions left after UMAP, to draw the map above</dd>
          </div>
        </dl>
      </section>
    </>
  );
}
