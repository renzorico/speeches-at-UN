import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

const MAX_QUERY_LENGTH = 200;
const MAX_RESULTS = 50;
const TOPIC_PATTERN = /^[a-z_]+$/;
const CACHE_HEADERS = { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" };

interface SearchRow {
  year: number;
  country: string;
  iso: string | null;
  topic: string;
  speeches: string;
  total_matches: number;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim();
  const topic = searchParams.get("topic") ?? "";
  const newestFirst = searchParams.get("sort") !== "oldest";

  if (query.length === 0 || query.length > MAX_QUERY_LENGTH) {
    return NextResponse.json({ error: `Query must be 1-${MAX_QUERY_LENGTH} characters.` }, { status: 400 });
  }
  if (topic !== "" && !TOPIC_PATTERN.test(topic)) {
    return NextResponse.json({ error: "Invalid topic." }, { status: 400 });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: "Search is not configured on this deployment." }, { status: 503 });
  }

  const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
  const { data, error } = await supabase.rpc("search_paragraphs", {
    query_text: query,
    topic_filter: topic === "" ? null : topic,
    newest_first: newestFirst,
    max_rows: MAX_RESULTS,
  });

  if (error) {
    console.error("search_paragraphs failed:", error.code, error.message);
    return NextResponse.json({ error: "Search failed. Please try again." }, { status: 502 });
  }

  const rows = (data ?? []) as SearchRow[];
  return NextResponse.json(
    {
      total: rows.length > 0 ? Number(rows[0].total_matches) : 0,
      results: rows.map((row) => ({
        year: row.year,
        country: row.country,
        iso: row.iso,
        topic: row.topic,
        text: row.speeches,
      })),
    },
    { headers: CACHE_HEADERS },
  );
}
