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

-- Year-ordered indexes let a common word stop after the first matching rows
-- instead of reading and sorting every match.
create index if not exists paragraphs_year_idx on public.paragraphs (year, id);
create index if not exists paragraphs_country_year_idx on public.paragraphs (country, year, id);

drop function if exists public.search_paragraphs(text, text, boolean, integer);

-- The rows that match, or null when there are more than a few hundred.
-- Postgres does not know that a word is rare or misspelled when the public searches.
-- It would read the whole table year by year, looking for matches that do not exist. With the other ways of
-- reading switched off, this always asks the word index.
create or replace function public.rare_matches(query_text text)
returns bigint[]
language plpgsql
stable
set enable_seqscan = off
set enable_indexscan = off
as $$
declare
  most constant integer := 500;
  found_ids bigint[];
begin
  select array_agg(matches.id) into found_ids
  from (
    select p.id
    from public.paragraphs p
    where p.tsv @@ websearch_to_tsquery('english', query_text)
    limit most + 1
  ) matches;
  if cardinality(found_ids) > most then return null; end if;
  return coalesce(found_ids, '{}');
end;
$$;

create or replace function public.search_paragraphs(
  query_text text,
  topic_filter text default null,
  newest_first boolean default true,
  max_rows integer default 50,
  country_filter text default null,
  year_filter integer default null
)
returns table (
  year smallint,
  country text,
  iso text,
  topic text,
  speeches text
)
language plpgsql
stable
as $$
declare
  direction text := case when newest_first then 'desc' else 'asc' end;
  filters text := '';
  rare_ids bigint[];
begin
  if topic_filter is not null then filters := filters || ' and p.topic = $2'; end if;
  if country_filter is not null then filters := filters || ' and p.country = $3'; end if;
  if year_filter is not null then filters := filters || ' and p.year = $4'; end if;

  -- A country or a year already leaves few rows to read. A search that only leaves
  -- words out ('T') matches nearly everything, and the word index cannot help.
  if country_filter is null and year_filter is null
    and querytree(websearch_to_tsquery('english', query_text)) not in ('', 'T') then
    rare_ids := public.rare_matches(query_text);
    if rare_ids is not null then filters := filters || ' and p.id = any($6)'; end if;
  end if;

  -- Dynamic SQL so each search is planned for its own word and filters.
  -- Only fixed fragments are formatted in; all user input is bound with USING.
  return query execute format(
    'select p.year, p.country, p.iso, p.topic, p.speeches
     from public.paragraphs p
     where p.tsv @@ websearch_to_tsquery(''english'', $1)%s
     order by p.year %s, p.id %s
     limit $5',
    filters, direction, direction
  )
  using query_text, topic_filter, country_filter, year_filter::smallint, least(max_rows, 100), rare_ids;
end;
$$;

analyze public.paragraphs;

-- The first search for a common word reads much of the table from disk and can
-- exceed the default limit for anonymous API requests.
alter role anon set statement_timeout = '15s';

notify pgrst, 'reload config';
notify pgrst, 'reload schema';
