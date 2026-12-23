"use client";

import cloud from "d3-cloud";
import { useEffect, useState } from "react";
import type { WordCount } from "@/lib/data";
import { useSize } from "@/lib/hooks";

const MAX_WORDS_WIDE = 60;
const MAX_WORDS_NARROW = 35;
const NARROW = 700;
const FONT_WEIGHT = 900;
const COLOURS = ["#15171c", "#2a49b8", "#e3342a", "#0a7a4b", "#8748d8"];
/** The same every time, so a word stays where you saw it. */
const SEED = 1946;

interface PlacedWord {
  text: string;
  count: number;
  size: number;
  x: number;
  y: number;
  rotate: number;
}

type CloudWord = cloud.Word & { count: number };

interface WordCloudProps {
  words: WordCount[];
  onPick: (word: string) => void;
}

function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

export default function WordCloud({ words, onPick }: WordCloudProps) {
  const [frame, width, height] = useSize<HTMLDivElement>();
  const [placed, setPlaced] = useState<PlacedWord[]>([]);
  const narrow = width < NARROW;

  useEffect(() => {
    const top = words.slice(0, narrow ? MAX_WORDS_NARROW : MAX_WORDS_WIDE);
    if (top.length === 0 || width === 0 || height === 0) return;
    let cancelled = false;
    const [smallest, largest] = narrow ? [13, 52] : [15, Math.min(104, width / 9)];
    const counts = top.map(([, count]) => count);
    const [max, min] = [Math.max(...counts), Math.min(...counts)];
    const scale = (count: number) =>
      max === min ? (smallest + largest) / 2 : smallest + ((count - min) / (max - min)) * (largest - smallest);

    const family = getComputedStyle(frame.current ?? document.body).fontFamily;
    const layout = cloud<CloudWord>()
      .size([width, height])
      .words(top.map(([text, count]) => ({ text, count, size: scale(count) })))
      .padding(narrow ? 2 : 4)
      .rotate(0)
      .random(seededRandom(SEED))
      .font(family)
      .fontWeight(FONT_WEIGHT)
      .fontSize((word) => word.size ?? smallest)
      .on("end", (output) => {
        setPlaced(
          output.map((word) => ({
            text: word.text ?? "",
            count: word.count,
            size: word.size ?? smallest,
            x: word.x ?? 0,
            y: word.y ?? 0,
            rotate: word.rotate ?? 0,
          })),
        );
      });
    // The layout measures the letters, so the font has to be there first.
    document.fonts.load(`${FONT_WEIGHT} 40px ${family}`).finally(() => {
      if (!cancelled) layout.start();
    });
    return () => {
      cancelled = true;
      layout.stop();
    };
  }, [words, width, height, narrow, frame]);

  return (
    <div className="cloud" ref={frame}>
      <svg width={width} height={height} aria-label="The most used words, larger when used more">
        <g transform={`translate(${width / 2},${height / 2})`}>
          {placed.map((word, index) => (
            <a
              key={word.text}
              href={`/search?q=${encodeURIComponent(word.text)}`}
              aria-label={`${word.text}, ${word.count.toLocaleString("en-US")} times. Search for it`}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey) return;
                event.preventDefault();
                onPick(word.text);
              }}
            >
              <text
                textAnchor="middle"
                transform={`translate(${word.x},${word.y}) rotate(${word.rotate})`}
                style={{ fontSize: word.size, fontWeight: FONT_WEIGHT, fill: COLOURS[index % COLOURS.length] }}
              >
                <title>{`${word.count.toLocaleString("en-US")} times`}</title>
                {word.text}
              </text>
            </a>
          ))}
        </g>
      </svg>
    </div>
  );
}
