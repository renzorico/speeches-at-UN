import { createClient } from "@supabase/supabase-js";
import { connection, NextResponse } from "next/server";

/**
 * Supabase pauses a free project after about a week without activity, and search stops working.
 * Vercel calls this once a day (see vercel.json) to read one row.
 * It is public and gives nothing away: search already reads the same table.
 */
export async function GET() {
  await connection();

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return NextResponse.json({ awake: false }, { status: 503 });

  const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
  const { data, error } = await supabase.from("paragraphs").select("id").limit(1);
  if (error || data.length === 0) {
    console.error("keep-awake failed:", error?.code, error?.message ?? "no rows");
    return NextResponse.json({ awake: false }, { status: 502 });
  }
  return NextResponse.json({ awake: true }, { headers: { "Cache-Control": "no-store" } });
}
