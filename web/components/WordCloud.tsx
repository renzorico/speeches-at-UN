"use client";

import cloud from "d3-cloud";
import { useEffect, useState } from "react";
import type { WordCount } from "@/lib/data";

const WIDTH = 1000;
const HEIGHT = 420;
const MAX_WORDS = 50;
const MIN_FONT = 14;
const MAX_FONT = 80;
const ROTATED_EVERY = 10;
const PALETTE = ["#08306b", "#08519c", "#2171b5", "#4292c6", "#6baed6"];

interface PlacedWord {
  text: string;
  size: number;
  x: number;
  y: number;
  rotate: number;
}

interface WordCloudProps {
  words: WordCount[];
}

export default function WordCloud({ words }: WordCloudProps) {
  const [placed, setPlaced] = useState<PlacedWord[]>([]);

  useEffect(() => {
    const top = words.slice(0, MAX_WORDS);
    if (top.length === 0) return;

    const counts = top.map(([, count]) => count);
    const max = Math.max(...counts);
    const min = Math.min(...counts);
    const scale = (count: number) =>
      max === min ? (MIN_FONT + MAX_FONT) / 2 : MIN_FONT + ((count - min) / (max - min)) * (MAX_FONT - MIN_FONT);

    const layout = cloud<cloud.Word>()
      .size([WIDTH, HEIGHT])
      .words(top.map(([text, count]) => ({ text, size: scale(count) })))
      .padding(3)
      .rotate((_, index) => (index % ROTATED_EVERY === ROTATED_EVERY - 1 ? 90 : 0))
      .font("sans-serif")
      .fontSize((word) => word.size ?? MIN_FONT)
      .on("end", (output) => {
        setPlaced(
          output.map((word) => ({
            text: word.text ?? "",
            size: word.size ?? MIN_FONT,
            x: word.x ?? 0,
            y: word.y ?? 0,
            rotate: word.rotate ?? 0,
          })),
        );
      });
    layout.start();
    return () => {
      layout.stop();
    };
  }, [words]);

  if (words.length === 0) return null;

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={`Word cloud of the most frequent terms: ${words
        .slice(0, 10)
        .map(([word]) => word)
        .join(", ")}`}
      className="w-full rounded-lg border border-slate-200 bg-white"
    >
      <g transform={`translate(${WIDTH / 2},${HEIGHT / 2})`}>
        {placed.map((word, index) => (
          <text
            key={word.text}
            textAnchor="middle"
            transform={`translate(${word.x},${word.y}) rotate(${word.rotate})`}
            fontSize={word.size}
            fontFamily="sans-serif"
            fill={PALETTE[index % PALETTE.length]}
          >
            {word.text}
          </text>
        ))}
      </g>
    </svg>
  );
}
