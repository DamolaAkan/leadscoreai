-- Human QA survey responses (public page at /qa-survey).
-- Applied to the live database 2026-12-17 on his explicit OK ("yes go live").
-- Additive only: one new table. No existing table is changed.
-- RLS on with no policies: service role only, like the rest of the app.

create table public.qa_survey_responses (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),

  -- Option ids from src/lib/qa-survey.ts
  products text not null,
  shipping text not null,
  tester text not null,
  hardest text[] not null,
  wants text[] not null,
  matters text not null,
  pricing text not null,
  price_that_fits text,

  wants_check boolean not null,
  name text,
  email text,
  product_link text,
  anything_else text,

  source_url text,
  referrer text
);

create index qa_survey_responses_created_idx on public.qa_survey_responses (created_at desc);

alter table public.qa_survey_responses enable row level security;
