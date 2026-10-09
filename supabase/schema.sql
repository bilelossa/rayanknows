-- Rayan Knows schema. Paste in Supabase → SQL Editor → Run.
-- Everything is accessed server-side with the secret key; RLS stays on with no policies,
-- so nothing is readable with the public key.

create table if not exists public.chats (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  owner_session text not null,
  email text,
  kind text not null,
  lang text not null,
  uploader_alias text,
  user_note text,
  participants jsonb not null,
  stats jsonb not null,
  preview text,
  report text,
  -- none | writing | done | error
  report_status text not null default 'none',
  paid boolean not null default false,
  stripe_session_id text,
  notes jsonb,
  suggestions jsonb,
  usage jsonb not null default '[]'::jsonb,
  -- random key in the emailed link: opening it on another device restores the session
  access_key text not null default replace(gen_random_uuid()::text, '-', ''),
  -- public read-only link for "Partager le rapport"
  share_id text not null default substr(replace(gen_random_uuid()::text, '-', ''), 1, 14),
  email_sent_at timestamptz
);

create index if not exists chats_owner_session_idx on public.chats (owner_session, created_at desc);
create unique index if not exists chats_share_id_idx on public.chats (share_id);

create table if not exists public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats (id) on delete cascade,
  created_at timestamptz not null default now(),
  request text not null,
  report text,
  -- awaiting_payment | writing | done | error
  status text not null default 'awaiting_payment',
  stripe_session_id text
);

create index if not exists follow_ups_chat_idx on public.follow_ups (chat_id, created_at);

alter table public.chats enable row level security;
alter table public.follow_ups enable row level security;

-- Parsed conversations (can be several MB) live in private storage, not in the table
insert into storage.buckets (id, name, public)
values ('chats', 'chats', false)
on conflict (id) do nothing;
-- Only the server (secret key = service_role) may read/write; the public key gets nothing
grant select, insert, update, delete on public.chats, public.follow_ups to service_role;
revoke all on public.chats, public.follow_ups from anon, authenticated;
-- Anti-abuse: hashed IP of each upload (the raw IP is never stored)
alter table public.chats add column if not exists ip_hash text;
create index if not exists chats_ip_hash_idx on public.chats (ip_hash, created_at desc);

-- Customer reviews: written after a report, shown on the home page once approved in /admin
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid unique references public.chats (id) on delete set null,
  created_at timestamptz not null default now(),
  rating int not null check (rating between 1 and 5),
  text text not null,
  name text not null,
  kind text,
  lang text,
  country text,
  consent boolean not null default false,
  approved boolean not null default false
);
alter table public.reviews enable row level security;
grant select, insert, update, delete on public.reviews to service_role;
revoke all on public.reviews from anon, authenticated;
-- Review request email, sent once ~24 h after the report email
alter table public.chats add column if not exists review_requested_at timestamptz;

-- Follow-up email when someone saw the free preview but didn't buy (sent once)
alter table public.chats add column if not exists nudge_sent_at timestamptz;
-- People who unsubscribed from non-essential emails (nudges, announcements, review requests)
create table if not exists public.email_optouts (
  email text primary key,
  created_at timestamptz not null default now()
);
alter table public.email_optouts enable row level security;
grant select, insert, update, delete on public.email_optouts to service_role;
revoke all on public.email_optouts from anon, authenticated;
-- Everyone before this point already got today's announcement: no nudge for them
update public.chats set nudge_sent_at = now() where nudge_sent_at is null;

-- Visitor country (Vercel geolocation) at upload: conversion and revenue per country in /admin
alter table public.chats add column if not exists country text;

-- How each purchase was really paid: {method: card | promo | test | none, amount, currency, code, discount, sessionId, at}
-- "card" is the only real sale (a live Stripe payment); promo = 100 % code, test = Stripe test mode, none = unlocked without Stripe
alter table public.chats add column if not exists payment jsonb;
alter table public.follow_ups add column if not exists payment jsonb;

-- Creator program: applications from /creators, sorted by the founder in /admin/creators
create table if not exists public.creator_applications (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  first_name text not null,
  email text not null unique,
  country text,
  -- Visitor country (Vercel geolocation), to spot answers that don't match
  ip_country text,
  languages text[] not null default '{}',
  tiktok text,
  instagram text,
  video_url text,
  -- "new" (fresh account) | "lt1k" | "1k-10k" | "10k-50k" | "50k+"
  followers text,
  pitch text not null,
  -- Page language (en, fr, es): replies are written in it
  lang text not null default 'en',
  -- new | shortlist | trial | team | rejected
  status text not null default 'new',
  score int check (score between 1 and 10),
  notes text,
  ip_hash text
);
create index if not exists creator_applications_created_idx on public.creator_applications (created_at desc);
create index if not exists creator_applications_ip_idx on public.creator_applications (ip_hash, created_at desc);
alter table public.creator_applications enable row level security;
grant select, insert, update, delete on public.creator_applications to service_role;
revoke all on public.creator_applications from anon, authenticated;

-- "Ton portrait": one report about the uploader, written from 2 to 5 of their conversations.
-- Each conversation is stored in the chats bucket as portraits/<id>/<n>.json (or reused from a bought report).
create table if not exists public.portraits (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  owner_session text not null,
  email text,
  lang text not null,
  user_note text,
  -- [{n, relation, label, source, me, participants, stats, fromChatId?}]
  chats jsonb not null,
  -- the uploader's name, the same in every conversation
  me_name text not null,
  preview text,
  report text,
  -- none | writing | done | error
  report_status text not null default 'none',
  paid boolean not null default false,
  payment jsonb,
  stripe_session_id text,
  -- reading notes per conversation, reused if the report is rewritten
  notes jsonb,
  usage jsonb not null default '[]'::jsonb,
  access_key text not null default replace(gen_random_uuid()::text, '-', ''),
  email_sent_at timestamptz,
  ip_hash text,
  country text
);
create index if not exists portraits_owner on public.portraits (owner_session);
alter table public.portraits enable row level security;
grant select, insert, update, delete on public.portraits to service_role;
revoke all on public.portraits from anon, authenticated;

-- Creator applications: WhatsApp number (international format), to reach applicants directly
alter table public.creator_applications add column if not exists whatsapp text;

-- What went wrong for visitors, as they saw it (file unreadable, upload failed, payment unavailable, JS crash…).
-- Never any chat content: a code, a short technical message, the page and the device. Daily digest by email.
create table if not exists public.client_issues (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  area text not null,          -- where: start.file, start.upload, start.preview, chat.checkout, js…
  code text not null,          -- stable error key: notWhatsApp, tooBig, http_500, TypeError…
  message text,                -- short technical detail (never chat content)
  path text,
  lang text,
  country text,
  device text,                 -- instagram-ios, facebook-android, safari-ios, chrome-android, desktop…
  user_agent text,
  session text,                -- the visitor's session id, to count people rather than events
  chat_id uuid,
  extra jsonb
);
create index if not exists client_issues_created_at on public.client_issues (created_at desc);
alter table public.client_issues enable row level security;
grant select, insert, update, delete on public.client_issues to service_role;
revoke all on public.client_issues from anon, authenticated;

-- Report A/B test (lib/ab.ts): the arm a chat was sent with ("low.shown", "high.hidden"…), kept for good
alter table public.chats add column if not exists ab text;

-- Where the visitor came from (utm of their last ad / story / email click, lib/source.ts): per-campaign results in the recap
alter table public.chats add column if not exists source jsonb;
alter table public.portraits add column if not exists source jsonb;
-- Le Joker: Rayan says how a message will be read and what to answer, for people who bought a report.
-- Jokers are credits: +1 per report bought, +10 per pack, -1 per use. One row per movement; `ref` makes each one happen once.
create table if not exists public.joker_credits (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text,
  session text,
  delta int not null,
  reason text not null,
  ref text unique,
  payment jsonb
);
create index if not exists joker_credits_email on public.joker_credits (email);
create index if not exists joker_credits_session on public.joker_credits (session);
alter table public.joker_credits enable row level security;
grant select, insert, update, delete on public.joker_credits to service_role;
revoke all on public.joker_credits from anon, authenticated;

-- Each Joker used: what was pasted and what Rayan answered (shown again under the report)
create table if not exists public.jokers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  chat_id uuid references public.chats (id) on delete cascade,
  session text,
  email text,
  mode text not null,
  input jsonb not null,
  answer jsonb,
  usage jsonb
);
create index if not exists jokers_chat on public.jokers (chat_id, created_at desc);
alter table public.jokers enable row level security;
grant select, insert, update, delete on public.jokers to service_role;
revoke all on public.jokers from anon, authenticated;

-- "Your Joker is waiting" email, a few hours after a report whose Joker wasn't used (sent once)
alter table public.chats add column if not exists joker_nudge_sent_at timestamptz;
