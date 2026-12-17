-- CertameCards — desativar baralho.
--
-- suspended_at = 0 é ativo; um timestamp em ms é desativado desde então. A
-- agenda dos cartões não muda: quem tira o baralho da revisão é o cliente.
-- Coluna nova em decks exige reemitir sync_push inteira.

alter table public.decks
  add column suspended_at bigint not null default 0 check (suspended_at >= 0);

create or replace function public.sync_push(
  p_decks jsonb default '[]'::jsonb,
  p_cards jsonb default '[]'::jsonb,
  p_logs  jsonb default '[]'::jsonb,
  p_settings jsonb default '[]'::jsonb
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid   := (select auth.uid());
  -- Relógio de cliente adiantado vence por no máximo 1 hora.
  v_max bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint + 3600000;
  v_s int := 0; v_d int := 0; v_c int := 0; v_l int := 0;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  with src as (
    select * from jsonb_populate_recordset(null::public.user_settings, p_settings)
  ), up as (
    insert into public.user_settings as t (
      user_id, daily_goal, reminder_enabled, reminder_minute, time_zone, updated_at)
    select v_uid, s.daily_goal, coalesce(s.reminder_enabled, false),
           coalesce(s.reminder_minute, 1200), coalesce(s.time_zone, 'America/Sao_Paulo'),
           least(s.updated_at, v_max)
    from src s
    limit 1
    on conflict (user_id) do update set
      daily_goal       = excluded.daily_goal,
      reminder_enabled = excluded.reminder_enabled,
      reminder_minute  = excluded.reminder_minute,
      time_zone        = excluded.time_zone,
      updated_at       = excluded.updated_at
    where excluded.updated_at > t.updated_at
    returning 1
  ) select count(*) into v_s from up;

  with src as (
    select * from jsonb_populate_recordset(null::public.decks, p_decks)
  ), up as (
    insert into public.decks as t (
      id, user_id, name, new_cards_per_day, young_limit, request_retention,
      fsrs_params, params_optimized_at, suspended_at, created_at, updated_at, deleted_at)
    select s.id, v_uid, s.name, s.new_cards_per_day, s.young_limit,
           coalesce(s.request_retention, 0.9),
           s.fsrs_params, s.params_optimized_at, coalesce(s.suspended_at, 0),
           s.created_at, least(s.updated_at, v_max), coalesce(s.deleted_at, 0)
    from src s
    on conflict (user_id, id) do update set
      name                = excluded.name,
      new_cards_per_day   = excluded.new_cards_per_day,
      young_limit         = excluded.young_limit,
      request_retention   = excluded.request_retention,
      fsrs_params         = excluded.fsrs_params,
      params_optimized_at = excluded.params_optimized_at,
      suspended_at        = excluded.suspended_at,
      updated_at          = excluded.updated_at,
      deleted_at          = excluded.deleted_at
    where excluded.updated_at > t.updated_at
    returning 1
  ) select count(*) into v_d from up;

  with src as (
    select * from jsonb_populate_recordset(null::public.cards, p_cards)
  ), up as (
    insert into public.cards as t (
      id, user_id, deck_id, front, back, notes, marks, tags,
      due, stability, difficulty, elapsed_days, scheduled_days, learning_steps,
      reps, lapses, state, last_review, created_at, updated_at, deleted_at)
    select s.id, v_uid, s.deck_id, s.front, s.back,
           coalesce(s.notes, ''), coalesce(s.marks, '{}'::jsonb), coalesce(s.tags, '{}'),
           s.due, s.stability, s.difficulty,
           coalesce(s.elapsed_days, 0), s.scheduled_days, coalesce(s.learning_steps, 0),
           s.reps, s.lapses, s.state, s.last_review,
           s.created_at, least(s.updated_at, v_max), coalesce(s.deleted_at, 0)
    from src s
    on conflict (user_id, id) do update set
      deck_id        = excluded.deck_id,
      front          = excluded.front,
      back           = excluded.back,
      notes          = excluded.notes,
      marks          = excluded.marks,
      tags           = excluded.tags,
      due            = excluded.due,
      stability      = excluded.stability,
      difficulty     = excluded.difficulty,
      elapsed_days   = excluded.elapsed_days,
      scheduled_days = excluded.scheduled_days,
      learning_steps = excluded.learning_steps,
      reps           = excluded.reps,
      lapses         = excluded.lapses,
      state          = excluded.state,
      last_review    = excluded.last_review,
      updated_at     = excluded.updated_at,
      deleted_at     = excluded.deleted_at
    where excluded.updated_at > t.updated_at
    returning 1
  ) select count(*) into v_c from up;

  with src as (
    select * from jsonb_populate_recordset(null::public.review_logs, p_logs)
  ), up as (
    insert into public.review_logs (
      id, user_id, card_id, deck_id, rating, reviewed_at,
      state_before, scheduled_days, duration_ms)
    select s.id, v_uid, s.card_id, s.deck_id, s.rating, s.reviewed_at,
           s.state_before, s.scheduled_days, s.duration_ms
    from src s
    on conflict (user_id, id) do nothing
    returning 1
  ) select count(*) into v_l from up;

  return jsonb_build_object('settings', v_s, 'decks', v_d, 'cards', v_c, 'logs', v_l);
end;
$$;

-- Postgres concede EXECUTE a PUBLIC por padrão; sem isto, anon chamaria a RPC.
revoke all on function public.sync_push(jsonb, jsonb, jsonb, jsonb) from public;
grant execute on function public.sync_push(jsonb, jsonb, jsonb, jsonb) to authenticated;
