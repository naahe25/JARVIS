-- ═══════════════════════════════════════════════════════════════════════════
-- J.A.R.V.I.S. — Supabase / PostgreSQL schema
-- Every persistent structured record. No row is ever overwritten (append-only
-- history; status transitions add columns/rows, never destroy). Realtime is
-- enabled on the operational tables so the 3D dashboard updates instantly.
--   psql "$SUPABASE_DB_URL" -f supabase/schema.sql
--   (or paste into the Supabase SQL editor)
-- ═══════════════════════════════════════════════════════════════════════════

create extension if not exists "uuid-ossp";

-- ── markets & price data ───────────────────────────────────────────────────
create table if not exists markets (
  id          uuid primary key default uuid_generate_v4(),
  symbol      text not null unique,
  kind        text,                       -- forex | crypto | index | metal
  created_at  timestamptz default now()
);

create table if not exists price_data (
  id          bigserial primary key,
  symbol      text not null,
  timeframe   text not null,              -- MN W D H4 H1 M15 M5
  ts          timestamptz not null,
  open        double precision,
  high        double precision,
  low         double precision,
  close       double precision,
  volume      double precision,
  created_at  timestamptz default now()
);
create index if not exists idx_price_symbol_tf on price_data(symbol, timeframe, ts desc);

-- ── strategies (versioned) ─────────────────────────────────────────────────
create table if not exists strategies (
  id          uuid primary key default uuid_generate_v4(),
  name        text not null,
  version     int not null default 1,
  symbol      text,
  definition  jsonb not null,             -- entry/exit/filters/risk
  created_at  timestamptz default now()
);

create table if not exists backtest_results (
  id            uuid primary key default uuid_generate_v4(),
  strategy_id   uuid references strategies(id),
  trades        int,
  win_rate      double precision,
  profit_factor double precision,
  max_drawdown  double precision,
  avg_rr        double precision,
  sharpe        double precision,
  regime_ok     boolean,
  passed        boolean,                  -- >= 80% gate
  detail        jsonb,
  created_at    timestamptz default now()
);

create table if not exists validation_results (
  id            uuid primary key default uuid_generate_v4(),
  strategy_id   uuid references strategies(id),
  holdout_win   double precision,
  overfit       boolean,
  lookahead     boolean,
  monte_carlo   jsonb,
  verdict       boolean,                  -- positive required to proceed
  created_at    timestamptz default now()
);

create table if not exists pinescripts (
  id            uuid primary key default uuid_generate_v4(),
  strategy_id   uuid references strategies(id),
  code          text not null,
  applied       boolean default false,
  created_at    timestamptz default now()
);

-- ── trade signals (LIVE SIGNAL source of truth) ────────────────────────────
-- status flows ACTIVE → TP HIT | SL HIT.  Append-only: closing writes closed_at
-- + outcome, never deletes.
create table if not exists trade_signals (
  id            uuid primary key default uuid_generate_v4(),
  signal_code   text,                     -- SIG-xxxxx
  symbol        text not null,
  direction     text not null check (direction in ('BUY','SELL')),
  entry         double precision not null,
  tp            double precision not null,
  tp_pct        double precision,
  sl            double precision not null,
  sl_pct        double precision,
  rr            double precision,
  position_size double precision,
  accuracy      double precision,
  confidence    int,
  timeframe     text,
  est_duration  text,
  status        text not null default 'ACTIVE' check (status in ('ACTIVE','TP HIT','SL HIT')),
  pnl_pct       double precision default 0,
  created_at    timestamptz default now(),
  closed_at     timestamptz
);
create index if not exists idx_signals_status on trade_signals(status, created_at desc);

-- ── news, logs, summaries ──────────────────────────────────────────────────
create table if not exists news_events (
  id          uuid primary key default uuid_generate_v4(),
  ts          timestamptz not null,
  currency    text,
  impact      text,                       -- high | medium | low
  title       text,
  actual      text,
  forecast    text,
  previous    text,
  created_at  timestamptz default now()
);

create table if not exists agent_logs (
  id          bigserial primary key,
  profile     text not null,              -- JARVIS-*
  level       text default 'info',
  message     text,
  data        jsonb,
  created_at  timestamptz default now()
);

create table if not exists performance_summaries (
  id            uuid primary key default uuid_generate_v4(),
  period_start  date,
  period_end    date,
  total_signals int,
  win_rate      double precision,
  avg_rr        double precision,
  profit_factor double precision,
  sharpe        double precision,
  max_drawdown  double precision,
  total_return  double precision,
  created_at    timestamptz default now()
);

create table if not exists pc_task_history (
  id          bigserial primary key,
  task        text,
  result      jsonb,
  created_at  timestamptz default now()
);

create table if not exists obsidian_sync (
  id          bigserial primary key,
  vault_path  text,
  action      text,
  created_at  timestamptz default now()
);

-- ── biological brain persistence ───────────────────────────────────────────
create table if not exists brain_checkpoints (
  id            bigserial primary key,
  step          bigint not null,
  phase         text,
  path          text,                     -- HDD .npz location
  neurons       bigint,
  synapses      bigint,
  created_at    timestamptz default now()
);

create table if not exists neuromodulator_history (
  id            bigserial primary key,
  step          bigint not null,
  dopamine      double precision,
  acetylcholine double precision,
  norepinephrine double precision,
  serotonin     double precision,
  created_at    timestamptz default now()
);

create table if not exists rstdp_updates (
  id          bigserial primary key,
  step        bigint,
  pathway     text,
  reward      double precision,
  mean_dw     double precision,
  created_at  timestamptz default now()
);

create table if not exists phase_transitions (
  id          bigserial primary key,
  step        bigint,
  from_phase  text,
  to_phase    text,
  created_at  timestamptz default now()
);

-- ── Genetic Learning Engine (Layer 1b) ─────────────────────────────────────
-- Append-only evolutionary history. Each row = one chromosome as it was scored in
-- a given generation (Fitness = win_rate * profit_factor - max_drawdown). Elites
-- (top 5%) are flagged; the BRAIN screen plots best/mean fitness per generation.
create table if not exists chromosomes (
  id            uuid primary key default uuid_generate_v4(),
  generation    int not null,
  rank          int,                        -- 0 = fittest in its generation
  is_elite      boolean default false,      -- within top ELITE_FRACTION (5%)
  fitness       double precision not null,
  win_rate      double precision,
  profit_factor double precision,
  max_drawdown  double precision,
  trades        int,
  genome        jsonb not null,             -- {gene: value} per GENOME_SPEC
  created_at    timestamptz default now()
);
create index if not exists idx_chromosomes_gen on chromosomes(generation desc, fitness desc);

-- Per-generation rollup for fast BRAIN generation charts (one row / generation).
create table if not exists gle_generations (
  id            uuid primary key default uuid_generate_v4(),
  generation    int not null unique,
  best_fitness  double precision,
  mean_fitness  double precision,
  worst_fitness double precision,
  diversity     double precision,
  mutation_pm   double precision,
  population    int,
  best_genome   jsonb,
  created_at    timestamptz default now()
);
create index if not exists idx_gle_gen on gle_generations(generation desc);

-- ── realtime for the dashboard ─────────────────────────────────────────────
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table trade_signals;
    alter publication supabase_realtime add table agent_logs;
    alter publication supabase_realtime add table neuromodulator_history;
    alter publication supabase_realtime add table news_events;
    alter publication supabase_realtime add table gle_generations;
  end if;
exception when others then null;
end $$;
