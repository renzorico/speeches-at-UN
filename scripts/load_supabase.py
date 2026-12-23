"""Load the speeches paragraphs into Supabase Postgres for the search page.

Prerequisites:
  1. Run supabase/schema.sql in the Supabase SQL editor.
  2. export SUPABASE_DB_URL='postgresql://postgres:<password>@db.<ref>.supabase.co:5432/postgres'
     (Supabase dashboard -> Project Settings -> Database -> Connection string; keep it out of git)
  3. pip install "psycopg[binary]" pandas pyarrow

Run from the repo root:
    python scripts/load_supabase.py

The table is truncated and reloaded in a single transaction, so re-running is safe.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

import pandas as pd
import psycopg

REPO_ROOT = Path(__file__).resolve().parent.parent
PARQUET_PATH = REPO_ROOT / "streamlit" / "speeches_slim.parquet"
COLUMNS = ["year", "iso", "country", "topic", "speeches"]


def main() -> None:
    database_url = os.environ.get("SUPABASE_DB_URL")
    if not database_url:
        sys.exit("SUPABASE_DB_URL is not set. See the docstring at the top of this file.")

    frame = pd.read_parquet(PARQUET_PATH)[COLUMNS].dropna(subset=["country", "topic", "speeches"])
    for column in ("iso", "country", "topic"):
        frame[column] = frame[column].astype(str)

    with psycopg.connect(database_url) as connection:
        with connection.cursor() as cursor:
            cursor.execute("truncate table public.paragraphs restart identity")
            with cursor.copy(f"copy public.paragraphs ({', '.join(COLUMNS)}) from stdin") as copy:
                for row in frame.itertuples(index=False):
                    copy.write_row((int(row.year), row.iso, row.country, row.topic, row.speeches))
            cursor.execute("analyze public.paragraphs")
            cursor.execute("select count(*) from public.paragraphs")
            loaded = cursor.fetchone()[0]
    print(f"Loaded {loaded:,} paragraphs.")


if __name__ == "__main__":
    main()
