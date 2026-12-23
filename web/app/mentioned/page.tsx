"use client";

import { type CSSProperties, useMemo } from "react";
import Globe from "@/components/Globe";
import Timeline, { YearBars } from "@/components/Timeline";
import TopicTags from "@/components/TopicTags";
import { Field, Loading, Ranking, Workspace } from "@/components/ui";
import { formatCountry, SPOKEN_NAMES } from "@/lib/countries";
import { type Land, type MentionedData, useJson, type WorldData } from "@/lib/data";
import { usePlayer } from "@/lib/hooks";
import { pageAt } from "@/lib/pages";
import { TOPIC_ORDER, topicInSentence, topicVars } from "@/lib/palette";
import { useUrlNumber, useUrlState } from "@/lib/useUrlState";

const PAGE = pageAt("/mentioned");
const EVERYTHING = "";
const NOBODY = "";
const NO_YEAR = 0;
const FIRST_YEAR = 1946;
const YEARS = 76;
const YEAR_MS = 1900;
const LEADERS = 10;
const LABELLED = 3;
/** Many speakers say only "Korea". It keeps its own row, and is drawn on the South. */
const [KOREA, SOUTH_KOREA] = ["Korea", "KOR"];
const LAND_COLOUR = "#dde2e9";
const NAMED_COLOUR = "#b3bac7";
/** The blue of the United Nations flag, when no topic is chosen. */
const UN_BLUE = { "--c": "#5b92e5", "--k": "#15171c" } as CSSProperties;

/** Mentions of one country, year by year. */
interface Named {
  id: string;
  name: string;
  land: Land | null;
  values: number[];
}

const times = (count: number) => `${count.toLocaleString("en-US")} ${count === 1 ? "time" : "times"}`;

function MentionedBody({ data, world }: { data: MentionedData; world: WorldData }) {
  const [topicName, setTopicName] = useUrlState("topic", EVERYTHING);
  const [chosenId, setChosenId] = useUrlState("country", NOBODY);
  const [urlYear, setUrlYear] = useUrlNumber("year", NO_YEAR);
  const player = usePlayer(YEARS, YEAR_MS, {
    start: Math.max(0, urlYear - FIRST_YEAR),
    autoplay: urlYear === NO_YEAR,
  });
  const topicIndex = data.topics.indexOf(topicName);
  const topic = topicIndex === -1 ? EVERYTHING : topicName;

  const countries = useMemo(() => {
    const landByIso = new Map(world.lands.map((land) => [land.iso, land]));
    const found = new Map<string, Named>();
    for (const [year, rowTopic, country, count] of data.rows) {
      if (topicIndex !== -1 && rowTopic !== topicIndex) continue;
      const spoken = data.countries[country];
      const iso = data.iso3[country] ?? SPOKEN_NAMES[spoken] ?? (spoken === KOREA ? KOREA : null);
      // What is left are cities, regions and misspellings.
      if (iso === null) continue;
      const land = landByIso.get(iso === KOREA ? SOUTH_KOREA : iso) ?? null;
      const named = found.get(iso) ?? {
        id: iso,
        name: (iso === KOREA ? null : land?.name) ?? formatCountry(spoken),
        land,
        values: new Array<number>(YEARS).fill(0),
      };
      named.values[year - FIRST_YEAR] += count;
      found.set(iso, named);
    }
    return [...found.values()];
  }, [data, world, topicIndex]);

  const { at } = player;
  const year = FIRST_YEAR + at;
  const ranked = countries
    .filter((country) => country.values[at] > 0)
    .sort((one, other) => other.values[at] - one.values[at]);
  const chosen = countries.find((country) => country.id === chosenId) ?? null;
  const leader = ranked[0];
  const most = leader?.values[at] ?? 1;
  // The largest first, for the two that share a place.
  const onGlobe = ranked.filter(
    (country, position) => ranked.findIndex((other) => other.land === country.land) === position,
  );
  const countByLand = new Map(onGlobe.map((country) => [country.land, country.values[at]]));
  const perYear = useMemo(
    () => Array.from({ length: YEARS }, (_, position) => Math.max(0, ...countries.map((item) => item.values[position]))),
    [countries],
  );

  const pick = (id: string) => setChosenId(id === chosenId ? NOBODY : id);

  return (
    <Workspace
      page={PAGE}
      style={topic === EVERYTHING ? UN_BLUE : topicVars(topic)}
      controls={
        <Field label="When the speech is about">
          <div className="topics">
            <button type="button" aria-pressed={topic === EVERYTHING} onClick={() => setTopicName(EVERYTHING)}>
              <i aria-hidden="true" />
              Any topic
            </button>
          </div>
          <TopicTags
            topics={TOPIC_ORDER.filter((name) => data.topics.includes(name))}
            active={[topic]}
            onToggle={(name) => setTopicName(name === topic ? EVERYTHING : name)}
          />
        </Field>
      }
      read={
        <>
          <p className="finding">
            {chosen
              ? `${chosen.name}: named ${times(chosen.values[at])} in ${year}`
              : leader
                ? `${leader.name} is the most named in ${year}`
                : `Nobody was named in ${year}${topic ? ` about ${topicInSentence(topic)}` : ""}`}
          </p>
          <Ranking
            items={ranked.slice(0, LEADERS).map((country) => ({
              id: country.id,
              name: country.name,
              share: country.values[at] / most,
              value: country.values[at].toLocaleString("en-US"),
            }))}
            active={chosenId}
            onPick={pick}
          />
          <p className="note">Times named by all speakers. Click a country to follow it through the years.</p>
        </>
      }
    >
      <div className="view view--colour">
        <strong className="big-year">{year}</strong>
        <Globe
          lands={world.lands}
          fillOf={(land) => (countByLand.has(land) ? NAMED_COLOUR : LAND_COLOUR)}
          spikes={onGlobe.flatMap((country, position) =>
            country.land
              ? [
                  {
                    land: country.land,
                    size: country.values[at] / most,
                    label: position < LABELLED || country === chosen ? country.name : undefined,
                  },
                ]
              : [],
          )}
          focus={chosen ? chosen.land : player.running ? (leader?.land ?? null) : null}
          onPick={(land) => {
            if (land.iso) pick(land.iso);
          }}
          describe={(land) => `${land.name}: named ${times(countByLand.get(land) ?? 0)} in ${year}`}
          label={`Globe with the countries named in ${year}. A longer spike means more mentions. The list has the numbers.`}
        />
      </div>
      <Timeline
        firstYear={FIRST_YEAR}
        length={YEARS}
        at={at}
        running={player.running}
        onToggle={player.toggle}
        onPick={(next) => {
          player.pick(next);
          setUrlYear(FIRST_YEAR + next);
        }}
      >
        <YearBars values={chosen ? chosen.values : perYear} at={at} />
      </Timeline>
    </Workspace>
  );
}

export default function MentionedPage() {
  const mentioned = useJson<MentionedData>("/data/mentioned.json");
  const world = useJson<WorldData>("/data/world.json");
  return mentioned.data && world.data ? (
    <MentionedBody data={mentioned.data} world={world.data} />
  ) : (
    <Loading page={PAGE} error={mentioned.error ?? world.error} />
  );
}
