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
python scripts/build_model_data.py                      # what the topic model sees (about 5 minutes; needs sentence-transformers and umap-learn)
python scripts/build_world_data.py <ne_countries.geojson>  # country shapes, from Natural Earth
```

## Set up search (Supabase)

1. Create a Supabase project.
2. Paste `../supabase/schema.sql` into the SQL editor and run it (idempotent; table is read-only for the public API via RLS).
3. Load the data (truncates and reloads `public.paragraphs`):
   ```bash
   pip install "psycopg[binary]" pandas pyarrow
   export SUPABASE_DB_URL='<session pooler connection string>'
   python scripts/load_supabase.py
   ```
   Use the *session pooler* string from the Supabase Connect dialog; the direct one needs IPv6.
4. Copy `.env.example` to `.env.local` and fill in `SUPABASE_URL` and `SUPABASE_ANON_KEY`.

## Deploy on Vercel

1. Import the GitHub repo in Vercel.
2. Set **Root Directory** to `web`. Framework preset: Next.js (auto-detected).
3. Add `SUPABASE_URL` and `SUPABASE_ANON_KEY` as environment variables (not `NEXT_PUBLIC_`).
4. Deploy.

Supabase pauses a free project after about a week without activity. `vercel.json` calls `/api/keep-awake` once a day,
which reads one row to prevent that.

## Design

- White, heavy type (Schibsted Grotesk), and one colour per topic. The topic in view colours the page.
- Every page except the home page and Search fits one laptop screen: choose on the left, look in the middle, read on the
  right (`Workspace` in `components/ui.tsx`).
- `components/Globe.tsx` draws the turning globe on canvas, and `components/Ribbons.tsx` the ranked ribbons of Trends.
- Similarity spreads the UMAP positions out and moves the circles apart (`lib/spread.ts`), so the picture shows who is near
  whom, not exact distances. The three closest countries come from the real positions.
- Topic names and colours are in `lib/palette.ts`. A page takes a colour with `topicVars(topic)`.
- The home page is in `components/home/`: the race, then what the model sees. Its data comes from
  `scripts/build_model_data.py`, which runs the same model as `project/classify_topics.py`.

## Differences from the Streamlit app

- Word clouds use precomputed counts (top 100 terms per country-year), so "All years"/"All countries" views are
  approximations built from those lists.
- Search uses Postgres full-text search: words match inflections (`war` finds `wars`), quotes match phrases.
- Search can be narrowed by country, year and topic, and returns the first 10, 20 or 50 results. It does not count
  every match, because that made common words take more than 8 seconds.
- Charts are hand-made SVG and canvas instead of Plotly, so there is no zoom or pan.
- The home map is drawn from above the North Pole. The other maps are globes. All join on ISO-3 codes instead of country names.
