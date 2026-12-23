/** [x, y, topic, year, country, first words]. The positions go from 0 to 1000. */
export type ModelPoint = [number, number, number, number, string, string];

export interface ModelExample {
  country: string;
  year: number;
  text: string;
  topic: number;
  /** What to say when the model is wrong. */
  note: string | null;
  /** Cosine similarity with every topic, in the order of ModelData.topics. */
  scores: number[];
}

/** Written by scripts/build_model_data.py. */
export interface ModelData {
  topics: string[];
  points: ModelPoint[];
  examples: ModelExample[];
  agreement: number;
  closeCalls: number;
  vectorSize: number;
}
