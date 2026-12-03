# UN Speeches — web app

Next.js frontend for the UN General Debate speeches project. Replaces the Streamlit app in `../streamlit/`.

All charts read static JSON from `public/data/` (generated, committed). Only speech search needs a backend
(Supabase Postgres full-text search, queried through `app/api/search/route.ts`).

## Run locally

```bash
cd web
npm install
npm run dev
```

Search shows "not configured" until the env vars below are set. Every other page works without them.

## Regenerate the static data

Needed only when the source data in `../streamlit/` changes. Run from the repo root inside a virtualenv:

```bash
pip install pandas pyarrow nltk pycountry
python scripts/export_web_data.py
```

## Set up search (Supabase)

1. Create a Supabase project.
2. Paste `../supabase/schema.sql` into the SQL editor and run it (idempotent; table is read-only for the public API via RLS).
3. Load the data (truncates and reloads `public.paragraphs`):
   ```bash
   pip install "psycopg[binary]" pandas pyarrow
   export SUPABASE_DB_URL='postgresql://postgres:<password>@db.<ref>.supabase.co:5432/postgres'
   python scripts/load_supabase.py
   ```
4. Copy `.env.example` to `.env.local` and fill in `SUPABASE_URL` and `SUPABASE_ANON_KEY`.

## Deploy on Vercel

1. Import the GitHub repo in Vercel.
2. Set **Root Directory** to `web`. Framework preset: Next.js (auto-detected).
3. Add `SUPABASE_URL` and `SUPABASE_ANON_KEY` as environment variables (not `NEXT_PUBLIC_`).
4. Deploy.

## Differences from the Streamlit app

- Word clouds use precomputed counts (top 100 terms per country-year), so "All years"/"All countries" views are
  approximations built from those lists.
- Search uses Postgres full-text search: words match inflections (`war` finds `wars`), quotes match phrases.
- The choropleth maps join on ISO-3 codes instead of country names.
