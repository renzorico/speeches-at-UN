import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { DEFAULT_LIMIT, LIMITS } from "@/lib/search";

const MAX_QUERY_LENGTH = 200;
const TOPIC_PATTERN = /^[a-z_]+$/;
const MAX_COUNTRY_LENGTH = 100;
const YEAR_PATTERN = /^\d{4}$/;
const CACHE_HEADERS = { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" };

interface SearchRow {
  year: number;
  country: string;
  iso: string | null;
  topic: string;
  speeches: string;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim();
  const topic = searchParams.get("topic") ?? "";
  const newestFirst = searchParams.get("sort") !== "oldest";
  const country = searchParams.get("country") ?? "";
  const year = searchParams.get("year") ?? "";
  const limitText = searchParams.get("limit") ?? String(DEFAULT_LIMIT);
  const limit = LIMITS.find((option) => String(option) === limitText);

  if (query.length === 0 || query.length > MAX_QUERY_LENGTH) {
    return NextResponse.json({ error: `Query must be 1-${MAX_QUERY_LENGTH} characters.` }, { status: 400 });
  }
  if (topic !== "" && !TOPIC_PATTERN.test(topic)) {
    return NextResponse.json({ error: "Invalid topic." }, { status: 400 });
  }

  if (country.length > MAX_COUNTRY_LENGTH) {
    return NextResponse.json({ error: "Invalid country." }, { status: 400 });
  }
  if (year !== "" && !YEAR_PATTERN.test(year)) {
    return NextResponse.json({ error: "Invalid year." }, { status: 400 });
  }

  if (limit === undefined) {
    return NextResponse.json({ error: `Limit must be one of ${LIMITS.join(", ")}.` }, { status: 400 });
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
    max_rows: limit,
    ...(country !== "" && { country_filter: country }),
    ...(year !== "" && { year_filter: Number(year) }),
  });

  if (error) {
    console.error("search_paragraphs failed:", error.code, error.message);
    return NextResponse.json({ error: "Search failed. Please try again." }, { status: 502 });
  }

  const rows = (data ?? []) as SearchRow[];
  return NextResponse.json(
    {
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
