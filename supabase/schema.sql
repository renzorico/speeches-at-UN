-- Speech search backend. Run once in the Supabase SQL editor (idempotent).
-- Then load the data with scripts/load_supabase.py.

create table if not exists public.paragraphs (
  id bigint generated always as identity primary key,
  year smallint not null,
  iso text,
  country text not null,
  topic text not null,
  speeches text not null,
  tsv tsvector generated always as (to_tsvector('english', speeches)) stored
);

create index if not exists paragraphs_tsv_idx on public.paragraphs using gin (tsv);
create index if not exists paragraphs_topic_year_idx on public.paragraphs (topic, year desc);

-- The corpus is public UN data: anyone may read, nobody may write via the API.
alter table public.paragraphs enable row level security;

drop policy if exists "Public read" on public.paragraphs;
create policy "Public read" on public.paragraphs
  for select to anon, authenticated
  using (true);

create or replace function public.search_paragraphs(
  query_text text,
  topic_filter text default null,
  newest_first boolean default true,
  max_rows integer default 50
)
returns table (
  year smallint,
  country text,
  iso text,
  topic text,
  speeches text,
  total_matches bigint
)
language sql
stable
as $$
  with matches as (
    select p.id, p.year, p.country, p.iso, p.topic, p.speeches
    from public.paragraphs p
    where p.tsv @@ websearch_to_tsquery('english', query_text)
      and (topic_filter is null or p.topic = topic_filter)
  )
  select m.year, m.country, m.iso, m.topic, m.speeches, count(*) over () as total_matches
  from matches m
  order by
    case when newest_first then m.year end desc,
    case when not newest_first then m.year end asc,
    m.id
  limit least(max_rows, 100);
$$;

notify pgrst, 'reload schema';
