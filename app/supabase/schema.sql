-- =====================================================================
-- Sprint-Tracker Grundaufgaben · Supabase-Schema
-- Einmal im SQL-Editor von Supabase ausführen (Cloud oder selbst gehostet).
-- Lehrkräfte melden sich über Supabase Auth an (E-Mail + Passwort).
-- Schüler haben KEINE Auth-Konten: Login nur mit einer 8-stelligen PIN, die
-- im ganzen Projekt eindeutig ist; danach ein zufälliges Sitzungs-Token. Schüler erreichen Daten nur über
-- die Funktionen student_* (SECURITY DEFINER). Keine Klarnamen speichern.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- Datum in deutscher Zeit (wichtig um Mitternacht)
create or replace function public.local_today() returns date
language sql stable as $$ select (now() at time zone 'Europe/Berlin')::date $$;

-- Alle Sätze in der Reihenfolge des Trainings (wie IDS in web/shared.js; ein Test prüft, dass beide gleich sind)
create or replace function public._set_ids() returns text[] language sql immutable as $$
  select array['A1','A2','A3','A4','A5','A6','A7','M1','M2','M3','M4','M5','M6','M7','G1','G2','G3','G4','G5','G6','G7','R1','R2','R3','R4','T1','T2','T3','T4','T5','T6','B1','B2','B3','B4','D1','D2','D3','D4','Q1','Q2','Q3','Q4','N1','N2']
$$;

-- Klassencode ohne verwechselbare Zeichen (kein 0/O, 1/I/L)
create or replace function public.gen_join_code() returns text
language plpgsql volatile set search_path = public, extensions as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text := '';
  b bytea := gen_random_bytes(6);
begin
  for i in 0..5 loop
    code := code || substr(alphabet, (get_byte(b, i) % length(alphabet)) + 1, 1);
  end loop;
  return code;
end $$;

-- ---------------------------------------------------------------------
-- Tabellen
-- ---------------------------------------------------------------------
create table if not exists public.classes (
  id         uuid primary key default gen_random_uuid(),
  teacher    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null check (length(name) between 1 and 40),
  join_code  text not null unique default public.gen_join_code(),
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references public.classes(id) on delete cascade,
  code        text not null check (length(code) between 1 and 12),   -- Kürzel, kein Name
  grp         text not null default 'B' check (grp in ('A','B','C')),
  write_rate  int  not null default 0 check (write_rate between 0 and 400),  -- Ziffern/min auf Papier
  tap_rate    int  not null default 0 check (tap_rate between 0 and 600),    -- Ziffern/min auf der App-Tastatur
  goal_paper  int  not null default 0 check (goal_paper between 0 and 200),  -- 0 = automatisch
  goal_app    int  not null default 0 check (goal_app between 0 and 200),    -- 0 = automatisch
  set_id      text not null default 'A1' check (set_id = any(public._set_ids())),
  stage       int  not null default 1 check (stage in (1,2)),
  since       date not null default public.local_today(),
  done        jsonb not null default '[]'::jsonb,   -- [{set,d,checks:[d,...]}]
  diag        jsonb not null default '[]'::jsonb,   -- [{label,d,add,sub,mul,div}]
  has_pin     boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (class_id, code)
);

-- PIN-Hash getrennt: für Lehrkräfte nicht lesbar
create table if not exists public.student_secrets (
  student_id   uuid primary key references public.students(id) on delete cascade,
  pin_hash     text not null,
  failed       int  not null default 0,
  locked_until timestamptz
);

-- PIN-Login ohne Klassencode: die PIN selbst findet das Kind. Gespeichert wird nur
-- HMAC-SHA256(PIN, geheimer Schlüssel); der Schlüssel liegt in app_secret und ist
-- nur für die SECURITY-DEFINER-Funktionen lesbar.
alter table public.student_secrets add column if not exists pin_lookup text;
alter table public.student_secrets alter column pin_hash drop not null;
create unique index if not exists student_secrets_lookup on public.student_secrets(pin_lookup);

create table if not exists public.app_secret (
  id     int primary key default 1 check (id = 1),
  pepper bytea not null default extensions.gen_random_bytes(32)
);
insert into public.app_secret(id) values (1) on conflict (id) do nothing;

-- Fehlversuche pro Netzwerk-Anschluss (IP), für die Bremse beim PIN-Login
create table if not exists public.login_failures (
  ip text not null,
  at timestamptz not null default now()
);
create index if not exists login_failures_ip_at on public.login_failures(ip, at);

-- Alte 4-stellige PINs (Klassencode + Kürzel + PIN) gelten nicht mehr: neue PIN nötig
update public.students set has_pin = false
 where has_pin and id in (select student_id from public.student_secrets where pin_lookup is null);
update public.students set has_pin = false
 where has_pin and id not in (select student_id from public.student_secrets);

create table if not exists public.sessions (
  token      text primary key default encode(extensions.gen_random_bytes(24), 'hex'),
  student_id uuid not null references public.students(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '180 days'
);
create index if not exists sessions_student on public.sessions(student_id);

create table if not exists public.sprints (
  id         bigint generated always as identity primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  d          date not null default public.local_today(),
  set_id     text not null check (set_id ~ '^E[1-7]$' or set_id = any(public._set_ids())),
  correct    int  not null check (correct between 0 and 600),
  errors     int  not null default 0 check (errors between 0 and 300),
  kind       text not null default 'T' check (kind in ('T','K')),           -- Tagessprint / Kontrollsprint
  medium     text not null check (medium in ('papier','app')),
  mode       text not null default 'sprint' check (mode in ('sprint','ueben','tipp')),
  created_at timestamptz not null default now()
);
create index if not exists sprints_student_d on public.sprints(student_id, d);
-- Papier: höchstens ein Wert pro Kind, Tag und Art
create unique index if not exists sprints_paper_once on public.sprints(student_id, d, kind) where medium = 'papier';

-- Einzelne Antworten aus der App (für die Faktenanalyse)
create table if not exists public.attempts (
  id         bigint generated always as identity primary key,
  sprint_id  bigint not null references public.sprints(id) on delete cascade,
  student_id uuid   not null references public.students(id) on delete cascade,
  fact       text   not null check (length(fact) <= 16),
  set_id     text   not null,
  given      int,
  ok         boolean not null,
  ms         int    not null check (ms between 0 and 600000),
  created_at timestamptz not null default now()
);
create index if not exists attempts_student_t on public.attempts(student_id, created_at);

-- Erweiterung v2: Unterrichtsfenster (gezählte App-Sprints nur im Unterricht)
-- Zwei Wege: Lehrkraft gibt frei (window_until) oder feste Zeiten pro Klasse (schedule).
-- Die ALTER-Befehle machen das Skript auch für bestehende Installationen nutzbar.
alter table public.classes add column if not exists window_until timestamptz;
alter table public.classes add column if not exists schedule jsonb not null default '[]'::jsonb;  -- [{dow:1..7, start:'07:50', min:15}]
alter table public.sprints add column if not exists in_class boolean not null default false;
update public.sprints set in_class = true where medium = 'papier' and not in_class;
-- Demo-Klassen (zum Vorführen) lassen sich mit einem Klick wieder entfernen
alter table public.classes add column if not exists is_demo boolean not null default false;
-- Papier-Sprints (Papier erfassen, Papierziele, Papiertests) nur, wenn für die Klasse eingeschaltet
alter table public.classes add column if not exists paper boolean not null default false;
-- Wertungssprints (ohne Unterricht) bestehen auch Kontrollen: für Klassen, die nur zu Hause üben
alter table public.classes add column if not exists solo_checks boolean not null default false;

-- Gedächtnis pro Kind und Fakt (FSRS): Stabilität S (Tage bis 90 % Erinnerung), Schwierigkeit D (1–10)
create table if not exists public.fact_memory (
  student_id  uuid not null references public.students(id) on delete cascade,
  fact        text not null check (length(fact) <= 16),
  set_id      text not null,
  stability   real not null,
  difficulty  real not null,
  last_review date not null,
  due         date not null,
  reps        int  not null default 1,
  lapses      int  not null default 0,
  last_rating smallint not null check (last_rating between 1 and 4),
  primary key (student_id, fact)
);
create index if not exists fact_memory_due on public.fact_memory(student_id, due);
-- Automatischer Stufen-/Satzwechsel: Für das Kriterium zählen nur Sprints, die NACH dem letzten
-- Wechsel gespeichert wurden (id > since_sprint). So zählt kein Sprint doppelt.
alter table public.students add column if not exists since_sprint bigint not null default 0;
update public.students st set since_sprint = coalesce((select max(id) from public.sprints r where r.student_id = st.id and r.d < st.since), 0)
 where since_sprint = 0;

-- Erweiterung v3: Module G, R, T, B, D, Q, N (Liste in _set_ids). Bestehende Installationen: Prüfregeln erneuern.
alter table public.students drop constraint if exists students_set_id_check;
alter table public.students add constraint students_set_id_check check (set_id = any(public._set_ids()));
alter table public.sprints drop constraint if exists sprints_set_id_check;
alter table public.sprints add constraint sprints_set_id_check check (set_id ~ '^E[1-7]$' or set_id = any(public._set_ids()));
-- Antwort als Text (Kommazahlen, negative Zahlen, Ja/Nein); given bleibt die ganze Zahl, falls es eine ist
alter table public.attempts add column if not exists given_t text check (length(given_t) <= 12);
-- Ziel, das beim Speichern galt (gezählte Sprints): Steigt das Ziel später (neuer Tipptest), zählen
-- frühere Sprints mit ihrem damaligen Ziel weiter. Leer bei älteren Einträgen: dann das aktuelle Ziel.
alter table public.sprints add column if not exists goal int check (goal between 0 and 600);
-- Fehlerart in den Aufbaumodulen: fakt (Grundaufgabe falsch), stelle (Stellenwert/Komma), vorzeichen
alter table public.attempts add column if not exists err text check (err in ('fakt', 'stelle', 'vorzeichen'));

-- Erweiterung v4: Wertungssprints ohne Unterricht (Pilot, pro Kind einstellbar)
--   solo_per_day: 0 = aus, 1 oder 2 zählende Sprints pro Tag außerhalb des Unterrichts.
--   Das Kontingent wird beim START verbraucht (Ticket), nicht beim Speichern: wer abbricht,
--   hat den Versuch verbraucht. So zählt nicht der beste von vielen Versuchen.
--   Zwischen zwei Wertungssprints (und nach einem Unterrichtssprint) liegen mindestens 3 Stunden.
--   Wertungssprints zählen für Stufe und Satz, als Kontrolle (7/14/28 Tage) nur mit classes.solo_checks.
alter table public.students add column if not exists solo_per_day int not null default 0;
alter table public.students drop constraint if exists students_solo_per_day_check;
alter table public.students add constraint students_solo_per_day_check check (solo_per_day between 0 and 2);
alter table public.sprints add column if not exists solo boolean not null default false;   -- zählt als Wertungssprint (nicht im Unterricht)
create table if not exists public.solo_tickets (
  id         bigint generated always as identity primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  created_at timestamptz not null default now(),
  sprint_id  bigint references public.sprints(id) on delete set null
);
create index if not exists solo_tickets_student on public.solo_tickets(student_id, created_at);

-- Erweiterung v5: Einstufung in der App
--   Zu Beginn jedes Moduls (erster Satz, Stufe 1) pro Satz ein 30-Sekunden-Sprint nur mit Aufgaben des Satzes.
--   Bestanden (mindestens halbes App-Ziel, mindestens 95 % richtig): Satz übersprungen, weiter mit dem nächsten.
--   Nicht bestanden: Hier beginnt das Kind (Stufe 2, wenn genau genug, sonst Stufe 1), Einstufung des Moduls beendet.
--   Jeder Satz nur ein Versuch: Der Start wird gespeichert; wer abbricht und neu startet, beginnt in diesem Satz.
--   Übersprungene Sätze bekommen keine Kontrollen; sie bleiben über die Mischung der Sprints in der Wiederholung.
--   placed: Module, deren Einstufung abgeschlossen ist (auch durch den ersten zählenden Sprint im Modul).
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'students' and column_name = 'placed') then
    alter table public.students add column placed jsonb not null default '[]'::jsonb;
    -- Bestehende Kinder: Module mit zählenden Sprints gelten als eingestuft
    update public.students st set placed = coalesce((select jsonb_agg(distinct left(r.set_id, 1)) from public.sprints r
      where r.student_id = st.id and r.mode = 'sprint' and (r.medium = 'papier' or r.in_class)), '[]'::jsonb);
  end if;
end $$;
alter table public.students add column if not exists place_try_set text;
alter table public.students add column if not exists place_try_at timestamptz;
alter table public.sprints add column if not exists skipped boolean not null default false;   -- Einstufung bestanden, Satz übersprungen
alter table public.sprints drop constraint if exists sprints_mode_check;
alter table public.sprints add constraint sprints_mode_check check (mode in ('sprint','ueben','tipp','einstufung'));

-- ---------------------------------------------------------------------
-- Zeilenschutz (RLS): Lehrkräfte sehen nur eigene Klassen
-- ---------------------------------------------------------------------
alter table public.classes         enable row level security;
alter table public.students        enable row level security;
alter table public.student_secrets enable row level security;
alter table public.sessions        enable row level security;
alter table public.sprints         enable row level security;
alter table public.attempts        enable row level security;
alter table public.app_secret      enable row level security;
alter table public.login_failures  enable row level security;
alter table public.fact_memory     enable row level security;
alter table public.solo_tickets    enable row level security;

create or replace function public.owns_student(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from students s join classes c on c.id = s.class_id
                 where s.id = sid and c.teacher = auth.uid())
$$;

-- Schnell auch bei vielen Zeilen: Die Liste der eigenen Kinder wird pro Abfrage einmal bestimmt
-- (Unterabfrage, auth.uid() in select), nicht für jede Zeile neu über owns_student().
create or replace function public.my_student_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select s.id from students s join classes c on c.id = s.class_id where c.teacher = auth.uid()
$$;

drop policy if exists t_classes on public.classes;
create policy t_classes on public.classes for all to authenticated
  using (teacher = (select auth.uid())) with check (teacher = (select auth.uid()));

drop policy if exists t_students on public.students;
create policy t_students on public.students for all to authenticated
  using (class_id in (select c.id from public.classes c where c.teacher = (select auth.uid())))
  with check (class_id in (select c.id from public.classes c where c.teacher = (select auth.uid())));

drop policy if exists t_sprints on public.sprints;
create policy t_sprints on public.sprints for all to authenticated
  using (student_id in (select public.my_student_ids())) with check (student_id in (select public.my_student_ids()));

drop policy if exists t_memory on public.fact_memory;
create policy t_memory on public.fact_memory for select to authenticated using (student_id in (select public.my_student_ids()));
drop policy if exists t_attempts on public.attempts;
create policy t_attempts on public.attempts for select to authenticated
  using (student_id in (select public.my_student_ids()));
drop policy if exists t_attempts_del on public.attempts;
create policy t_attempts_del on public.attempts for delete to authenticated
  using (student_id in (select public.my_student_ids()));
-- student_secrets, sessions und solo_tickets: keine Policies = kein direkter Zugriff

-- ---------------------------------------------------------------------
-- Interne Hilfsfunktion: Token -> Schüler
-- ---------------------------------------------------------------------
create or replace function public._sid(p_token text) returns uuid
language sql stable security definer set search_path = public as $$
  select student_id from sessions where token = p_token and expires_at > now()
$$;

-- Ist für die Klasse gerade Unterrichtszeit? (Freigabe oder Stundenplan, deutsche Zeit)
create or replace function public.class_window_open(p_class uuid, p_grace interval default interval '0')
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from classes c
     where c.id = p_class
       and ( coalesce(c.window_until + p_grace > now(), false)
          or exists (
               select 1 from jsonb_array_elements(case when jsonb_typeof(c.schedule) = 'array' then c.schedule else '[]'::jsonb end) e
                where case when coalesce(e->>'dow', '') ~ '^[1-7]$'
                             and coalesce(e->>'start', '') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
                             and coalesce(e->>'min', '') ~ '^[0-9]{1,3}$'
                           then (e->>'dow')::int = extract(isodow from (now() at time zone 'Europe/Berlin'))::int
                            and (now() at time zone 'Europe/Berlin')::time >= (e->>'start')::time
                            and (now() at time zone 'Europe/Berlin') < (date_trunc('day', now() at time zone 'Europe/Berlin') + (e->>'start')::time
                                                                         + make_interval(mins => (e->>'min')::int) + p_grace)
                           else false end)))
$$;

-- Wertungssprints: wie viele heute noch, und ab wann der nächste (null = sofort bzw. keiner mehr heute)
create or replace function public._solo_info(p_student uuid)
returns json language plpgsql stable security definer set search_path = public as $$
declare per int; used int; nxt timestamptz;
begin
  select solo_per_day into per from students where id = p_student;
  if coalesce(per, 0) = 0 then return json_build_object('per_day', 0, 'left', 0, 'next', null); end if;
  select count(*) into used from solo_tickets
   where student_id = p_student and (created_at at time zone 'Europe/Berlin')::date = local_today();
  select greatest(
           (select max(created_at) from solo_tickets where student_id = p_student),
           (select max(created_at) from sprints where student_id = p_student and medium = 'app' and mode = 'sprint' and in_class and not solo)
         ) + interval '3 hours' into nxt;
  if nxt <= now() then nxt := null; end if;
  if used >= per then nxt := null; end if;
  return json_build_object('per_day', per, 'left', greatest(per - used, 0), 'next', nxt);
end $$;

-- ---------------------------------------------------------------------
-- Schüler-Funktionen (anonym aufrufbar, geschützt durch PIN bzw. Token)
-- ---------------------------------------------------------------------
-- Fester Name: alte Anmeldung mit Klassencode + Kürzel + PIN entfernen
drop function if exists public.student_login(text,text,text);

-- HMAC der PIN mit dem geheimen Schlüssel (nur intern)
create or replace function public._pin_lookup(p_pin text) returns text
language sql stable security definer set search_path = public, extensions as $$
  select encode(hmac(convert_to(p_pin, 'UTF8'), (select pepper from app_secret where id = 1), 'sha256'), 'hex')
$$;

-- Netzwerk-Anschluss des Aufrufers (von der Supabase-API in request.headers gesetzt)
create or replace function public._client_ip() returns text
language plpgsql stable as $$
declare h json;
begin
  begin h := nullif(current_setting('request.headers', true), '')::json; exception when others then h := null; end;
  return coalesce(nullif(h->>'cf-connecting-ip', ''), nullif(h->>'x-real-ip', ''),
                  nullif(trim(split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1)), ''), 'unbekannt');
end $$;

-- Anmeldung nur mit PIN (8 Ziffern). Bremse gegen Raten:
--   pro Anschluss höchstens 30 Fehlversuche in 10 Minuten und 200 an einem Tag,
--   insgesamt höchstens 2000 Fehlversuche an einem Tag (danach Sperre bis die Zahl sinkt).
create or replace function public.student_login_pin(p_pin text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare
  pin text := regexp_replace(coalesce(p_pin, ''), '[^0-9]', '', 'g');
  v_ip text := _client_ip(); sid uuid; tok text;
begin
  if length(pin) <> 8 then return json_build_object('error', 'format'); end if;
  delete from login_failures where at < now() - interval '1 day';
  if (select count(*) from login_failures f where f.ip = v_ip and f.at > now() - interval '10 minutes') >= 30
     or (select count(*) from login_failures f where f.ip = v_ip) >= 200
     or (select count(*) from login_failures) >= 2000 then
    return json_build_object('error', 'locked');
  end if;

  select student_id into sid from student_secrets where pin_lookup = _pin_lookup(pin);
  if sid is null then
    insert into login_failures(ip) values (v_ip);
    return json_build_object('error', 'login_failed');
  end if;

  delete from sessions where student_id = sid and expires_at <= now();
  insert into sessions(student_id) values (sid) returning token into tok;
  return json_build_object('token', tok);
end $$;

-- Muss das Kind (wieder) den Tipptest machen? Grund oder null. Höchstens ein Tipptest pro Tag wird verlangt.
--   erst:    noch kein Tipptempo
--   schnell: drei gezählte App-Sprints seit dem letzten Tipptest hintereinander mindestens 25 % über dem Ziel
--   woche:   nur ein Tipptest, und der ist mindestens 7 Tage alt (am Anfang werden fast alle schneller)
--   modul:   letzter Tipptest in einem anderen Modul (neue Aufgaben, evtl. neue Tasten)
--   monat:   letzter Tipptest mindestens 28 Tage alt
-- Kein Nachtest, wenn die Lehrkraft das App-Ziel von Hand gesetzt oder das Tipptempo selbst eingetragen hat.
create or replace function public._tap_due(p_student uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare s students; n int; first_d date; last_t sprints; fast boolean;
begin
  select * into s from students where id = p_student;
  if s.id is null then return null; end if;
  if coalesce(s.tap_rate, 0) = 0 then return 'erst'; end if;
  if s.goal_app > 0 then return null; end if;
  select count(*), min(d) into n, first_d from sprints where student_id = p_student and mode = 'tipp';
  if n = 0 then return null; end if;
  select * into last_t from sprints where student_id = p_student and mode = 'tipp' order by id desc limit 1;
  if last_t.d >= local_today() then return null; end if;
  select count(*) = 3 and bool_and(x.correct >= 1.25 * coalesce(x.goal, _goal(p_student, 'app', x.set_id))) into fast
    from (select correct, goal, set_id from sprints
           where student_id = p_student and mode = 'sprint' and medium = 'app' and in_class and id > last_t.id
           order by id desc limit 3) x;
  if fast then return 'schnell'; end if;
  if n = 1 and local_today() - first_d >= 7 then return 'woche'; end if;
  if left(last_t.set_id, 1) <> left(s.set_id, 1) then return 'modul'; end if;
  if local_today() - last_t.d >= 28 then return 'monat'; end if;
  return null;
end $$;

create or replace function public.student_state(p_token text)
returns json language plpgsql stable security definer set search_path = public as $$
declare sid uuid := _sid(p_token); r json;
begin
  if sid is null then return json_build_object('error', 'session'); end if;
  select json_build_object(
    'code', s.code, 'class', c.name, 'set', s.set_id, 'stage', s.stage, 'since', s.since,
    'grp', s.grp, 'write_rate', s.write_rate, 'tap_rate', s.tap_rate, 'tap_due', _tap_due(s.id),
    'goal_paper', s.goal_paper, 'goal_app', s.goal_app, 'done', s.done,
    'today', local_today(),
    'window_open', class_window_open(c.id),
    'solo', _solo_info(s.id),
    'reminder', json_build_object('on', c.reminders, 'time', to_char(c.reminder_time, 'HH24:MI'), 'weekend', c.reminder_weekend),
    'place', _place_open(s.id),
    'mem', (select coalesce(json_agg(json_build_array(m.fact, round(m.stability::numeric, 2), m.last_review, m.due)), '[]'::json)
              from fact_memory m where m.student_id = s.id),
    'recent', (select coalesce(json_agg(x order by x.created_at), '[]'::json) from (
                 select d, set_id, correct, errors, medium, in_class, solo, created_at from sprints
                  where student_id = s.id and mode = 'sprint'
                  order by created_at desc limit 40) x)
  ) into r
  from students s join classes c on c.id = s.class_id where s.id = sid;
  return r;
end $$;

-- Wertungssprint starten: verbraucht einen Platz im Tageskontingent und gibt ein Ticket (5 Minuten gültig)
create or replace function public.student_solo_start(p_token text)
returns json language plpgsql security definer set search_path = public as $$
declare sid uuid := _sid(p_token); cid uuid; info json; tid bigint;
begin
  if sid is null then return json_build_object('error', 'session'); end if;
  select class_id into cid from students where id = sid for update;   -- gleichzeitige Starts nacheinander
  if class_window_open(cid) then return json_build_object('error', 'window'); end if;
  -- Doppeltipp: ein Ticket der letzten 10 Sekunden, das noch nicht benutzt ist, gilt weiter
  select id into tid from solo_tickets
   where student_id = sid and sprint_id is null and created_at > now() - interval '10 seconds'
   order by id desc limit 1;
  if tid is not null then return json_build_object('ticket', tid); end if;
  info := _solo_info(sid);
  if (info->>'per_day')::int = 0 then return json_build_object('error', 'off'); end if;
  if (info->>'left')::int = 0 then return json_build_object('error', 'used', 'solo', info); end if;
  if info->>'next' is not null then return json_build_object('error', 'wait', 'solo', info); end if;
  insert into solo_tickets(student_id) values (sid) returning id into tid;
  return json_build_object('ticket', tid, 'solo', _solo_info(sid));
end $$;

drop function if exists public.student_save(text,text,text,int,int,jsonb);
create or replace function public.student_save(
  p_token text, p_mode text, p_set text, p_correct int, p_errors int,
  p_attempts jsonb default '[]'::jsonb, p_ticket bigint default null)
returns json language plpgsql security definer set search_path = public as $$
declare sid uuid := _sid(p_token); spr bigint; n_today int; inc boolean := false; slo boolean := false; tid bigint;
begin
  if sid is null then return json_build_object('error', 'session'); end if;
  if p_mode not in ('sprint','ueben','tipp') then return json_build_object('error', 'mode'); end if;
  if not (p_set = any(_set_ids())) then return json_build_object('error', 'set'); end if;
  select count(*) into n_today from sprints where student_id = sid and d = local_today() and medium = 'app';
  if n_today >= 80 then return json_build_object('error', 'limit'); end if;

  -- Gezählt (in_class) nur während Freigabe oder Stundenplan-Fenster (+3 Minuten für Sprint und Reparatur)
  if p_mode = 'sprint' then
    select class_window_open(st.class_id, interval '3 minutes') into inc from students st where st.id = sid;
    -- sonst Wertungssprint: Ticket dieses Kindes, unbenutzt, höchstens 5 Minuten alt
    if not inc and p_ticket is not null then
      select id into tid from solo_tickets
       where id = p_ticket and student_id = sid and sprint_id is null and created_at > now() - interval '5 minutes'
       for update;
      if tid is not null then inc := true; slo := true; end if;
    end if;
  end if;

  insert into sprints(student_id, set_id, correct, errors, kind, medium, mode, in_class, solo, goal)
  values (sid, p_set, least(greatest(coalesce(p_correct,0),0),600), least(greatest(coalesce(p_errors,0),0),300), 'T', 'app', p_mode, inc, slo,
          case when p_mode = 'sprint' then _goal(sid, 'app', p_set) end)
  returning id into spr;
  if slo then update solo_tickets set sprint_id = spr where id = tid; end if;

  -- Tipptempo = Median der letzten drei Tipptests, höchstens 10 % unter dem bisherigen Wert
  -- (ein einzelner schlechter oder absichtlich langsamer Test senkt das Ziel kaum)
  if p_mode = 'tipp' then
    update students st set tap_rate = least(600, greatest(
             (select percentile_disc(0.5) within group (order by x.correct) from
                (select correct from sprints where student_id = sid and mode = 'tipp' order by id desc limit 3) x),
             case when st.tap_rate > 0 then ceil(st.tap_rate * 0.9)::int else 0 end))
     where st.id = sid;
    return json_build_object('ok', true, 'id', spr, 'in_class', false, 'tap_rate', (select tap_rate from students where id = sid));
  end if;

  if jsonb_typeof(p_attempts) = 'array' then
    insert into attempts(sprint_id, student_id, fact, set_id, given, given_t, err, ok, ms)
    select spr, sid, left(x.f, 16), left(coalesce(x.s, p_set), 4), x.g, left(x.gt, 12),
           case when x.e in ('fakt', 'stelle', 'vorzeichen') and not coalesce(x.ok, false) then x.e end, coalesce(x.ok, false),
           least(greatest(coalesce(x.ms, 0), 0), 600000)
      from (select * from jsonb_to_recordset(p_attempts) as t(f text, s text, g int, gt text, e text, ok boolean, ms int) limit 400) x
     where x.f is not null;
  end if;
  if p_mode in ('sprint', 'ueben') then
    perform _fsrs_update(sid, p_attempts, 60000.0 / greatest(_goal(sid, 'app', p_set), 1), local_today());
  end if;
  if inc then return json_build_object('ok', true, 'id', spr, 'in_class', inc, 'solo', slo, 'student', _advance(sid, spr)); end if;
  return json_build_object('ok', true, 'id', spr, 'in_class', inc, 'solo', slo);
end $$;

drop function if exists public.student_check_code(text,text);

create or replace function public.student_logout(p_token text)
returns json language sql security definer set search_path = public as $$
  delete from sessions where token = p_token returning json_build_object('ok', true)
$$;

-- ---------------------------------------------------------------------
-- Lehrkraft-Funktionen
-- ---------------------------------------------------------------------
drop function if exists public.teacher_set_pin(uuid,text);
-- Neue PIN erzeugen: 8 Ziffern, zufällig, im ganzen Projekt eindeutig. Die PIN wird nur
-- dieses eine Mal zurückgegeben (für die Zugangskarte) und ist danach nicht mehr lesbar.
create or replace function public.teacher_new_pin(p_student uuid)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare pin text; b bytea; tries int := 0;
begin
  if not owns_student(p_student) then raise exception 'not allowed' using errcode = '42501'; end if;
  loop
    b := gen_random_bytes(4);
    pin := lpad(((get_byte(b,0) * 16777216::bigint + get_byte(b,1) * 65536 + get_byte(b,2) * 256 + get_byte(b,3)) % 100000000)::text, 8, '0');
    begin
      insert into student_secrets(student_id, pin_lookup, pin_hash, failed, locked_until)
      values (p_student, _pin_lookup(pin), null, 0, null)
      on conflict (student_id) do update set pin_lookup = excluded.pin_lookup, pin_hash = null, failed = 0, locked_until = null;
      exit;
    exception when unique_violation then
      tries := tries + 1;
      if tries > 20 then raise exception 'Keine freie PIN gefunden'; end if;
    end;
  end loop;
  update students set has_pin = true where id = p_student;
  delete from sessions where student_id = p_student;   -- alte Geräte abmelden
  return json_build_object('pin', pin);
end $$;

-- Unterrichtssprint freigeben: App-Sprints der Klasse zählen für p_minutes Minuten
drop function if exists public.teacher_open_window(uuid, int, boolean);
create or replace function public.teacher_open_window(p_class uuid, p_minutes int default 12)
returns json language plpgsql security definer set search_path = public as $$
declare u timestamptz;
begin
  if not exists (select 1 from classes where id = p_class and teacher = auth.uid()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  u := now() + make_interval(mins => least(greatest(coalesce(p_minutes, 12), 1), 45));
  update classes set window_until = u where id = p_class;
  return json_build_object('until', u);
end $$;

create or replace function public.teacher_close_window(p_class uuid)
returns json language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from classes where id = p_class and teacher = auth.uid()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update classes set window_until = now() where id = p_class and window_until > now();
  return json_build_object('ok', true);
end $$;

-- Demodaten laden: eine Klasse mit Kindern, Sprints und Antworten, erzeugt in der Lehrer-App.
-- Läuft als Funktion, weil Lehrkräfte Antworten (attempts) sonst nicht schreiben dürfen.
create or replace function public.teacher_demo_load(p jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); s jsonb; r jsonb; cid uuid; sid uuid; spr bigint; n_s int := 0; n_r int := 0;
begin
  if uid is null then raise exception 'not allowed' using errcode = '42501'; end if;
  if jsonb_typeof(p->'students') <> 'array' or jsonb_array_length(p->'students') > 40 then
    raise exception 'Demodaten ungültig' using errcode = '22023';
  end if;
  if (select count(*) from classes where teacher = uid and is_demo) >= 6 then
    raise exception 'Zu viele Demo-Klassen. Erst „Demodaten entfernen“.' using errcode = '22023';
  end if;
  insert into classes(teacher, name, is_demo, schedule, paper)
  values (uid, left(coalesce(p->>'name', 'Demo'), 40), true, coalesce(p->'schedule', '[]'::jsonb), coalesce((p->>'paper')::boolean, false)) returning id into cid;
  for s in select * from jsonb_array_elements(p->'students') loop
    insert into students(class_id, code, grp, write_rate, tap_rate, set_id, stage, since, done, diag, has_pin)
    values (cid, left(s->>'code', 12), coalesce(s->>'grp', 'B'), coalesce((s->>'write_rate')::int, 0), coalesce((s->>'tap_rate')::int, 0),
            s->>'set_id', coalesce((s->>'stage')::int, 1), (s->>'since')::date, coalesce(s->'done', '[]'), coalesce(s->'diag', '[]'), false)
    returning id into sid;
    n_s := n_s + 1;
    for r in select * from jsonb_array_elements(coalesce(s->'sprints', '[]'::jsonb)) limit 600 loop
      insert into sprints(student_id, d, set_id, correct, errors, kind, medium, mode, in_class, created_at)
      values (sid, (r->>'d')::date, r->>'s', least(greatest((r->>'c')::int, 0), 600), least(greatest((r->>'e')::int, 0), 300),
              coalesce(r->>'k', 'T'), r->>'m', coalesce(r->>'mode', 'sprint'), coalesce((r->>'ic')::boolean, false),
              ((r->>'d')::date + make_interval(hours => 8, mins => coalesce((r->>'t')::int, 0)))::timestamp at time zone 'Europe/Berlin')
      returning id into spr;
      n_r := n_r + 1;
      if jsonb_typeof(r->'a') = 'array' then
        if coalesce(r->>'mode', 'sprint') in ('sprint', 'ueben') then
          perform _fsrs_update(sid, r->'a', 60000.0 / greatest(_goal(sid, 'app', r->>'s'), 1), (r->>'d')::date);
        end if;
        insert into attempts(sprint_id, student_id, fact, set_id, given, given_t, err, ok, ms, created_at)
        select spr, sid, left(x->>'f', 16), left(x->>'s', 4), (x->>'g')::int, left(x->>'gt', 12),
               case when x->>'e' in ('fakt', 'stelle', 'vorzeichen') and not (x->>'ok')::boolean then x->>'e' end, (x->>'ok')::boolean,
               least(greatest((x->>'ms')::int, 0), 600000),
               ((r->>'d')::date + make_interval(hours => 8, mins => coalesce((r->>'t')::int, 0)))::timestamp at time zone 'Europe/Berlin'
          from (select * from jsonb_array_elements(r->'a') limit 200) t(x);
      end if;
    end loop;
  end loop;
  update students st set since_sprint = coalesce((select max(id) from sprints r where r.student_id = st.id and r.d < st.since), 0) where st.class_id = cid;
  -- Demo-Kinder sind mitten im Training: ihre Module gelten als eingestuft
  update students st set placed = (select jsonb_agg(distinct m) from (
           select left(r.set_id, 1) m from sprints r where r.student_id = st.id and r.mode = 'sprint'
           union select left(st.set_id, 1)) q) where st.class_id = cid;
  return json_build_object('class', cid, 'students', n_s, 'sprints', n_r);
end $$;

-- Alle eigenen Demo-Klassen mit Kindern, Sprints und Antworten löschen
create or replace function public.teacher_demo_clear()
returns json language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from classes where teacher = auth.uid() and is_demo;
  get diagnostics n = row_count;
  return json_build_object('deleted', n);
end $$;

-- Persönliche Ziele (wie goalPaper/goalApp in shared.js)
-- App: OK geht von selbst, Ziel = Tipptempo ÷ 2,5 im 1+1 und 1×1 (APP_DIV in shared.js); andere Sätze mit Faktor (SET_FACTOR in shared.js)
create or replace function public._set_factor(p_set text) returns numeric language sql immutable as $$
  select case p_set when 'G1' then 0.57 when 'G2' then 0.56 when 'G3' then 0.79 when 'G4' then 0.79 when 'G5' then 0.71 when 'G6' then 0.57 when 'G7' then 0.51 when 'R1' then 0.79 when 'R2' then 0.79 when 'R3' then 0.79 when 'R4' then 0.79 when 'T1' then 0.77 when 'T2' then 0.66 when 'T3' then 0.71 when 'T4' then 0.56 when 'T5' then 0.56 when 'T6' then 0.56 when 'B1' then 0.64 when 'B2' then 0.58 when 'B3' then 0.66 when 'B4' then 0.66 when 'D1' then 0.46 when 'D2' then 0.52 when 'D3' then 0.5 when 'D4' then 0.48 when 'Q1' then 0.68 when 'Q2' then 0.68 when 'Q3' then 0.67 when 'Q4' then 0.51 when 'N1' then 0.67 when 'N2' then 0.63 else 1 end
$$;
drop function if exists public._goal(uuid, text);
create or replace function public._goal(p_student uuid, p_medium text, p_set text default null) returns int
language sql stable security definer set search_path = public as $$
  select case
    when p_medium = 'app' then greatest(1, round(_set_factor(coalesce(p_set, s.set_id)) * case
      when s.goal_app > 0 then s.goal_app
      when s.tap_rate > 0 then greatest(10, round(s.tap_rate / 2.5)::int)
      when s.goal_paper > 0 then s.goal_paper
      when s.write_rate > 0 then round(s.write_rate / 2.5)::int
      else 30 end)::int)
    when s.goal_paper > 0 then s.goal_paper
    when s.write_rate > 0 then round(s.write_rate / 2.5)::int
    else 30 end
  from students s where s.id = p_student
$$;

-- Nach jedem zählenden Sprint (Papier oder App im Unterricht) automatisch auswerten:
--   Stufe 1 (Akquisition): 2 Sprints in Folge mit 0 Fehlern, oder
--                          2 Sprints in Folge ≥ Ziel, höchstens 1 Fehler → Stufe 2
--   Stufe 2 (Flüssigkeit): 2 Sprints in Folge ≥ Ziel, höchstens 2 Fehler → Satz fertig, nächster Satz
--   Gezählt wird je Medium (Papier oder App), es reicht eines.
--   Kontrollen (7, 14, 28 Tage nach Satzende): fällige Kontrolle gilt als bestanden, wenn dieser
--   Sprint das Ziel erreicht (≥ Ziel, höchstens 2 Fehler). Höchstens eine Kontrolle pro Satz und Tag.
create or replace function public._advance(p_student uuid, p_sprint bigint)
returns json language plpgsql security definer set search_path = public as $$
declare
  s students; r sprints; ok_stage boolean := false; res text := null; nxt text; mx bigint;
  ids text[] := _set_ids();
  steps int[] := array[7,14,28]; dn jsonb := '[]'::jsonb; x jsonb; n int; passed text[] := '{}';
  hit boolean; today date := local_today();
begin
  select * into s from students where id = p_student for update;
  select * into r from sprints where id = p_sprint and student_id = p_student;
  if s.id is null or r.id is null or r.mode <> 'sprint' or not (r.medium = 'papier' or r.in_class) then return null; end if;
  -- erster zählender Sprint im Modul: keine Einstufung mehr für dieses Modul
  if not coalesce(s.placed ? left(r.set_id, 1), false) then s.placed := coalesce(s.placed, '[]'::jsonb) || to_jsonb(left(r.set_id, 1)); end if;

  -- Kontrollen
  -- Wertungssprints (ohne Unterricht) zählen nur als Kontrolle, wenn es für die Klasse eingeschaltet ist
  hit := (not r.solo or coalesce((select c.solo_checks from classes c where c.id = s.class_id), false)) and r.correct >= coalesce(r.goal, _goal(p_student, r.medium, r.set_id)) and r.errors <= 2;
  for x in select * from jsonb_array_elements(coalesce(s.done, '[]'::jsonb)) loop
    n := coalesce(jsonb_array_length(x->'checks'), 0);
    if hit and n < 3 and (x->>'d')::date + steps[n + 1] <= today
       and not coalesce((x->'checks') @> to_jsonb(today::text), false) then
      x := jsonb_set(x, '{checks}', coalesce(x->'checks', '[]'::jsonb) || to_jsonb(today::text));
      passed := passed || (x->>'set');
    end if;
    dn := dn || jsonb_build_array(x);
  end loop;
  s.done := dn;

  -- Stufe / Satz (nur der aktuelle Satz, nur Sprints nach dem letzten Wechsel)
  if r.set_id = s.set_id then
    select bool_or(ok) into ok_stage from (
      select medium, count(*) = 2 and (
               (s.stage = 1 and bool_and(errors = 0))
               or bool_and(correct >= coalesce(goal, _goal(p_student, medium, s.set_id)) and errors <= case when s.stage = 1 then 1 else 2 end)) ok
        from (select medium, correct, errors, goal, row_number() over (partition by medium order by id desc) rn
                from sprints where student_id = p_student and mode = 'sprint' and set_id = s.set_id
                 and (medium = 'papier' or in_class) and id > s.since_sprint) t
       where rn <= 2 group by medium) q;
    if coalesce(ok_stage, false) then
      select max(id) into mx from sprints where student_id = p_student;
      if s.stage = 1 then
        s.stage := 2; s.since := today; s.since_sprint := mx; res := 'stage';
      else
        nxt := coalesce(ids[array_position(ids, s.set_id) + 1], s.set_id);
        if not exists (select 1 from jsonb_array_elements(s.done) e where e->>'set' = s.set_id) then
          s.done := s.done || jsonb_build_array(jsonb_build_object('set', s.set_id, 'd', today, 'checks', '[]'::jsonb));
        end if;
        if nxt <> s.set_id then s.set_id := nxt; s.stage := 1; s.since := today; res := 'set'; else res := 'fertig'; end if;
        s.since_sprint := mx;
      end if;
    end if;
  end if;

  update students set stage = s.stage, set_id = s.set_id, since = s.since, since_sprint = s.since_sprint, done = s.done, placed = s.placed where id = p_student;
  return json_build_object('advanced', res, 'checks', to_jsonb(passed), 'set_id', s.set_id, 'stage', s.stage,
                           'since', s.since, 'since_sprint', s.since_sprint, 'done', s.done, 'placed', s.placed);
end $$;

-- ---------------------------------------------------------------------
-- FSRS-4.5 (Free Spaced Repetition Scheduler) mit den Standardparametern.
-- Die Parameter sind an Karteikarten-Daten von Erwachsenen angepasst; für
-- Einmaleins-Fakten von Kindern ein Startwert, keine geprüfte Norm.
-- Bewertung je Fakt und Sprint: 1 falsch · 2 richtig, aber langsam · 3 richtig · 4 richtig und schnell
-- Zielerinnerung 90 %: nächster Abstand = Stabilität (in Tagen), höchstens 365.
-- ---------------------------------------------------------------------
create or replace function public._fsrs_w(i int) returns float8 language sql immutable as $$
  select (array[0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474,
                0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755])[i + 1]::float8
$$;
create or replace function public._fsrs_r(t float8, s float8) returns float8 language sql immutable as $$
  select power(1 + 19.0 / 81 * greatest(t, 0) / greatest(s, 0.01), -0.5)
$$;
create or replace function public._fsrs_d0(g int) returns float8 language sql immutable as $$
  select least(10, greatest(1, _fsrs_w(4) - (g - 3) * _fsrs_w(5)))
$$;
create or replace function public._fsrs_nd(d float8, g int) returns float8 language sql immutable as $$
  select least(10, greatest(1, _fsrs_w(7) * _fsrs_d0(4) + (1 - _fsrs_w(7)) * (d - _fsrs_w(6) * (g - 3))))
$$;
create or replace function public._fsrs_ns(s float8, d float8, r float8, g int) returns float8 language sql immutable as $$
  select case when g = 1
    then least(s, _fsrs_w(11) * power(d, -_fsrs_w(12)) * (power(s + 1, _fsrs_w(13)) - 1) * exp(_fsrs_w(14) * (1 - r)))
    else s * (exp(_fsrs_w(8)) * (11 - d) * power(s, -_fsrs_w(9)) * (exp(_fsrs_w(10) * (1 - r)) - 1)
              * case g when 2 then _fsrs_w(15) when 4 then _fsrs_w(16) else 1 end + 1)
  end
$$;
create or replace function public._fsrs_ivl(s float8) returns int language sql immutable as $$
  select least(365, greatest(1, round(s)))::int
$$;

-- Antworten eines Sprints ins Gedächtnis übernehmen (eine Wiederholung je Fakt und Tag).
-- p_target_ms = Zeit pro Aufgabe beim persönlichen App-Ziel (60000 / Ziel).
create or replace function public._fsrs_update(p_student uuid, p_attempts jsonb, p_target_ms float8, p_day date)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if jsonb_typeof(p_attempts) <> 'array' or jsonb_array_length(p_attempts) = 0 then return 0; end if;
  insert into fact_memory as m (student_id, fact, set_id, stability, difficulty, last_review, due, reps, lapses, last_rating)
  select p_student, g.fact, g.set_id, _fsrs_w(g.rating - 1), _fsrs_d0(g.rating), p_day,
         p_day + _fsrs_ivl(_fsrs_w(g.rating - 1)), 1, (g.rating = 1)::int, g.rating
    from (select left(x.f, 16) fact, left(max(coalesce(x.s, '')), 4) set_id,
                 case when not bool_and(coalesce(x.ok, false)) then 1
                      when percentile_cont(0.5) within group (order by x.ms) <= 0.6 * p_target_ms then 4
                      when percentile_cont(0.5) within group (order by x.ms) <= 1.2 * p_target_ms then 3
                      else 2 end rating
            from (select * from jsonb_to_recordset(p_attempts) as t(f text, s text, ok boolean, ms int) limit 400) x
           where x.f is not null and x.ms is not null
           group by left(x.f, 16)) g
  on conflict (student_id, fact) do update set
    stability   = _fsrs_ns(m.stability, m.difficulty, _fsrs_r(excluded.last_review - m.last_review, m.stability), excluded.last_rating),
    difficulty  = _fsrs_nd(m.difficulty, excluded.last_rating),
    due         = excluded.last_review + _fsrs_ivl(_fsrs_ns(m.stability, m.difficulty, _fsrs_r(excluded.last_review - m.last_review, m.stability), excluded.last_rating)),
    last_review = excluded.last_review,
    reps        = m.reps + 1,
    lapses      = m.lapses + (excluded.last_rating = 1)::int,
    last_rating = excluded.last_rating,
    set_id      = excluded.set_id
  where m.last_review < excluded.last_review;
  get diagnostics n = row_count;
  return n;
end $$;

-- Papierwert eintragen (null + null = löschen)
create or replace function public.teacher_paper(
  p_student uuid, p_d date, p_kind text, p_set text, p_correct int, p_errors int)
returns json language plpgsql security definer set search_path = public as $$
declare spr bigint; adv json;
begin
  if not owns_student(p_student) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_correct is null and p_errors is null then
    delete from sprints where student_id = p_student and d = p_d and kind = p_kind and medium = 'papier';
    return json_build_object('ok', true);
  end if;
  insert into sprints(student_id, d, set_id, correct, errors, kind, medium, mode, in_class, goal)
  values (p_student, p_d, p_set, least(greatest(coalesce(p_correct, 0), 0), 600), least(greatest(coalesce(p_errors, 0), 0), 300), p_kind, 'papier', 'sprint', true,
          _goal(p_student, 'papier', p_set))
  on conflict (student_id, d, kind) where medium = 'papier'
  do update set correct = excluded.correct, errors = excluded.errors
  returning id into spr;
  adv := _advance(p_student, spr);
  return json_build_object('ok', true, 'id', spr, 'student', adv);
end $$;

-- Faktenanalyse aus den App-Antworten (Klasse oder einzelnes Kind)
-- e_fakt / e_stelle / e_vz: Fehler nach Art (nur Aufbaumodule, siehe attempts.err)
drop function if exists public.teacher_fact_stats(uuid, uuid, int);
-- security definer mit eigener Prüfung (Klasse gehört der Lehrkraft): spart den Zeilenschutz pro Antwort
create or replace function public.teacher_fact_stats(p_class uuid, p_student uuid default null, p_days int default 60)
returns table(fact text, set_id text, n int, errors int, median_ms int, e_fakt int, e_stelle int, e_vz int)
language sql stable security definer set search_path = public as $$
  select a.fact, a.set_id, count(*)::int, count(*) filter (where not a.ok)::int,
         (percentile_cont(0.5) within group (order by a.ms))::int,
         count(*) filter (where a.err = 'fakt')::int, count(*) filter (where a.err = 'stelle')::int,
         count(*) filter (where a.err = 'vorzeichen')::int
    from attempts a join students s on s.id = a.student_id
   where s.class_id = p_class
     and (p_student is null or a.student_id = p_student)
     and a.created_at > now() - make_interval(days => greatest(p_days, 1))
     and exists (select 1 from classes c where c.id = p_class and c.teacher = auth.uid())
   group by a.fact, a.set_id
$$;

-- ---------------------------------------------------------------------
-- Einstufung (siehe Erweiterung v5)
-- ---------------------------------------------------------------------
-- Ist für das Kind gerade eine Einstufung offen? Dann {module, set, need}, sonst null.
create or replace function public._place_open(p_student uuid)
returns json language plpgsql stable security definer set search_path = public as $$
declare s students; m text; chain boolean;
begin
  select * into s from students where id = p_student;
  if s.id is null or s.stage <> 1 then return null; end if;
  m := left(s.set_id, 1);
  if coalesce(s.placed ? m, false) then return null; end if;
  -- erster Satz des Moduls, oder der letzte Sprint war eine bestandene Einstufung (Kette läuft)
  select coalesce((select r.mode = 'einstufung' and r.skipped from sprints r where r.student_id = p_student
                    and r.mode in ('sprint','einstufung') order by r.id desc limit 1), false) into chain;
  if s.set_id <> m || '1' and not chain then return null; end if;
  return json_build_object('module', m, 'set', s.set_id, 'need', ceil(_goal(p_student, 'app', s.set_id) / 2.0)::int);
end $$;

-- Einstufungssprint starten. Ein offener Versuch für denselben Satz (abgebrochen) zählt als nicht bestanden.
create or replace function public.student_place_start(p_token text)
returns json language plpgsql security definer set search_path = public as $$
declare sid uuid := _sid(p_token); s students; info json; mx bigint;
begin
  if sid is null then return json_build_object('error', 'session'); end if;
  select * into s from students where id = sid for update;
  info := _place_open(sid);
  if info is null then return json_build_object('error', 'closed'); end if;
  if s.place_try_set = s.set_id then
    -- Doppeltipp innerhalb von 10 Sekunden: gleicher Versuch
    if s.place_try_at > now() - interval '10 seconds' then return json_build_object('ok', true, 'place', info); end if;
    select coalesce(max(id), 0) into mx from sprints where student_id = sid;
    update students set placed = placed || to_jsonb(left(set_id, 1)), place_try_set = null, place_try_at = null,
                        since = local_today(), since_sprint = mx where id = sid;
    return json_build_object('error', 'aborted', 'set_id', s.set_id, 'stage', 1);
  end if;
  update students set place_try_set = set_id, place_try_at = now() where id = sid;
  return json_build_object('ok', true, 'place', info);
end $$;

-- Ergebnis eines Einstufungssprints speichern und auswerten
create or replace function public.student_place_save(p_token text, p_set text, p_correct int, p_errors int, p_attempts jsonb default '[]'::jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare
  sid uuid := _sid(p_token); s students; spr bigint; need int; c int; e int; pass boolean; acc boolean; nxt text; ids text[] := _set_ids();
begin
  if sid is null then return json_build_object('error', 'session'); end if;
  select * into s from students where id = sid for update;
  if s.place_try_set is distinct from p_set or s.set_id <> p_set or s.place_try_at < now() - interval '5 minutes' then
    return json_build_object('error', 'no_try');
  end if;
  c := least(greatest(coalesce(p_correct, 0), 0), 600); e := least(greatest(coalesce(p_errors, 0), 0), 300);
  need := ceil(_goal(sid, 'app', p_set) / 2.0)::int;
  acc := e <= floor(0.05 * (c + e));
  pass := acc and c >= need;
  insert into sprints(student_id, set_id, correct, errors, kind, medium, mode, in_class, skipped)
  values (sid, p_set, c, e, 'T', 'app', 'einstufung', false, pass) returning id into spr;
  if jsonb_typeof(p_attempts) = 'array' then
    insert into attempts(sprint_id, student_id, fact, set_id, given, given_t, ok, ms)
    select spr, sid, left(x.f, 16), left(coalesce(x.s, p_set), 4), x.g, left(x.gt, 12), coalesce(x.ok, false),
           least(greatest(coalesce(x.ms, 0), 0), 600000)
      from (select * from jsonb_to_recordset(p_attempts) as t(f text, s text, g int, gt text, ok boolean, ms int) limit 200) x
     where x.f is not null;
    perform _fsrs_update(sid, p_attempts, 60000.0 / greatest(_goal(sid, 'app', p_set), 1), local_today());
  end if;
  nxt := ids[array_position(ids, p_set) + 1];
  if pass and nxt is not null then
    -- übersprungen: weiter mit dem nächsten Satz (auch ins nächste Modul, dort geht die Einstufung weiter)
    update students set set_id = nxt, stage = 1, since = local_today(), since_sprint = spr,
                        place_try_set = null, place_try_at = null where id = sid;
    return json_build_object('ok', true, 'pass', true, 'need', need, 'set_id', nxt, 'stage', 1, 'place', _place_open(sid));
  end if;
  -- hier beginnt das Kind; genau genug, aber zu langsam: gleich Flüssigkeit (beim letzten Satz auch nach Bestehen)
  update students set stage = case when acc then 2 else 1 end, since = local_today(), since_sprint = spr,
                      placed = placed || to_jsonb(left(p_set, 1)), place_try_set = null, place_try_at = null where id = sid;
  return json_build_object('ok', true, 'pass', pass, 'need', need, 'set_id', p_set, 'stage', case when acc then 2 else 1 end, 'place', null);
end $$;

-- ---------------------------------------------------------------------
-- Erinnerungen (Web-Push): täglich zur eingestellten Zeit, nur wer heute noch nicht geübt hat.
-- Push-Adressen der Geräte liegen in push_subs (kein direkter Zugriff, nur über Funktionen).
-- Der Absender (GitHub Actions, app/scripts/send-reminders.mjs) holt die fälligen Geräte mit
-- reminder_targets(geheimwort). Das Geheimwort steht in push_config und wird beim ersten Ausführen erzeugt.
-- ---------------------------------------------------------------------
alter table public.classes add column if not exists reminders boolean not null default true;
alter table public.classes add column if not exists reminder_time time not null default '16:30';
alter table public.classes add column if not exists reminder_weekend boolean not null default false;
alter table public.classes drop constraint if exists classes_reminder_time_check;
alter table public.classes add constraint classes_reminder_time_check check (reminder_time between '06:00' and '21:00');
alter table public.students add column if not exists reminded_on date;

create table if not exists public.push_subs (
  endpoint   text primary key check (length(endpoint) <= 1000 and endpoint like 'https://%'),
  student_id uuid not null references public.students(id) on delete cascade,
  p256dh     text not null check (length(p256dh) <= 200),
  auth       text not null check (length(auth) <= 100),
  created_at timestamptz not null default now(),
  last_sent  timestamptz,
  fails      int not null default 0
);
create index if not exists push_subs_student on public.push_subs(student_id);
create table if not exists public.push_config (
  id            int primary key default 1 check (id = 1),
  sender_secret text not null default encode(extensions.gen_random_bytes(24), 'hex')
);
insert into public.push_config(id) values (1) on conflict (id) do nothing;
alter table public.push_subs   enable row level security;
alter table public.push_config enable row level security;

-- Gerät für Erinnerungen anmelden (oder einem anderen Kind zuordnen, wenn das Gerät wechselt); höchstens 5 Geräte pro Kind
create or replace function public.student_push_save(p_token text, p_endpoint text, p_p256dh text, p_auth text)
returns json language plpgsql security definer set search_path = public as $$
declare sid uuid := _sid(p_token);
begin
  if sid is null then return json_build_object('error', 'session'); end if;
  if p_endpoint is null or p_endpoint !~ '^https://' or length(p_endpoint) > 1000
     or coalesce(length(p_p256dh), 0) not between 20 and 200 or coalesce(length(p_auth), 0) not between 8 and 100 then
    return json_build_object('error', 'invalid');
  end if;
  insert into push_subs(endpoint, student_id, p256dh, auth) values (p_endpoint, sid, p_p256dh, p_auth)
  on conflict (endpoint) do update set student_id = excluded.student_id, p256dh = excluded.p256dh, auth = excluded.auth, fails = 0;
  delete from push_subs where student_id = sid and endpoint not in
    (select endpoint from push_subs where student_id = sid order by created_at desc limit 5);
  return json_build_object('ok', true);
end $$;

create or replace function public.student_push_delete(p_token text, p_endpoint text)
returns json language plpgsql security definer set search_path = public as $$
declare sid uuid := _sid(p_token);
begin
  if sid is null then return json_build_object('error', 'session'); end if;
  delete from push_subs where student_id = sid and endpoint = p_endpoint;
  return json_build_object('ok', true);
end $$;

-- Fällige Geräte: Klasse mit Erinnerung, Wochentag passt, Uhrzeit erreicht (bis 3 Stunden danach),
-- heute noch nicht erinnert, heute noch nichts geübt (außer Tipptest). Markiert die Kinder als erinnert.
create or replace function public.reminder_targets(p_secret text, p_now timestamptz default now())
returns json language plpgsql security definer set search_path = public as $$
declare loc timestamp := p_now at time zone 'Europe/Berlin'; dd date := loc::date; tt time := loc::time;
        dow int := extract(isodow from loc)::int; r json;
begin
  if p_secret is null or p_secret is distinct from (select sender_secret from push_config where id = 1) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  with due as (
    select s.id from students s join classes c on c.id = s.class_id
     where c.reminders and (c.reminder_weekend or dow <= 5)
       and tt >= c.reminder_time and tt - c.reminder_time < interval '3 hours'   -- Abstand statt Endzeit (kein Überlauf über Mitternacht)
       and (s.reminded_on is null or s.reminded_on < dd)
       and exists (select 1 from push_subs p where p.student_id = s.id)
       and not exists (select 1 from sprints x where x.student_id = s.id and x.d = dd and x.mode <> 'tipp')
     for update of s skip locked
  ), upd as (
    update students st set reminded_on = dd where st.id in (select id from due) returning st.id
  )
  select coalesce(json_agg(json_build_object('endpoint', p.endpoint, 'p256dh', p.p256dh, 'auth', p.auth)), '[]'::json) into r
    from push_subs p where p.student_id in (select id from upd);
  return r;
end $$;

-- Ergebnis des Versands: 404/410 = Gerät abgemeldet (löschen), andere Fehler zählen (ab 5 löschen)
create or replace function public.reminder_result(p_secret text, p_endpoint text, p_status int)
returns json language plpgsql security definer set search_path = public as $$
begin
  if p_secret is null or p_secret is distinct from (select sender_secret from push_config where id = 1) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_status in (404, 410) then delete from push_subs where endpoint = p_endpoint;
  elsif p_status >= 400 then
    update push_subs set fails = fails + 1 where endpoint = p_endpoint;
    delete from push_subs where endpoint = p_endpoint and fails >= 5;
  else update push_subs set last_sent = now(), fails = 0 where endpoint = p_endpoint;
  end if;
  return json_build_object('ok', true);
end $$;

-- Für die Lehrkraft: Geheimwort für den Absender und wie viele Kinder der Klasse ein Gerät angemeldet haben
create or replace function public.teacher_reminder_info(p_class uuid)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from classes where id = p_class and teacher = auth.uid()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return json_build_object(
    'secret', (select sender_secret from push_config where id = 1),
    'students', (select count(distinct p.student_id) from push_subs p join students s on s.id = p.student_id where s.class_id = p_class));
end $$;

-- Lehrer-App: alles für den Start in einer einzigen Anfrage (statt Klassen, Kinder, Seiten zu 1000 Zeilen
-- und eine Anfrage je Kind nacheinander). Von den Einträgen (ohne „Üben ohne Zeit“, höchstens 400 Tage)
-- kommen nur die, die die Übersichten brauchen:
--   die letzten p_days Tage, alles zum aktuellen Satz (seit since bzw. since_sprint), alle Papierwerte, Tipptests und
--   Einstufungen und je Kind die letzten 10 App-Unterrichtssprints.
-- Den ganzen Verlauf eines Kindes lädt die App nach, wenn es angesehen wird (Diagramm, Liste).
-- „last“: neuester Eintrag je Kind gleich welcher Art (auch Üben), für „Zuletzt aktiv“.
create index if not exists sprints_student_d_nu on public.sprints(student_id, d) where mode <> 'ueben';
create or replace function public.teacher_load(p_class uuid default null, p_days int default 70)
returns json language plpgsql stable security definer set search_path = public as $$
declare v_cls uuid; v_ids uuid[]; v_from date := local_today() - 400; v_recent date := local_today() - greatest(coalesce(p_days, 70), 1);
begin
  if auth.uid() is null then raise exception 'not allowed' using errcode = '42501'; end if;
  select id into v_cls from classes where teacher = auth.uid() and id = p_class;
  if v_cls is null then select id into v_cls from classes where teacher = auth.uid() order by created_at limit 1; end if;
  -- Kinder als Liste: so liest Postgres die Einträge über den Index statt die ganze Tabelle
  v_ids := array(select id from students where class_id = v_cls);
  return json_build_object(
    'classes', coalesce((select json_agg(c order by c.created_at) from classes c where c.teacher = auth.uid()), '[]'),
    'cls', v_cls,
    'students', coalesce((select json_agg(s order by s.code) from students s where s.class_id = v_cls), '[]'),
    'sprints', coalesce((
      select json_agg(json_build_object('id', x.id, 'student_id', x.student_id, 'd', x.d, 'set_id', x.set_id, 'correct', x.correct,
               'errors', x.errors, 'kind', x.kind, 'medium', x.medium, 'mode', x.mode, 'in_class', x.in_class, 'solo', x.solo,
               'skipped', x.skipped, 'goal', x.goal, 'created_at', x.created_at) order by x.d, x.created_at)
        from (select r.*, s.since, s.since_sprint, s.set_id as cur_set,
                     row_number() over (partition by r.student_id, (r.medium = 'app' and r.mode = 'sprint' and r.in_class)
                                        order by r.d desc, r.created_at desc) as rn
                from sprints r join students s on s.id = r.student_id
               where r.student_id = any(v_ids) and r.mode <> 'ueben' and r.d >= v_from) x
       where x.d >= v_recent or x.d >= x.since or (x.set_id = x.cur_set and x.id > coalesce(x.since_sprint, 0)) or x.medium = 'papier' or x.mode in ('tipp', 'einstufung')
          or (x.medium = 'app' and x.mode = 'sprint' and x.in_class and x.rn <= 10)), '[]'),
    'last', coalesce((
      select json_agg(json_build_object('student_id', l.student_id, 'd', l.d, 'created_at', l.created_at, 'medium', l.medium,
               'mode', l.mode, 'kind', l.kind, 'in_class', l.in_class, 'solo', l.solo))
        from students s
        cross join lateral (select r.* from sprints r where r.student_id = s.id
                             -- wie in der App: am selben Tag zählt ein App-Eintrag (mit Uhrzeit) vor dem Papierwert
                             order by r.d desc, (r.medium = 'app') desc, r.created_at desc limit 1) l
       where s.class_id = v_cls), '[]'));
end $$;

-- ---------------------------------------------------------------------
-- Rechte
-- ---------------------------------------------------------------------
revoke all on function public._sid(text) from public, anon, authenticated;
revoke all on function public.class_window_open(uuid, interval) from public, anon, authenticated;
revoke all on function public.owns_student(uuid) from public, anon;
revoke all on function public.my_student_ids() from public, anon;
grant execute on function public.my_student_ids() to authenticated;
grant execute on function public.owns_student(uuid) to authenticated;

revoke all on function public.student_login_pin(text) from public;
revoke all on function public._pin_lookup(text) from public, anon, authenticated;
revoke all on function public._client_ip() from public, anon, authenticated;
revoke all on function public.student_state(text) from public;
revoke all on function public.student_save(text,text,text,int,int,jsonb,bigint) from public;
revoke all on function public.student_solo_start(text) from public;
revoke all on function public._solo_info(uuid) from public, anon, authenticated;
revoke all on function public._place_open(uuid) from public, anon, authenticated;
revoke all on function public.student_place_start(text) from public;
revoke all on function public.student_place_save(text,text,int,int,jsonb) from public;
revoke all on function public.student_logout(text) from public;
grant execute on function public.student_login_pin(text) to anon, authenticated;
grant execute on function public.student_state(text) to anon, authenticated;
grant execute on function public.student_save(text,text,text,int,int,jsonb,bigint) to anon, authenticated;
grant execute on function public.student_solo_start(text) to anon, authenticated;
grant execute on function public.student_place_start(text) to anon, authenticated;
grant execute on function public.student_place_save(text,text,int,int,jsonb) to anon, authenticated;
grant execute on function public.student_logout(text) to anon, authenticated;

revoke all on function public.teacher_new_pin(uuid) from public, anon;
revoke all on function public.teacher_paper(uuid,date,text,text,int,int) from public, anon;
revoke all on function public.teacher_fact_stats(uuid,uuid,int) from public, anon;
revoke all on function public.teacher_open_window(uuid,int) from public, anon;
revoke all on function public.teacher_close_window(uuid) from public, anon;
revoke all on function public.teacher_demo_load(jsonb) from public, anon;
revoke all on function public.teacher_demo_clear() from public, anon;
revoke all on function public._advance(uuid,bigint) from public, anon, authenticated;
revoke all on function public._goal(uuid,text,text) from public, anon, authenticated;
revoke all on function public._tap_due(uuid) from public, anon, authenticated;
revoke all on function public._fsrs_update(uuid,jsonb,float8,date) from public, anon, authenticated;
grant execute on function public.teacher_new_pin(uuid) to authenticated;
grant execute on function public.teacher_paper(uuid,date,text,text,int,int) to authenticated;
grant execute on function public.teacher_fact_stats(uuid,uuid,int) to authenticated;
grant execute on function public.teacher_open_window(uuid,int) to authenticated;
grant execute on function public.teacher_close_window(uuid) to authenticated;
grant execute on function public.teacher_demo_load(jsonb) to authenticated;
grant execute on function public.teacher_demo_clear() to authenticated;

-- Anonyme Nutzer brauchen keinen Tabellenzugriff
revoke all on public.classes, public.students, public.student_secrets, public.sessions, public.sprints, public.attempts, public.app_secret, public.login_failures from anon;
revoke all on public.student_secrets, public.sessions, public.app_secret, public.login_failures from authenticated;
revoke all on public.solo_tickets from anon, authenticated;
revoke all on public.push_subs, public.push_config from anon, authenticated;
revoke all on function public.student_push_save(text,text,text,text) from public;
revoke all on function public.student_push_delete(text,text) from public;
grant execute on function public.student_push_save(text,text,text,text) to anon, authenticated;
grant execute on function public.student_push_delete(text,text) to anon, authenticated;
revoke all on function public.reminder_targets(text,timestamptz) from public;
revoke all on function public.reminder_result(text,text,int) from public;
grant execute on function public.reminder_targets(text,timestamptz) to anon;
grant execute on function public.reminder_result(text,text,int) to anon;
revoke all on function public.teacher_reminder_info(uuid) from public, anon;
grant execute on function public.teacher_reminder_info(uuid) to authenticated;
revoke all on function public.teacher_load(uuid,int) from public, anon;
grant execute on function public.teacher_load(uuid,int) to authenticated;
revoke all on public.fact_memory from anon;
grant select on public.fact_memory to authenticated;
grant select, insert, update, delete on public.classes, public.students, public.sprints to authenticated;
grant select, delete on public.attempts to authenticated;
grant usage on all sequences in schema public to authenticated;

-- Supabase-API (PostgREST) sofort über neue Funktionen und Spalten informieren
notify pgrst, 'reload schema';
