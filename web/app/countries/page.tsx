"use client";

import Link from "next/link";
import { type PointerEvent, useMemo, useState } from "react";
import Globe from "@/components/Globe";
import { Field, Loading, Ranking, Select, Workspace } from "@/components/ui";
import { countryOptions, formatCountry } from "@/lib/countries";
import { type CountsData, type Land, type Meta, useJson, type WorldData } from "@/lib/data";
import { pageAt } from "@/lib/pages";
import { formatTopic, SHARED_TOPIC, styleOf, TOPIC_ORDER, topicInSentence, topicVars } from "@/lib/palette";
import { useUrlState } from "@/lib/useUrlState";

const PAGE = pageAt("/countries");
const DEFAULT_COUNTRY = "Spain";
/** A topic has to fill this much of the speeches before it can define a country. */
const MIN_SHARE = 0.05;
const TICKS = [1950, 1970, 1990, 2010];
const ACRONYM = /^[A-Z]{2,}s?$/;
const SHOWN_TOPICS = 9;
const OTHER_LAND = "#b9c1ce";

type Tally = Map<string, number>;

const add = (tally: Tally, key: string, count: number) => tally.set(key, (tally.get(key) ?? 0) + count);
const sum = (tally: Tally) => [...tally.values()].reduce((total, count) => total + count, 0);
const percent = (share: number) => `${Math.round(share * 100)}%`;

/** Any of the words that define a topic. Acronyms are left out: "WHO" also finds every "who". */
function searchWords(meta: Meta, topic: string): string {
  const words = meta.topics.find((item) => item.name === topic)?.words ?? [];
  return words
    .filter((word) => !ACRONYM.test(word))
    .map((word) => (word.includes(" ") ? `"${word}"` : word))
    .join(" OR ");
}

/** Every year as a column, divided by topic. */
function Years({ years, meta, name }: { years: Map<number, Tally>; meta: Meta; name: string }) {
  const [read, setRead] = useState<number | null>(null);
  const span = meta.yearMax - meta.yearMin + 1;
  const tally = read === null ? undefined : years.get(read);
  const top = tally && [...tally].sort((one, other) => other[1] - one[1])[0];

  function handlePointer(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const at = Math.floor(((event.clientX - box.left) / box.width) * span);
    setRead(meta.yearMin + Math.min(span - 1, Math.max(0, at)));
  }

  return (
    <div className="years">
      <p aria-live="polite">
        {read === null
          ? `What ${name} spoke about, year by year`
          : tally && top
            ? `${read}: ${percent(top[1] / sum(tally))} about ${topicInSentence(top[0])}`
            : `${read}: no speech`}
      </p>
      <svg
        viewBox={`0 0 ${span} 100`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`The topics of ${name}, year by year, as shares of its speech.`}
        onPointerMove={handlePointer}
        onPointerDown={handlePointer}
        onPointerLeave={() => setRead(null)}
      >
        {[...years].map(([year, counts]) => {
          const total = sum(counts);
          let bottom = 100;
          return (
            <g key={year} opacity={read === null || read === year ? 1 : 0.45}>
              {TOPIC_ORDER.filter((topic) => counts.has(topic)).map((topic) => {
                const height = ((counts.get(topic) ?? 0) / total) * 100;
                bottom -= height;
                return (
                  <rect
                    key={topic}
                    x={year - meta.yearMin}
                    y={bottom}
                    width={0.88}
                    height={height}
                    fill={styleOf(topic).colour}
                  />
                );
              })}
            </g>
          );
        })}
      </svg>
      <p className="years__ticks" aria-hidden="true">
        {TICKS.map((tick) => (
          <span key={tick} style={{ left: `${((tick - meta.yearMin + 0.44) / span) * 100}%` }}>
            {tick}
          </span>
        ))}
      </p>
    </div>
  );
}

function CountryBody({ meta, counts, world }: { meta: Meta; counts: CountsData; world: WorldData }) {
  const [picked, setPicked] = useUrlState("country", DEFAULT_COUNTRY);
  const country = meta.countries.includes(picked) ? picked : DEFAULT_COUNTRY;

  const everyone = useMemo(() => {
    const tally: Tally = new Map();
    for (const [, , topic, count] of counts.rows) {
      if (meta.topics[topic].name !== SHARED_TOPIC) add(tally, meta.topics[topic].name, count);
    }
    return tally;
  }, [meta, counts]);

  const { years, own } = useMemo(() => {
    const index = meta.countries.indexOf(country);
    const perYear = new Map<number, Tally>();
    const tally: Tally = new Map();
    for (const [year, speaker, topic, count] of counts.rows) {
      const name = meta.topics[topic].name;
      if (speaker !== index || name === SHARED_TOPIC) continue;
      const ofYear: Tally = perYear.get(year) ?? new Map<string, number>();
      add(ofYear, name, count);
      perYear.set(year, ofYear);
      add(tally, name, count);
    }
    return { years: perYear, own: tally };
  }, [meta, counts, country]);

  const [ownTotal, everyoneTotal] = [sum(own), sum(everyone)];
  const usual = (topic: string) => (everyone.get(topic) ?? 0) / everyoneTotal;
  const [topic, count] = [...own]
    .filter(([, value]) => value / ownTotal >= MIN_SHARE)
    .sort((one, other) => other[1] / ownTotal / usual(other[0]) - one[1] / ownTotal / usual(one[0]))[0];
  const name = formatCountry(country);
  const isChosen = (land: Land) => land.country !== null && meta.countries[land.country] === country;
  const spoke = [...years.keys()];

  const ranked = [...own].sort((one, other) => other[1] - one[1]).slice(0, SHOWN_TOPICS);
  const widest = Math.max(...ranked.map(([item, value]) => Math.max(value / ownTotal, usual(item))));

  return (
    <Workspace
      page={PAGE}
      style={topicVars(topic)}
      controls={
        <>
          <Field label="Country">
            <Select label="Country" value={country} options={countryOptions(meta.countries)} onChange={setPicked} />
          </Field>
          <p className="note">Or click one on the globe.</p>
          <p className="finding">
            {name} talks about <em>{topicInSentence(topic)}</em> more than most
          </p>
          <p>
            {percent(count / ownTotal)} of its speeches, against {percent(usual(topic))} for all countries.
          </p>
          <p>
            <Link href={`/search?${new URLSearchParams({ q: searchWords(meta, topic), country, topic })}`}>
              Read what {name} said about it
            </Link>
          </p>
        </>
      }
      read={
        <>
          <p className="finding">Its topics, against the average</p>
          <Ranking
            items={ranked.map(([item, value]) => ({
              id: item,
              name: formatTopic(item),
              share: value / ownTotal / widest,
              mark: usual(item) / widest,
              value: percent(value / ownTotal),
              colour: styleOf(item).colour,
            }))}
          />
          <p className="note">
            The black mark is the average of all countries. {name} spoke in {spoke.length}{" "}
            {spoke.length === 1 ? "debate" : "debates"}, {Math.min(...spoke)} to {Math.max(...spoke)}.
          </p>
        </>
      }
    >
      <div className="view view--colour">
        <Globe
          lands={world.lands}
          fillOf={(land) => (isChosen(land) ? styleOf(topic).colour : OTHER_LAND)}
          focus={world.lands.find(isChosen) ?? null}
          onPick={(land) => {
            if (land.country !== null) setPicked(meta.countries[land.country]);
          }}
          describe={(land) => land.name}
          label={`Globe turned to ${name}`}
        />
      </div>
      <Years years={years} meta={meta} name={name} />
    </Workspace>
  );
}

export default function CountriesPage() {
  const meta = useJson<Meta>("/data/meta.json");
  const counts = useJson<CountsData>("/data/counts.json");
  const world = useJson<WorldData>("/data/world.json");
  return meta.data && counts.data && world.data ? (
    <CountryBody meta={meta.data} counts={counts.data} world={world.data} />
  ) : (
    <Loading page={PAGE} error={meta.error ?? counts.error ?? world.error} />
  );
}
