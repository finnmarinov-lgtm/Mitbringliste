-- Mitbringliste: Zusatz-Sachen (z. B. Besteck), die man zusätzlich zu seinem Posten mitbringt (seit 02.12.2026).
-- Nach supabase.sql, supabase-rad.sql und supabase-frost.sql im SQL-Editor von Supabase ausführen
-- (Projekt Petri_heil). Darf auch mehrmals laufen.
-- Es kommen nur eine NEUE Tabelle und neue Funktionen dazu. An den vorhandenen Daten wird nichts geändert
-- und nichts gelöscht.
begin;

-- ===== Prüfsumme über alle vorhandenen Einträge =====
-- Ist sie am Ende anders, bricht der Block ab und alles wird rückgängig gemacht.
-- Währenddessen kann niemand etwas eintragen (dauert weniger als eine Sekunde).
set local lock_timeout = '5s';
lock table mb_gruppe, mb_person, mb_termin, mb_antwort, mb_abo, mb_gesendet, mb_strafe, mb_dreh, mb_bild, mb_frost, mb_guenstig
  in share row exclusive mode;
do $$ begin
  perform set_config('mb.vorher', md5(concat_ws('#',
    (select string_agg(x::text, '|' order by x::text) from public.mb_gruppe x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_person x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_termin x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_antwort x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_abo x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_gesendet x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_strafe x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_dreh x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_bild x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_frost x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_guenstig x))), true);
end $$;

-- ===== Neue Tabelle =====
create table if not exists mb_zusatz (       -- wer welche Zusatz-Sache mitbringt
  gruppe text not null,
  schluessel date not null,                  -- welcher MMM
  sache text not null check (length(sache) between 1 and 80), -- ID der Sache aus der Einkaufsliste
  person uuid not null,
  seit timestamptz not null default clock_timestamp(),
  primary key (gruppe, schluessel, sache),   -- jede Zusatz-Sache bringt genau eine Person mit
  foreign key (gruppe, person) references mb_person(gruppe, id) on delete cascade
);
alter table mb_zusatz enable row level security;
revoke all on mb_zusatz from anon, authenticated;

-- Eingefrorene Liste: auch Zusatz-Sachen lassen sich dann nicht mehr ändern (gleiche Sperre wie bei den Antworten)
create or replace trigger mb_zusatz_frost before insert or update or delete on mb_zusatz
  for each row execute function mb_frost_pruefen();

-- ===== Funktionen =====
create or replace function mb_zusatz(p_gruppe text, p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform mb_rolle(p_gruppe, p_code);
  return coalesce((select jsonb_agg(jsonb_build_object('schluessel', z.schluessel, 'sache', z.sache, 'person', z.person) order by z.seit)
                   from mb_zusatz z where z.gruppe = p_gruppe and z.schluessel >= current_date - 120), '[]'::jsonb);
end $$;

-- Zusatz-Sache nehmen (p_an true) oder wieder abgeben (p_an false)
create or replace function mb_zusatz_setzen(p_gruppe text, p_code text, p_schluessel date, p_person uuid, p_sache text, p_an boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_wer uuid;
begin
  perform mb_rolle(p_gruppe, p_code);
  if not exists (select 1 from mb_person where gruppe = p_gruppe and id = p_person) then raise exception 'keine_person'; end if;
  if exists (select 1 from mb_frost where gruppe = p_gruppe and schluessel = p_schluessel) then raise exception 'eingefroren'; end if;
  if not p_an then
    delete from mb_zusatz where gruppe = p_gruppe and schluessel = p_schluessel and sache = p_sache and person = p_person;
    return;
  end if;
  -- nur Sachen, die in der Einkaufsliste als "zusätzlich" markiert sind
  if not exists (select 1 from mb_gruppe g, jsonb_array_elements(g.sachen) s
                 where g.id = p_gruppe and s->>'id' = p_sache and s->>'zusatz' = 'true') then
    raise exception 'ungueltig';
  end if;
  select person into v_wer from mb_zusatz where gruppe = p_gruppe and schluessel = p_schluessel and sache = p_sache;
  if v_wer = p_person then return; end if;
  if v_wer is not null then raise exception 'schon_vergeben'; end if;
  insert into mb_zusatz (gruppe, schluessel, sache, person) values (p_gruppe, p_schluessel, p_sache, p_person);
exception when unique_violation then
  raise exception 'schon_vergeben';
end $$;

-- Für den Versand der Erinnerungen
create or replace function mb_versand_zusatz(p_geheim text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform mb_versand_pruefen(p_geheim);
  return coalesce((select jsonb_agg(jsonb_build_object('gruppe', z.gruppe, 'schluessel', z.schluessel, 'sache', z.sache, 'person', z.person))
                   from mb_zusatz z where z.schluessel >= current_date - 60), '[]'::jsonb);
end $$;

grant execute on function mb_zusatz(text, text) to anon, authenticated;
grant execute on function mb_zusatz_setzen(text, text, date, uuid, text, boolean) to anon, authenticated;
grant execute on function mb_versand_zusatz(text) to anon, authenticated;

-- ===== Nichts verändert? Sonst abbrechen und alles rückgängig machen =====
do $$ begin
  if current_setting('mb.vorher') is distinct from md5(concat_ws('#',
    (select string_agg(x::text, '|' order by x::text) from public.mb_gruppe x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_person x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_termin x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_antwort x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_abo x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_gesendet x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_strafe x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_dreh x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_bild x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_frost x),
    (select string_agg(x::text, '|' order by x::text) from public.mb_guenstig x))) then
    raise exception 'ABBRUCH: vorhandene Daten hätten sich geändert';
  end if;
end $$;

-- Schnittstelle neu einlesen, damit die neuen Funktionen sofort gehen
notify pgrst, 'reload schema';

commit;

-- Kontrolle
select 'Namen' as was, (select count(*) from mb_person) as anzahl
union all select 'Antworten', (select count(*) from mb_antwort)
union all select 'Handys', (select count(*) from mb_abo)
union all select 'Zusatz-Sachen vergeben', (select count(*) from mb_zusatz);
