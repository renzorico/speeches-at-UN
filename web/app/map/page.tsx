"use client";

import { useMemo, useState } from "react";
import Globe from "@/components/Globe";
import TopicTags from "@/components/TopicTags";
import { Field, Loading, Ranking, Workspace, YearRange } from "@/components/ui";
import { type CountsData, type Land, type Meta, useJson, type WorldData } from "@/lib/data";
import { formatCountry } from "@/lib/countries";
import { pageAt } from "@/lib/pages";
import { DEFAULT_TOPIC, mix, NO_DATA, styleOf, TOPIC_ORDER, topicInSentence, topicVars } from "@/lib/palette";
import { useUrlNumber, useUrlState } from "@/lib/useUrlState";

const PAGE = pageAt("/map");
const DEFAULT_YEAR_START = 2015;
const DEFAULT_YEAR_END = 2021;
const LEADERS = 12;
const [WHITE, BLACK] = ["#ffffff", "#000000"];
/** From quiet to loud: the colour of the topic, mixed with white and then with black. */
const STEPS: [string, number][] = [
  [WHITE, 0.28],
  [WHITE, 0.52],
  [WHITE, 0.78],
  [WHITE, 1],
  [BLACK, 0.55],
];

/** The upper limit of each colour. They grow with the square, so one loud country does not hide the rest. */
function stepLimits(max: number): number[] {
  const limits = STEPS.map((_, index) => Math.ceil(max * ((index + 1) / STEPS.length) ** 2));
  return [...new Set(limits)];
}

const paragraphs = (count: number) => `${count.toLocaleString("en-US")} ${count === 1 ? "paragraph" : "paragraphs"}`;

function MapBody({ meta, counts, world }: { meta: Meta; counts: CountsData; world: WorldData }) {
  const [yearStart, setYearStart] = useUrlNumber("year_start", DEFAULT_YEAR_START);
  const [yearEnd, setYearEnd] = useUrlNumber("year_end", DEFAULT_YEAR_END);
  const [topicName, setTopicName] = useUrlState("topic", DEFAULT_TOPIC);
  const [picked, setPicked] = useState<number | null>(null);

  const topicIndex = Math.max(
    0,
    meta.topics.findIndex((topic) => topic.name === topicName),
  );
  const topic = meta.topics[topicIndex].name;

  const { totals, ranked } = useMemo(() => {
    const sums = new Map<number, number>();
    for (const [year, country, rowTopic, count] of counts.rows) {
      if (rowTopic !== topicIndex || year < yearStart || year > yearEnd) continue;
      sums.set(country, (sums.get(country) ?? 0) + count);
    }
    return { totals: sums, ranked: [...sums].sort((one, other) => other[1] - one[1]) };
  }, [counts, topicIndex, yearStart, yearEnd]);

  const max = ranked[0]?.[1] ?? 0;
  const limits = stepLimits(max);
  const colours = STEPS.slice(STEPS.length - limits.length).map(([other, share]) =>
    mix(styleOf(topic).colour, other, share),
  );
  const countOf = (land: Land) => (land.country === null ? 0 : (totals.get(land.country) ?? 0));
  const fillOf = (land: Land) => {
    const count = countOf(land);
    return count === 0 ? NO_DATA : colours[limits.findIndex((limit) => count <= limit)];
  };
  const about = topicInSentence(topic);
  const nameOf = (country: number) => formatCountry(meta.countries[country]);
  const pick = (country: number | null) => setPicked(country === picked ? null : country);
  // The chosen country stays in the list, also when it is not a leader.
  const listed = ranked.slice(0, LEADERS);
  const own = ranked.find(([country]) => country === picked);
  if (own && !listed.includes(own)) listed.splice(-1, 1, own);

  return (
    <Workspace
      page={PAGE}
      style={topicVars(topic)}
      controls={
        <>
          <Field label="Years">
            <YearRange
              min={meta.yearMin}
              max={meta.yearMax}
              value={[yearStart, yearEnd]}
              onChange={([start, end]) => {
                setYearStart(start);
                setYearEnd(end);
              }}
            />
          </Field>
          <Field label="Topic">
            <TopicTags
              topics={TOPIC_ORDER.filter((name) => meta.topics.some((item) => item.name === name))}
              active={[topic]}
              onToggle={setTopicName}
            />
          </Field>
        </>
      }
      read={
        ranked.length === 0 ? (
          <p>No country spoke about this in these years. Try a longer period.</p>
        ) : (
          <>
            <p className="finding" aria-live="polite">
              {nameOf((own ?? ranked[0])[0])}: {paragraphs((own ?? ranked[0])[1])}
              {own ? "" : ", the most"}
            </p>
            <Ranking
              items={listed.map(([country, count]) => ({
                id: String(country),
                name: nameOf(country),
                share: count / max,
                value: count.toLocaleString("en-US"),
              }))}
              active={picked === null ? null : String(picked)}
              onPick={(id) => pick(Number(id))}
            />
            <ul className="scale" aria-label="Colours, by number of paragraphs">
              {limits.map((limit, index) => (
                <li key={limit}>
                  <i style={{ background: colours[index] }} aria-hidden="true" />
                  {(limits[index - 1] ?? 0) + 1}+
                </li>
              ))}
            </ul>
          </>
        )
      }
    >
      <div className="view view--colour">
        <Globe
          lands={world.lands}
          fillOf={fillOf}
          focus={picked === null ? null : (world.lands.find((land) => land.country === picked) ?? null)}
          onPick={(land) => pick(land.country)}
          describe={(land) => `${land.name}: ${countOf(land) === 0 ? "nothing" : paragraphs(countOf(land))}`}
          label={`Globe with the paragraphs about ${about}, ${yearStart} to ${yearEnd}. The list has the numbers.`}
        />
      </div>
    </Workspace>
  );
}

export default function MapPage() {
  const meta = useJson<Meta>("/data/meta.json");
  const counts = useJson<CountsData>("/data/counts.json");
  const world = useJson<WorldData>("/data/world.json");
  return meta.data && counts.data && world.data ? (
    <MapBody meta={meta.data} counts={counts.data} world={world.data} />
  ) : (
    <Loading page={PAGE} error={meta.error ?? counts.error ?? world.error} />
  );
}
