-- Mitbringliste: Liste einfrieren und "günstig" am MMM-Tag festschreiben (seit 01.12.2026).
-- Nach supabase.sql und supabase-rad.sql im SQL-Editor von Supabase ausführen (Projekt Petri_heil). Darf auch mehrmals laufen.
-- Es kommen nur NEUE Tabellen, Funktionen und eine Sperre dazu. An den vorhandenen Daten wird nichts geändert
-- und nichts gelöscht.
begin;

-- ===== Prüfsumme über alle vorhandenen Einträge =====
-- Ist sie am Ende anders, bricht der Block ab und alles wird rückgängig gemacht.
-- Währenddessen kann niemand etwas eintragen (dauert weniger als eine Sekunde).
set local lock_timeout = '5s';
lock table mb_gruppe, mb_person, mb_termin, mb_antwort, mb_abo, mb_gesendet, mb_strafe, mb_dreh, mb_bild in share row exclusive mode;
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
    (select string_agg(x::text, '|' order by x::text) from public.mb_bild x))), true);
end $$;

-- ===== Sicherungskopie =====
create schema if not exists mb_sicherung;
revoke all on schema mb_sicherung from public, anon, authenticated;
create table if not exists mb_sicherung.gruppe_2026_12_01 as select * from public.mb_gruppe;
create table if not exists mb_sicherung.person_2026_12_01 as select * from public.mb_person;
create table if not exists mb_sicherung.termin_2026_12_01 as select * from public.mb_termin;
create table if not exists mb_sicherung.antwort_2026_12_01 as select * from public.mb_antwort;
create table if not exists mb_sicherung.abo_2026_12_01 as select * from public.mb_abo;
create table if not exists mb_sicherung.strafe_2026_12_01 as select * from public.mb_strafe;
create table if not exists mb_sicherung.dreh_2026_12_01 as select * from public.mb_dreh;
create table if not exists mb_sicherung.bild_2026_12_01 as select * from public.mb_bild;
alter table mb_sicherung.gruppe_2026_12_01 enable row level security;
alter table mb_sicherung.person_2026_12_01 enable row level security;
alter table mb_sicherung.termin_2026_12_01 enable row level security;
alter table mb_sicherung.antwort_2026_12_01 enable row level security;
alter table mb_sicherung.abo_2026_12_01 enable row level security;
alter table mb_sicherung.strafe_2026_12_01 enable row level security;
alter table mb_sicherung.dreh_2026_12_01 enable row level security;
alter table mb_sicherung.bild_2026_12_01 enable row level security;

-- ===== Neue Tabellen =====
create table if not exists mb_frost (        -- eingefrorene Listen
  gruppe text not null references mb_gruppe(id) on delete cascade,
  schluessel date not null,
  sachen jsonb not null,                     -- Einkaufsliste in dem Moment, damit sich auch die Aufteilung nicht mehr ändert
  zeit timestamptz not null default now(),
  primary key (gruppe, schluessel)
);

create table if not exists mb_guenstig (     -- was an einem MMM als günstig galt
  gruppe text not null references mb_gruppe(id) on delete cascade,
  schluessel date not null,
  ids jsonb not null,                        -- IDs der günstigen Sachen, z. B. ["zwiebeln","gewuerze"]
  zeit timestamptz not null default now(),
  primary key (gruppe, schluessel)
);

alter table mb_frost enable row level security;
alter table mb_guenstig enable row level security;
revoke all on mb_frost, mb_guenstig from anon, authenticated;

-- ===== Sperre: eingefrorene Liste lässt keine Antworten mehr durch =====
create or replace function mb_frost_pruefen() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    -- Wird eine Person oder die ganze Liste entfernt, verschwinden die Antworten mit (dann ist die Tiefe größer als 1)
    if pg_trigger_depth() = 1
       and exists (select 1 from mb_frost where gruppe = old.gruppe and schluessel = old.schluessel) then
      raise exception 'eingefroren';
    end if;
    return old;
  end if;
  if exists (select 1 from mb_frost where gruppe = new.gruppe and schluessel = new.schluessel) then
    raise exception 'eingefroren';
  end if;
  return new;
end $$;
create or replace trigger mb_antwort_frost before insert or update or delete on mb_antwort
  for each row execute function mb_frost_pruefen();

-- ===== Funktionen =====
-- Eingefrorene Listen und festgeschriebene günstige Sachen. Schreibt beim ersten Aufruf ab dem MMM-Tag fest,
-- was dann als günstig markiert ist; danach ändert sich das für diesen MMM nicht mehr.
create or replace function mb_stand(p_gruppe text, p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform mb_rolle(p_gruppe, p_code);
  insert into mb_guenstig (gruppe, schluessel, ids)
  select p_gruppe, a.schluessel,
         coalesce((select jsonb_agg(s->>'id') from mb_gruppe g, jsonb_array_elements(g.sachen) s
                   where g.id = p_gruppe and s->>'guenstig' = 'true'), '[]'::jsonb)
  from (select distinct schluessel from mb_antwort where gruppe = p_gruppe and dabei) a
  left join mb_termin t on t.gruppe = p_gruppe and t.schluessel = a.schluessel
  where coalesce(t.datum, a.schluessel) <= (now() at time zone 'Europe/Berlin')::date
    and not coalesce(t.abgesagt, false)
  on conflict do nothing;
  return jsonb_build_object(
    'frost', coalesce((select jsonb_agg(jsonb_build_object('schluessel', f.schluessel, 'sachen', f.sachen) order by f.schluessel)
                       from mb_frost f where f.gruppe = p_gruppe and f.schluessel >= current_date - 120), '[]'::jsonb),
    'guenstig', coalesce((select jsonb_object_agg(x.schluessel, x.ids)
                          from mb_guenstig x where x.gruppe = p_gruppe), '{}'::jsonb)
  );
end $$;

-- Einfrieren und wieder freigeben: Moderatoren und Admin
create or replace function mb_frost_setzen(p_gruppe text, p_admin text, p_schluessel date, p_an boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if mb_rolle(p_gruppe, p_admin) = 'klasse' then
    perform pg_sleep(0.4);
    raise exception 'falscher_code';
  end if;
  if p_an then
    insert into mb_frost (gruppe, schluessel, sachen)
    select id, p_schluessel, sachen from mb_gruppe where id = p_gruppe
    on conflict do nothing;
  else
    delete from mb_frost where gruppe = p_gruppe and schluessel = p_schluessel;
  end if;
end $$;

-- Für den Versand der Erinnerungen: alle eingefrorenen Listen
create or replace function mb_versand_frost(p_geheim text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform mb_versand_pruefen(p_geheim);
  return coalesce((select jsonb_agg(jsonb_build_object('gruppe', f.gruppe, 'schluessel', f.schluessel, 'sachen', f.sachen))
                   from mb_frost f where f.schluessel >= current_date - 60), '[]'::jsonb);
end $$;

revoke execute on function mb_frost_pruefen() from public, anon, authenticated;
grant execute on function mb_stand(text, text) to anon, authenticated;
grant execute on function mb_frost_setzen(text, text, date, boolean) to anon, authenticated;
grant execute on function mb_versand_frost(text) to anon, authenticated;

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
    (select string_agg(x::text, '|' order by x::text) from public.mb_bild x))) then
    raise exception 'ABBRUCH: vorhandene Daten hätten sich geändert';
  end if;
end $$;

-- Schnittstelle neu einlesen, damit die neuen Funktionen sofort gehen
notify pgrst, 'reload schema';

commit;

-- Kontrolle: So viele Zeilen sind jetzt da, so viele liegen in der Sicherung, so viele davon sind verändert oder weg.
select 'Namen' as was, (select count(*) from mb_person) as jetzt, (select count(*) from mb_sicherung.person_2026_12_01) as gesichert,
  (select count(*) from (select * from mb_sicherung.person_2026_12_01 except select * from mb_person) x) as fehlt
union all select 'Antworten', (select count(*) from mb_antwort), (select count(*) from mb_sicherung.antwort_2026_12_01),
  (select count(*) from (select * from mb_sicherung.antwort_2026_12_01 except select * from mb_antwort) x)
union all select 'Termine', (select count(*) from mb_termin), (select count(*) from mb_sicherung.termin_2026_12_01),
  (select count(*) from (select * from mb_sicherung.termin_2026_12_01 except select * from mb_termin) x)
union all select 'Handys', (select count(*) from mb_abo), (select count(*) from mb_sicherung.abo_2026_12_01),
  (select count(*) from (select * from mb_sicherung.abo_2026_12_01 except select * from mb_abo) x)
union all select 'Strafen', (select count(*) from mb_strafe), (select count(*) from mb_sicherung.strafe_2026_12_01),
  (select count(*) from (select * from mb_sicherung.strafe_2026_12_01 except select * from mb_strafe) x)
union all select 'Profilbilder', (select count(*) from mb_bild), (select count(*) from mb_sicherung.bild_2026_12_01),
  (select count(*) from (select * from mb_sicherung.bild_2026_12_01 except select * from mb_bild) x);
