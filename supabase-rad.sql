-- Mitbringliste: Bestrafungsrad und Profilbilder (seit 30.11.2026).
-- Nach supabase.sql im SQL-Editor von Supabase ausführen (Projekt Petri_heil). Darf auch mehrmals laufen.
-- Es kommen nur NEUE Tabellen und Funktionen dazu. An den vorhandenen Tabellen (Namen, Termine, Antworten,
-- angemeldete Handys) wird nichts geändert und nichts gelöscht.
begin;

-- ===== Sicherungskopie der vorhandenen Daten =====
-- Liegt in einem eigenen Schema, das von außen nicht erreichbar ist. Entsteht beim ersten Ausführen
-- und wird danach nicht mehr überschrieben.
create schema if not exists mb_sicherung;
revoke all on schema mb_sicherung from public, anon, authenticated;
create table if not exists mb_sicherung.gruppe_2026_11_30 as select * from public.mb_gruppe;
create table if not exists mb_sicherung.person_2026_11_30 as select * from public.mb_person;
create table if not exists mb_sicherung.termin_2026_11_30 as select * from public.mb_termin;
create table if not exists mb_sicherung.antwort_2026_11_30 as select * from public.mb_antwort;
create table if not exists mb_sicherung.abo_2026_11_30 as select * from public.mb_abo;
create table if not exists mb_sicherung.gesendet_2026_11_30 as select * from public.mb_gesendet;

-- ===== Neue Tabellen =====
create table if not exists mb_strafe (       -- Felder auf dem Rad
  gruppe text not null references mb_gruppe(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  text text not null check (length(text) between 1 and 80),
  bild text not null default '' check (length(bild) <= 16),   -- ein Emoji
  prozent integer not null default 10 check (prozent between 1 and 100),
  spass boolean not null default false,
  aktiv boolean not null default true,       -- false = Vorschlag, noch nicht angenommen
  von uuid,                                  -- wer es vorgeschlagen hat
  erstellt timestamptz not null default clock_timestamp(),
  primary key (gruppe, id)
);

create table if not exists mb_dreh (         -- wer ans Rad muss und was herauskam
  gruppe text not null,
  id uuid not null default gen_random_uuid(),
  schluessel date not null,                  -- welcher MMM
  person uuid not null,
  grund text not null default '' check (length(grund) <= 120),
  strafe uuid,                               -- Feld auf dem Rad (kann später gelöscht werden)
  text text, bild text, spass boolean,       -- was herauskam, fest gespeichert
  erstellt timestamptz not null default clock_timestamp(),
  gedreht timestamptz,
  erledigt boolean not null default false,
  primary key (gruppe, id),
  foreign key (gruppe, person) references mb_person(gruppe, id) on delete cascade
);

create table if not exists mb_bild (         -- Profilbilder
  gruppe text not null,
  person uuid not null,
  avatar jsonb,                              -- zusammengebautes Bild, z. B. {"kopf":"igel"}
  foto text check (length(foto) <= 60000),   -- verkleinertes Foto
  geaendert timestamptz not null default now(),
  primary key (gruppe, person),
  foreign key (gruppe, person) references mb_person(gruppe, id) on delete cascade
);

alter table mb_strafe enable row level security;
alter table mb_dreh enable row level security;
alter table mb_bild enable row level security;
revoke all on mb_strafe, mb_dreh, mb_bild from anon, authenticated;

-- ===== Funktionen =====
create or replace function mb_dreh_json(d mb_dreh) returns jsonb language sql stable as $$
  select jsonb_build_object('id', d.id, 'schluessel', d.schluessel, 'person', d.person, 'grund', d.grund,
    'strafe', d.strafe, 'text', d.text, 'bild', d.bild, 'spass', d.spass,
    'erstellt', d.erstellt, 'gedreht', d.gedreht, 'erledigt', d.erledigt)
$$;

-- Rad, Strafenbuch und Profilbilder (Fotos kommen extra, siehe mb_fotos)
create or replace function mb_extra(p_gruppe text, p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform mb_rolle(p_gruppe, p_code);
  return jsonb_build_object(
    'strafen', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'text', s.text, 'bild', s.bild,
                 'prozent', s.prozent, 'spass', s.spass, 'aktiv', s.aktiv, 'von', s.von) order by s.erstellt, s.id)
               from mb_strafe s where s.gruppe = p_gruppe), '[]'::jsonb),
    'drehs', coalesce((select jsonb_agg(mb_dreh_json(d) order by d.erstellt desc, d.id)
               from mb_dreh d where d.gruppe = p_gruppe and (d.schluessel >= current_date - 400 or not d.erledigt)), '[]'::jsonb),
    'bilder', coalesce((select jsonb_agg(jsonb_build_object('person', b.person, 'avatar', b.avatar,
                 'foto', case when b.foto is not null then extract(epoch from b.geaendert)::text end) order by b.person)
               from mb_bild b where b.gruppe = p_gruppe), '[]'::jsonb)
  );
end $$;

create or replace function mb_fotos(p_gruppe text, p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform mb_rolle(p_gruppe, p_code);
  return coalesce((select jsonb_object_agg(b.person, b.foto) from mb_bild b
                   where b.gruppe = p_gruppe and b.foto is not null), '{}'::jsonb);
end $$;

-- Profilbild speichern. p_foto: null = Foto lassen, '' = Foto entfernen, sonst data:image/...
create or replace function mb_bild_setzen(p_gruppe text, p_code text, p_person uuid, p_avatar jsonb, p_foto text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform mb_rolle(p_gruppe, p_code);
  if not exists (select 1 from mb_person where gruppe = p_gruppe and id = p_person) then raise exception 'keine_person'; end if;
  if p_avatar is not null and (jsonb_typeof(p_avatar) <> 'object' or length(p_avatar::text) > 400) then raise exception 'ungueltig'; end if;
  if coalesce(p_foto, '') <> '' then
    if length(p_foto) > 60000 then raise exception 'foto_zu_gross'; end if;
    if p_foto !~ '^data:image/(jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$' then raise exception 'ungueltig'; end if;
  end if;
  insert into mb_bild (gruppe, person, avatar, foto, geaendert)
  values (p_gruppe, p_person, p_avatar, nullif(p_foto, ''), clock_timestamp())
  on conflict (gruppe, person) do update set
    avatar = coalesce(excluded.avatar, mb_bild.avatar),
    foto = case when p_foto is null then mb_bild.foto else excluded.foto end,
    geaendert = clock_timestamp();
end $$;

-- Jeder darf eine Strafe vorschlagen; aufs Rad kommt sie, wenn die Moderation sie annimmt
create or replace function mb_strafe_vorschlagen(p_gruppe text, p_code text, p_person uuid, p_text text, p_bild text, p_prozent integer, p_spass boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_text text := trim(coalesce(p_text, ''));
begin
  perform mb_rolle(p_gruppe, p_code);
  if not exists (select 1 from mb_person where gruppe = p_gruppe and id = p_person) then raise exception 'keine_person'; end if;
  if length(v_text) not between 1 and 80 or length(coalesce(p_bild, '')) > 16
     or coalesce(p_prozent, 0) not between 1 and 100 then raise exception 'ungueltig'; end if;
  if (select count(*) from mb_strafe where gruppe = p_gruppe and not aktiv) >= 40 then raise exception 'zu_viele'; end if;
  insert into mb_strafe (gruppe, text, bild, prozent, spass, aktiv, von)
  values (p_gruppe, v_text, coalesce(p_bild, ''), p_prozent, coalesce(p_spass, false), false, p_person);
end $$;

-- Drehen: Das Ergebnis lost die Datenbank aus, und zwar genau einmal. Nochmal drehen liefert dasselbe Ergebnis.
create or replace function mb_rad_drehen(p_gruppe text, p_code text, p_dreh uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare d mb_dreh; s mb_strafe;
begin
  perform mb_rolle(p_gruppe, p_code);
  select * into d from mb_dreh where gruppe = p_gruppe and id = p_dreh for update;
  if not found then raise exception 'kein_dreh'; end if;
  if d.gedreht is not null then return mb_dreh_json(d); end if;
  -- gewichtet auslosen: größere Prozentzahl = entsprechend öfter (1 - random() ist nie 0)
  select * into s from mb_strafe where gruppe = p_gruppe and aktiv
    order by -ln((1 - random())::double precision) / prozent limit 1;
  if not found then raise exception 'rad_leer'; end if;
  update mb_dreh set strafe = s.id, text = s.text, bild = s.bild, spass = s.spass, gedreht = clock_timestamp()
    where gruppe = p_gruppe and id = p_dreh returning * into d;
  return mb_dreh_json(d);
end $$;

-- Verwaltung des Rads: Moderatoren und Admin
create or replace function mb_rad_admin(p_gruppe text, p_admin text, p_aktion text, p_daten jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_text text; v_zahl integer;
begin
  if mb_rolle(p_gruppe, p_admin) = 'klasse' then
    perform pg_sleep(0.4);
    raise exception 'falscher_code';
  end if;
  case p_aktion
  when 'strafe' then           -- neu (ohne id) oder ändern/annehmen (mit id)
    v_text := trim(coalesce(p_daten->>'text', ''));
    v_zahl := (p_daten->>'prozent')::integer;
    if length(v_text) not between 1 and 80 or length(coalesce(p_daten->>'bild', '')) > 16
       or coalesce(v_zahl, 0) not between 1 and 100 then raise exception 'ungueltig'; end if;
    if nullif(p_daten->>'id', '') is null then
      if (select count(*) from mb_strafe where gruppe = p_gruppe and aktiv) >= 40 then raise exception 'zu_viele'; end if;
      insert into mb_strafe (gruppe, text, bild, prozent, spass)
      values (p_gruppe, v_text, coalesce(p_daten->>'bild', ''), v_zahl, coalesce((p_daten->>'spass')::boolean, false));
    else
      update mb_strafe set text = v_text, bild = coalesce(p_daten->>'bild', ''), prozent = v_zahl,
        spass = coalesce((p_daten->>'spass')::boolean, false), aktiv = true
      where gruppe = p_gruppe and id = (p_daten->>'id')::uuid;
    end if;
  when 'strafe_loeschen' then
    delete from mb_strafe where gruppe = p_gruppe and id = (p_daten->>'id')::uuid;
  when 'vergessen' then        -- jemanden ans Rad schicken
    v_id := (p_daten->>'person')::uuid;
    if not exists (select 1 from mb_person where gruppe = p_gruppe and id = v_id) then raise exception 'keine_person'; end if;
    insert into mb_dreh (gruppe, schluessel, person, grund)
    values (p_gruppe, (p_daten->>'schluessel')::date, v_id, left(trim(coalesce(p_daten->>'grund', '')), 120));
  when 'erledigt' then
    update mb_dreh set erledigt = coalesce((p_daten->>'erledigt')::boolean, true)
    where gruppe = p_gruppe and id = (p_daten->>'id')::uuid;
  when 'dreh_loeschen' then
    delete from mb_dreh where gruppe = p_gruppe and id = (p_daten->>'id')::uuid;
  when 'foto_loeschen' then
    update mb_bild set foto = null, geaendert = clock_timestamp()
    where gruppe = p_gruppe and person = (p_daten->>'person')::uuid;
  else
    raise exception 'unbekannte_aktion';
  end case;
  return '{}'::jsonb;
end $$;

revoke execute on function mb_dreh_json(mb_dreh) from public, anon, authenticated;
grant execute on function mb_extra(text, text) to anon, authenticated;
grant execute on function mb_fotos(text, text) to anon, authenticated;
grant execute on function mb_bild_setzen(text, text, uuid, jsonb, text) to anon, authenticated;
grant execute on function mb_strafe_vorschlagen(text, text, uuid, text, text, integer, boolean) to anon, authenticated;
grant execute on function mb_rad_drehen(text, text, uuid) to anon, authenticated;
grant execute on function mb_rad_admin(text, text, text, jsonb) to anon, authenticated;

-- Schnittstelle neu einlesen, damit die neuen Funktionen sofort gehen
notify pgrst, 'reload schema';

commit;

-- Kontrolle: So viele Zeilen sind jetzt da und so viele liegen in der Sicherung.
select 'Namen' as was, (select count(*) from mb_person) as jetzt, (select count(*) from mb_sicherung.person_2026_11_30) as gesichert
union all select 'Antworten', (select count(*) from mb_antwort), (select count(*) from mb_sicherung.antwort_2026_11_30)
union all select 'Termine', (select count(*) from mb_termin), (select count(*) from mb_sicherung.termin_2026_11_30)
union all select 'Handys', (select count(*) from mb_abo), (select count(*) from mb_sicherung.abo_2026_11_30);
