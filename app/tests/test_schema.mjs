import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'fs';
// Feste Tageszeit für zeitabhängige Prüfungen (Wertungssprints: 3-Stunden-Abstand und „heute“ in Berlin).
// Läuft der Test nachts oder früh morgens (GitHub rechnet in UTC), wird die Uhr auf 12:00 Berlin desselben Tages
// gestellt. Die eingebettete Datenbank (PGlite) liest die Uhr über Date.now.
{ const berlin = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
  const h = +berlin.find(p => p.type === 'hour').value, m = +berlin.find(p => p.type === 'minute').value;
  if (h < 9 || h >= 20) { const off = ((12 - h) * 60 - m) * 60e3, realNow = Date.now; Date.now = () => realNow() + off; console.log('Info: Uhr für den Test auf 12:00 Berlin gestellt'); } }
const db = new PGlite({ extensions: { pgcrypto } });
const T1='11111111-1111-1111-1111-111111111111', T2='22222222-2222-2222-2222-222222222222';
await db.exec(`
create schema auth; create schema extensions;
create table auth.users(id uuid primary key);
insert into auth.users values ('${T1}'),('${T2}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
create role anon nologin; create role authenticated nologin;
grant usage on schema public, extensions, auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
`);
const SCHEMA=fs.readFileSync(new URL('../supabase/schema.sql', import.meta.url),'utf8');
await db.exec(SCHEMA);
await db.exec(SCHEMA); // zweimal: Skript muss für bestehende Installationen wiederholbar sein
const as = async (role, uid, sql, params=[]) => {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub','${uid||''}',false); set role ${role};`);
  try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role'); }
};
const ok=(c,m)=>{console.log((c?'OK  ':'FAIL'),m); if(!c) process.exitCode=1};
// teacher 1 creates class + students
const [cls] = await as('authenticated',T1,`insert into classes(name) values ('5a') returning *`);
ok(/^[A-Z2-9]{6}$/.test(cls.join_code),'join code '+cls.join_code);
const st = await as('authenticated',T1,`insert into students(class_id,code,write_rate) values ($1,'01',90),($1,'02',80) returning id,code`,[cls.id]);
ok(st.length===2,'students inserted');
// teacher 2 cannot see
ok((await as('authenticated',T2,`select * from students`)).length===0,'teacher2 sees no students');
let e=null; try{ await as('authenticated',T2,`insert into students(class_id,code) values ($1,'x')`,[cls.id]) }catch(x){e=x}
ok(!!e,'teacher2 cannot insert into foreign class');
e=null; try{ await as('authenticated',T2,`select teacher_new_pin($1)`,[st[0].id]) }catch(x){e=x}
ok(!!e,'teacher2 cannot set pin');
// anon cannot read tables
e=null; try{ await as('anon',null,`select * from students`) }catch(x){e=x}
ok(!!e,'anon blocked from students table');
// neue PIN: 8 Ziffern, vom Server erzeugt
const pin1=(await as('authenticated',T1,`select teacher_new_pin($1) j`,[st[0].id]))[0].j.pin;
ok(/^\d{8}$/.test(pin1),'PIN hat 8 Ziffern: '+pin1);
ok((await as('authenticated',T1,`select has_pin from students where id=$1`,[st[0].id]))[0].has_pin===true,'has_pin set');
for (const t of ['student_secrets','app_secret','login_failures']) {
  e=null; try{ await as('authenticated',T1,`select * from ${t}`) }catch(x){e=x}
  ok(!!e,'teacher cannot read '+t);
  e=null; try{ await as('anon',null,`select * from ${t}`) }catch(x){e=x}
  ok(!!e,'anon cannot read '+t);
}
const raw=(await db.query(`select pin_lookup, pin_hash from student_secrets where student_id=$1`,[st[0].id])).rows[0];
ok(/^[0-9a-f]{64}$/.test(raw.pin_lookup)&&!raw.pin_lookup.includes(pin1)&&raw.pin_hash===null,'PIN nur als HMAC gespeichert');
// Login nur mit PIN
const setIp = async ip => db.exec(`select set_config('request.headers','${JSON.stringify({'x-forwarded-for':ip+', 10.0.0.1'})}',false)`);
await setIp('203.0.113.5');
const login = async pin => (await as('anon',null,`select student_login_pin($1) j`,[pin]))[0].j;
const wrong = pin1==='00000000'?'00000001':'00000000';
let r=await login(wrong);
ok(r.error==='login_failed','falsche PIN abgelehnt');
ok((await login('1234')).error==='format','zu kurze PIN: Formatfehler, zählt nicht');
r=await login(pin1.slice(0,4)+' '+pin1.slice(4));
ok(!!r.token,'Login nur mit PIN (Leerzeichen erlaubt)');
const tok=r.token;
// zweites Kind: andere PIN, Eindeutigkeit
const pin2=(await as('authenticated',T1,`select teacher_new_pin($1) j`,[st[1].id]))[0].j.pin;
ok(pin2!==pin1,'PINs verschieden');
ok((await db.query(`select count(distinct pin_lookup)::int n, count(*)::int m from student_secrets`)).rows[0].n===2,'pin_lookup eindeutig');
e=null; try{ await db.exec(`update student_secrets set pin_lookup=(select pin_lookup from student_secrets where student_id='${st[0].id}') where student_id='${st[1].id}'`) }catch(x){e=x}
ok(!!e,'gleiche PIN für zwei Kinder unmöglich (Unique-Index)');
let s=(await as('anon',null,`select student_state($1) j`,[tok]))[0].j;
ok(s.code==='01'&&s.set==='A1'&&s.write_rate===90,'state '+JSON.stringify(s).slice(0,90));
r=(await as('anon',null,`select student_save($1,'sprint','A1',31,2,$2::jsonb) j`,[tok,JSON.stringify([{f:'3 + 4',s:'A4',g:7,ok:true,ms:1200},{f:'8 · 7',s:'M7',g:54,ok:false,ms:4100}])]))[0].j;
ok(r.ok,'save sprint');
await as('anon',null,`select student_save($1,'tipp','A1',140,0,'[]'::jsonb) j`,[tok]);
s=(await as('anon',null,`select student_state($1) j`,[tok]))[0].j;
ok(s.tap_rate===140&&s.recent.length===1,'tipp saved, recent 1');
ok((await as('anon',null,`select student_state('bad') j`))[0].j.error==='session','bad token');
// teacher sees app sprint + attempts + stats
ok((await as('authenticated',T1,`select * from sprints`)).length===2,'teacher sees 2 sprints');
const fs1=await as('authenticated',T1,`select * from teacher_fact_stats($1)`,[cls.id]);
ok(fs1.length===2,'fact stats '+JSON.stringify(fs1));
ok((await as('authenticated',T2,`select * from teacher_fact_stats($1)`,[cls.id])).length===0,'teacher2 no stats');
// Zeilenschutz (schnelle Fassung über my_student_ids): fremde Lehrkraft sieht und ändert nichts
ok((await as('authenticated',T2,`select * from sprints`)).length===0&&(await as('authenticated',T2,`select * from attempts`)).length===0,'teacher2 sieht keine Sprints und Antworten');
ok((await as('authenticated',T2,`select * from teacher_fact_stats($1,$2)`,[cls.id,st[0].id])).length===0,'teacher2: keine Statistik für ein fremdes Kind');
{ let e2=null; try{ await as('authenticated',T2,`insert into sprints(student_id,set_id,correct,errors,kind,medium,mode) values ($1,'A1',1,0,'T','papier','sprint')`,[st[0].id]) }catch(x){e2=x} ok(!!e2,'teacher2 kann keine Sprints für fremde Kinder anlegen');
  const del=await as('authenticated',T2,`delete from sprints returning id`); ok(del.length===0,'teacher2 kann keine fremden Sprints löschen');
  let e3=null; try{ await as('anon',null,`select * from my_student_ids()`) }catch(x){e3=x} ok(!!e3,'anon darf my_student_ids nicht aufrufen'); }
// paper upsert + delete
await as('authenticated',T1,`select teacher_paper($1,'2026-11-25','T','A1',30,1)`,[st[0].id]);
await as('authenticated',T1,`select teacher_paper($1,'2026-11-25','T','A1',33,0)`,[st[0].id]);
let p=await as('authenticated',T1,`select correct from sprints where medium='papier'`);
ok(p.length===1&&p[0].correct===33,'paper upsert');
await as('authenticated',T1,`select teacher_paper($1,'2026-11-25','T','A1',null,null)`,[st[0].id]);
ok((await as('authenticated',T1,`select * from sprints where medium='papier'`)).length===0,'paper delete');
// Bremse pro Anschluss: 30 Fehlversuche in 10 Minuten
const bad = n => { let x; do { x=String(Math.floor(Math.random()*1e8)).padStart(8,'0'); } while (x===pin1||x===pin2); return x; };
for(let i=0;i<28;i++) await login(bad()); // + 1 Fehlversuch von oben = 29
ok(!!(await login(pin1)).token,'nach 29 Fehlversuchen noch frei');
await login(bad());
ok((await login(pin1)).error==='locked','Anschluss nach 30 Fehlversuchen in 10 min gesperrt');
await setIp('198.51.100.7');
ok(!!(await login(pin1)).token,'anderer Anschluss nicht betroffen');
await db.exec(`update login_failures set at = now() - interval '11 minutes'`);
await setIp('203.0.113.5');
ok(!!(await login(pin1)).token,'nach 10 Minuten wieder frei');
// Tageslimit pro Anschluss (200) und gesamt (2000)
await db.exec(`insert into login_failures(ip, at) select '203.0.113.5', now() - interval '2 hours' from generate_series(1,200)`);
ok((await login(pin1)).error==='locked','Tageslimit pro Anschluss (200)');
await setIp('192.0.2.44');
ok(!!(await login(pin1)).token,'andere Anschlüsse am selben Tag frei');
await db.exec(`insert into login_failures(ip, at) select 'x'||g, now() - interval '3 hours' from generate_series(1,2000) g`);
ok((await login(pin1)).error==='locked','Gesamtlimit (2000 am Tag) sperrt alle');
await db.exec(`update login_failures set at = now() - interval '25 hours'`);
ok(!!(await login(pin1)).token,'nach einem Tag wieder frei, alte Einträge gelöscht');
ok((await db.query(`select count(*)::int n from login_failures`)).rows[0].n===0,'alte Fehlversuche aufgeräumt');
// neue PIN: alte gilt nicht mehr, Sitzungen beendet
const pin1b=(await as('authenticated',T1,`select teacher_new_pin($1) j`,[st[0].id]))[0].j.pin;
ok((await as('anon',null,`select student_state($1) j`,[tok]))[0].j.error==='session','old session invalid after pin reset');
ok((await login(pin1)).error==='login_failed'||pin1b===pin1,'alte PIN gilt nicht mehr');
r=await login(pin1b);
ok(!!r.token,'login after reset');
// teacher update student set
await as('authenticated',T1,`update students set set_id='M4', stage=2 where id=$1`,[st[0].id]);
for (const f of [`_sid($1)`, `_pin_lookup('12345678')`, `_client_ip()`]) {
  e=null; try{ await as('anon',null,`select ${f}`, f.includes('$1')?[r.token]:[]) }catch(x){e=x}
  ok(!!e,'anon cannot call '+f.split('(')[0]);
}
e=null; try{ await as('anon',null,`select teacher_new_pin($1)`,[st[0].id]) }catch(x){e=x}
ok(!!e,'anon cannot call teacher_new_pin');
ok((await db.query(`select count(*)::int n from pg_proc where proname in ('student_login','teacher_set_pin')`)).rows[0].n===0,'alte Funktionen entfernt');

// ---- Unterrichtsfenster ----
const tok2=r.token;
let sv=(await as('anon',null,`select student_save($1,'sprint','M4',20,1,'[]'::jsonb) j`,[tok2]))[0].j;
ok(sv.ok&&sv.in_class===false,'ohne Freigabe: Übung');
ok((await as('anon',null,`select student_state($1) j`,[tok2]))[0].j.window_open===false,'window_open false');
e=null; try{ await as('authenticated',T2,`select teacher_open_window($1)`,[cls.id]) }catch(x){e=x}
ok(!!e,'teacher2 kann nicht freigeben');
const w=(await as('authenticated',T1,`select teacher_open_window($1,12) j`,[cls.id]))[0].j;
ok(!!w.until,'Freigabe bis '+w.until);
ok((await as('anon',null,`select student_state($1) j`,[tok2]))[0].j.window_open===true,'window_open true');
sv=(await as('anon',null,`select student_save($1,'sprint','M4',25,0,'[]'::jsonb) j`,[tok2]))[0].j;
ok(sv.in_class===true,'Sprint während Freigabe zählt');
sv=(await as('anon',null,`select student_save($1,'ueben','M4',25,0,'[]'::jsonb) j`,[tok2]))[0].j;
ok(sv.in_class===false,'Üben zählt nie');
await as('authenticated',T1,`select teacher_close_window($1)`,[cls.id]);
sv=(await as('anon',null,`select student_save($1,'sprint','M4',25,0,'[]'::jsonb) j`,[tok2]))[0].j;
ok(sv.in_class===true,'Nachlauf 3 Minuten nach Beenden');
await db.exec(`update classes set window_until = now() - interval '4 minutes'`);
sv=(await as('anon',null,`select student_save($1,'sprint','M4',25,0,'[]'::jsonb) j`,[tok2]))[0].j;
ok(sv.in_class===false,'nach Nachlauf: Übung');
// Stundenplan: jetzt (deutsche Zeit) liegt im Fenster
await as('authenticated',T1,`update classes set schedule = jsonb_build_array(jsonb_build_object('dow', extract(isodow from now() at time zone 'Europe/Berlin')::int, 'start', to_char((now() at time zone 'Europe/Berlin') - interval '5 minutes','HH24:MI'), 'min', 15)) where id=$1`,[cls.id]);
ok((await as('anon',null,`select student_state($1) j`,[tok2]))[0].j.window_open===true,'Stundenplan-Fenster offen');
sv=(await as('anon',null,`select student_save($1,'sprint','M4',25,0,'[]'::jsonb) j`,[tok2]))[0].j;
ok(sv.in_class===true,'Sprint im Stundenplan-Fenster zählt');
await as('authenticated',T1,`update classes set schedule = jsonb_build_array(jsonb_build_object('dow', (extract(isodow from now() at time zone 'Europe/Berlin')::int % 7) + 1, 'start', '07:50', 'min', 15)) where id=$1`,[cls.id]);
ok((await as('anon',null,`select student_state($1) j`,[tok2]))[0].j.window_open===false,'anderer Wochentag: zu');
await as('authenticated',T1,`update classes set schedule = '[{"dow":"x","start":"25:99","min":"viel"}, 7]'::jsonb where id=$1`,[cls.id]);
sv=(await as('anon',null,`select student_save($1,'sprint','M4',25,0,'[]'::jsonb) j`,[tok2]))[0].j;
ok(sv.ok&&sv.in_class===false,'kaputter Stundenplan bricht nichts');
await as('authenticated',T1,`select teacher_paper($1,'2026-11-20','K','M4',30,0)`,[st[0].id]);
ok((await as('authenticated',T1,`select in_class from sprints where medium='papier'`))[0].in_class===true,'Papier zählt immer');
// delete class cascades
await as('authenticated',T1,`delete from classes where id=$1`,[cls.id]);
ok((await db.query(`select count(*)::int n from sprints`)).rows[0].n===0,'cascade delete');

// ---- Automatischer Stufen-/Satzwechsel und Kontrollen ----
{
  const [k] = await as('authenticated',T1,`insert into classes(name) values ('auto') returning *`);
  const [a] = await as('authenticated',T1,`insert into students(class_id,code,write_rate,tap_rate) values ($1,'AU',90,75) returning *`,[k.id]);
  const paper = async (d, c, e) => (await as('authenticated',T1,`select teacher_paper($1,$2,'T',(select set_id from students where id=$1),$3,$4) j`,[a.id,d,c,e]))[0].j;
  const stu = async () => (await as('authenticated',T1,`select set_id, stage, since, since_sprint, done from students where id=$1`,[a.id]))[0];
  // Ziel Papier = 90 / 2,5 = 36, Ziel App = 75 / 2,5 = 30
  let j = await paper('2026-11-02', 20, 0);
  ok(j.student.advanced === null && (await stu()).stage === 1, 'Akquisition: 1× fehlerfrei reicht nicht');
  j = await paper('2026-11-03', 22, 1);
  ok(j.student.advanced === null, 'Fehler unterbricht die Serie');
  j = await paper('2026-11-04', 24, 0);
  ok(j.student.advanced === null, 'erst 1× fehlerfrei nach dem Fehler');
  j = await paper('2026-11-05', 25, 0);
  let st = await stu();
  ok(j.student.advanced === 'stage' && st.stage === 2 && st.set_id === 'A1', 'automatisch weiter zu Flüssigkeit nach 2× fehlerfrei');
  j = await paper('2026-11-06', 40, 1);
  ok(j.student.advanced === null, 'Flüssigkeit: Sprints vor dem Wechsel zählen nicht, 1× Ziel reicht nicht');
  j = await paper('2026-11-09', 30, 0);
  ok(j.student.advanced === null, 'unter Ziel unterbricht');
  j = await paper('2026-11-10', 37, 3);
  ok(j.student.advanced === null, 'mehr als 2 Fehler zählt nicht');
  j = await paper('2026-11-11', 36, 2);
  j = await paper('2026-11-12', 38, 0);
  st = await stu();
  ok(j.student.advanced === 'set' && st.set_id === 'A2' && st.stage === 1 && st.done.length === 1 && st.done[0].set === 'A1', 'automatisch Satz A1 fertig, weiter mit A2');
  // Papierwert korrigieren (gleicher Tag) löst nichts doppelt aus
  j = await paper('2026-11-12', 39, 0);
  ok(j.student.advanced === null && (await stu()).set_id === 'A2', 'Korrektur eines alten Werts zählt nicht für den neuen Satz');
  // App im Unterricht zählt, zu Hause nicht
  const pinA = (await as('authenticated',T1,`select teacher_new_pin($1) j`,[a.id]))[0].j.pin;
  const tokA = (await as('anon',null,`select student_login_pin($1) j`,[pinA]))[0].j.token;
  const appSave = async (c, e) => (await as('anon',null,`select student_save($1,'sprint','A2',$2,$3,'[]'::jsonb) j`,[tokA,c,e]))[0].j;
  await as('authenticated',T1,`select teacher_close_window($1)`,[k.id]);
  await db.exec(`update classes set window_until = null, schedule = '[]' where id = '${k.id}'`);
  await appSave(20, 0); j = await appSave(21, 0);
  ok(j.in_class === false && !j.student && (await stu()).stage === 1, 'Übung zu Hause löst keinen Wechsel aus');
  await as('authenticated',T1,`select teacher_open_window($1,12)`,[k.id]);
  await appSave(20, 0); j = await appSave(22, 0);
  ok(j.in_class && j.student.advanced === 'stage' && (await stu()).stage === 2, 'App im Unterricht: automatisch weiter zu Flüssigkeit');
  await appSave(31, 1); j = await appSave(30, 2);
  ok(j.student.advanced === 'set' && (await stu()).set_id === 'A3', 'App im Unterricht: 2× App-Ziel (30) → nächster Satz');
  // Kontrollen: fällig nach 7 Tagen; Sprint mit Zielwert = bestanden
  await db.exec(`update students set done = '[{"set":"A1","d":"${addDaysSql(-7)}","checks":[]},{"set":"A2","d":"${addDaysSql(-2)}","checks":[]}]' where id = '${a.id}'`);
  j = await appSave(25, 0);
  ok(j.student.checks.length === 0, 'Kontrolle fällig, Sprint unter Ziel: nicht bestanden (bleibt fällig)');
  j = await appSave(33, 1);
  st = await stu();
  ok(JSON.stringify(j.student.checks) === '["A1"]' && st.done[0].checks.length === 1 && st.done[1].checks.length === 0, 'Kontrolle A1 nach 7 Tagen automatisch bestanden, A2 noch nicht fällig');
  j = await appSave(34, 0);
  ok(j.student.checks.length === 0 && (await stu()).done[0].checks.length === 1, 'höchstens eine Kontrolle pro Satz und Tag');
  await db.exec(`update students set done = '[{"set":"A1","d":"${addDaysSql(-30)}","checks":["${addDaysSql(-23)}","${addDaysSql(-16)}"]}]' where id = '${a.id}'`);
  j = await paper(addDaysSql(0), 40, 0);
  ok(JSON.stringify(j.student.checks) === '["A1"]' && (await stu()).done[0].checks.length === 3, 'Papier: 28-Tage-Kontrolle bestanden, Satz gefestigt');
  j = await paper(addDaysSql(-1), 41, 0);
  ok(j.student.checks.length === 0, 'nach 3 Kontrollen keine weitere');
  let ee0;
  // nach M7 geht es mit Modul R weiter
  await db.exec(`update students set set_id = 'M7', stage = 2, since_sprint = (select max(id) from sprints) where id = '${a.id}'`);
  await as('authenticated',T1,`select teacher_paper($1,'2026-10-01','T','M7',37,0)`,[a.id]);
  j = (await as('authenticated',T1,`select teacher_paper($1,'2026-10-02','T','M7',37,0) j`,[a.id]))[0].j;
  st = await stu();
  ok(j.student.advanced === 'set' && st.set_id === 'G1' && st.stage === 1 && st.done.some(x => x.set === 'M7'), 'M7 abgeschlossen: weiter mit G1');
  // G7 → R1; Ziel in G7 ist niedriger (längere Antworten): Papierziel bleibt, App-Ziel × 0,68
  await db.exec(`update students set set_id = 'G7', stage = 2, since_sprint = (select max(id) from sprints) where id = '${a.id}'`);
  await as('authenticated',T1,`select teacher_paper($1,'2026-10-03','T','G7',37,0)`,[a.id]);
  j = (await as('authenticated',T1,`select teacher_paper($1,'2026-10-04','T','G7',37,0) j`,[a.id]))[0].j;
  st = await stu();
  ok(j.student.advanced === 'set' && st.set_id === 'R1', 'G7 abgeschlossen: weiter mit R1');
  await db.exec(`update students set goal_app = 40 where id = '${a.id}'`);
  const gg = (await db.query(`select _goal($1,'app','A1') a, _goal($1,'app','G7') g7, _goal($1,'app','G3') g3, _goal($1,'papier','G7') p, _goal($1,'papier') p0`, [a.id])).rows[0];
  ok(gg.a === 40 && gg.g7 === 20 && gg.g3 === 32 && gg.p === gg.p0, 'App-Ziel pro Satz: 40 → G7 20, G3 32; Papier unverändert ' + JSON.stringify(gg));
  await db.exec(`update students set goal_app = 0 where id = '${a.id}'`);
  // gleiche Faktoren in shared.js und schema.sql, passend zu den Tipps pro Aufgabe
  { const g = {}; new Function('globalThis', fs.readFileSync(new URL('../web/shared.js', import.meta.url), 'utf8').replace(/\}\)\(typeof window[^\n]*$/, '})(globalThis);'))(g); const S = g.ST;
    let same = true, fits = true, info = [];
    for (const id of S.IDS) {
      const sql = +(await db.query(`select _set_factor($1) f`, [id])).rows[0].f, js = S.SET_FACTOR[id] || 1;
      if (Math.abs(sql - js) > 1e-9) same = false;
      let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      const F = [0, 1, 2, 3, 4].flatMap(() => S.facts(id, null, rnd));
      const taps = F.reduce((t, f) => t + (f.fmt === 'janein' ? 1 : f.fmt === 'rest' ? 2 : S.typedLen(f) + (f.hold ? 0.7 : 0)), 0) / F.length;
      const want = id[0] === 'A' || id[0] === 'M' ? 1 : S.APP_DIV / (taps + S.APP_THINK);
      // geschätzte Faktoren (Denkaufgaben) dürfen niedriger sein als die Tipp-Formel, nie höher
      const bad = S.SET_FACTOR_EST.includes(id) ? js > want + 0.03 : Math.abs(want - js) > 0.03;
      if (bad) { fits = false; info.push(id + ' ' + want.toFixed(2)); }
    }
    ok(same, 'Zielfaktoren gleich in shared.js und schema.sql');
    ok(fits, 'Zielfaktoren passen zu den Tipps pro Aufgabe ' + info.join(', '));
    const sqlIds = (await db.query(`select _set_ids() a`)).rows[0].a;
    ok(JSON.stringify(sqlIds) === JSON.stringify(S.IDS), 'Satzliste gleich in shared.js und schema.sql (' + S.IDS.length + ' Sätze)');
  }
  // R4 → T1; letzter Satz N2: fertig, bleibt N2
  await db.exec(`update students set set_id = 'R4', stage = 2, since_sprint = (select max(id) from sprints) where id = '${a.id}'`);
  await as('authenticated',T1,`select teacher_paper($1,'2026-10-05','T','R4',37,0)`,[a.id]);
  j = (await as('authenticated',T1,`select teacher_paper($1,'2026-10-06','T','R4',37,0) j`,[a.id]))[0].j;
  st = await stu();
  ok(j.student.advanced === 'set' && st.set_id === 'T1', 'R4 abgeschlossen: weiter mit T1');
  await db.exec(`update students set set_id = 'N2', stage = 2, since_sprint = (select max(id) from sprints) where id = '${a.id}'`);
  await as('authenticated',T1,`select teacher_paper($1,'2026-10-07','T','N2',37,0)`,[a.id]);
  j = (await as('authenticated',T1,`select teacher_paper($1,'2026-10-08','T','N2',37,0) j`,[a.id]))[0].j;
  st = await stu();
  ok(j.student.advanced === 'fertig' && st.set_id === 'N2' && st.done.some(x => x.set === 'N2'), 'N2 abgeschlossen: alle Sätze geschafft');
  ee0 = null; try { await db.exec(`update students set set_id = 'R5' where id = '${a.id}'`); } catch (x) { ee0 = x; }
  ok(!!ee0, 'Satz R5 gibt es nicht');
  let ee = null; try { await as('authenticated',T2,`select teacher_paper($1,'2026-10-03','T','M7',37,0)`,[a.id]); } catch (x) { ee = x; }
  ok(!!ee, 'andere Lehrkraft kann keine Papierwerte eintragen');
  for (const f of [`_advance('${a.id}', 1)`, `_goal('${a.id}', 'app')`]) { ee = null; try { await as('anon',null,`select ${f}`); } catch (x) { ee = x; } ok(!!ee, 'anon cannot call ' + f.split('(')[0]); }
}
function addDaysSql(n) { const d = new Date(Date.now() + n * 864e5); return new Date(d.toLocaleString('en-US', { timeZone: 'Europe/Berlin' })).toISOString().slice(0, 10); }

// ---- FSRS: Gedächtnis pro Fakt ----
{
  const [k] = await as('authenticated',T1,`insert into classes(name) values ('fsrs') returning *`);
  const [a] = await as('authenticated',T1,`insert into students(class_id,code,tap_rate) values ($1,'FS',75) returning *`,[k.id]);  // App-Ziel 30 → 2000 ms pro Aufgabe
  const pin = (await as('authenticated',T1,`select teacher_new_pin($1) j`,[a.id]))[0].j.pin;
  const tok = (await as('anon',null,`select student_login_pin($1) j`,[pin]))[0].j.token;
  const save = async (mode, att) => (await as('anon',null,`select student_save($1,$2,'M4',10,1,$3::jsonb) j`,[tok,mode,JSON.stringify(att)]))[0].j;
  const mem = async () => Object.fromEntries((await db.query(`select * from fact_memory where student_id=$1`,[a.id])).rows.map(r => [r.fact, r]));
  await save('sprint', [{f:'3 · 4',s:'M5',g:12,ok:true,ms:1000},{f:'6 · 7',s:'M7',g:41,ok:false,ms:4000},{f:'8 · 7',s:'M7',g:56,ok:true,ms:3500},{f:'4 · 4',s:'M4',g:16,ok:true,ms:1800},{f:'4 · 4',s:'M4',g:16,ok:true,ms:2000}]);
  let m = await mem();
  ok(Object.keys(m).length === 4, 'FSRS: 4 Fakten im Gedächtnis (doppelte Aufgabe zählt einmal)');
  ok(m['3 · 4'].last_rating === 4 && m['6 · 7'].last_rating === 1 && m['8 · 7'].last_rating === 2 && m['4 · 4'].last_rating === 3, 'Bewertung: schnell=4, falsch=1, langsam=2, normal=3');
  ok(Math.abs(m['4 · 4'].stability - 3.7145) < 0.001 && Math.abs(m['6 · 7'].stability - 0.4872) < 0.001, 'Startstabilität: Good 3,7 Tage, Again 0,5 Tage');
  const day = (await db.query(`select local_today() d`)).rows[0].d;
  const plus = n => new Date(day.getTime() + n * 864e5).toISOString().slice(0,10);
  ok(m['4 · 4'].due.toISOString().slice(0,10) === plus(4) && m['6 · 7'].due.toISOString().slice(0,10) === plus(1) && m['3 · 4'].due.toISOString().slice(0,10) === plus(14), 'fällig: Good in 4, Again in 1, Easy in 14 Tagen');
  await save('sprint', [{f:'4 · 4',s:'M4',g:15,ok:false,ms:2000}]);
  ok((await mem())['4 · 4'].last_rating === 3 && (await mem())['4 · 4'].reps === 1, 'am selben Tag nur eine Wiederholung je Fakt');
  // 4 Tage später
  await db.exec(`update fact_memory set last_review = last_review - 4, due = due - 4 where student_id = '${a.id}'`);
  await save('ueben', [{f:'4 · 4',s:'M4',g:16,ok:true,ms:1900},{f:'3 · 4',s:'M5',g:11,ok:false,ms:2500}]);
  m = await mem();
  ok(m['4 · 4'].stability > 14 && m['4 · 4'].reps === 2, 'richtig nach 4 Tagen: Stabilität wächst auf ' + m['4 · 4'].stability.toFixed(1) + ' Tage (auch im Üben-Modus)');
  ok(m['3 · 4'].stability < 13.8206 && m['3 · 4'].lapses === 1 && m['3 · 4'].difficulty > 3, 'falsch: Stabilität sinkt auf ' + m['3 · 4'].stability.toFixed(1) + ', vergessen +1');
  const before = JSON.stringify(await mem());
  await save('tipp', [{f:'4 · 4',s:'M4',g:16,ok:true,ms:500}]);
  ok(JSON.stringify(await mem()) === before, 'Tipptest ändert das Gedächtnis nicht');
  const st = (await as('anon',null,`select student_state($1) j`,[tok]))[0].j;
  ok(Array.isArray(st.mem) && st.mem.length === 4 && st.mem.every(x => x.length === 4), 'student_state liefert das Gedächtnis');
  ok((await as('authenticated',T1,`select * from fact_memory where student_id=$1`,[a.id])).length === 4, 'Lehrkraft sieht das Gedächtnis ihrer Kinder');
  ok((await as('authenticated',T2,`select * from fact_memory`)).length === 0, 'andere Lehrkraft sieht nichts');
  let ee = null; try { await as('anon',null,`select * from fact_memory`); } catch (x) { ee = x; } ok(!!ee, 'anon kann fact_memory nicht lesen');
  ee = null; try { await as('authenticated',T1,`insert into fact_memory(student_id,fact,set_id,stability,difficulty,last_review,due,last_rating) values ($1,'x','M1',1,1,now(),now(),3)`,[a.id]); } catch (x) { ee = x; } ok(!!ee, 'Lehrkraft kann das Gedächtnis nicht direkt schreiben');
  ee = null; try { await as('anon',null,`select _fsrs_update($1,'[]'::jsonb,2000,current_date)`,[a.id]); } catch (x) { ee = x; } ok(!!ee, 'anon cannot call _fsrs_update');
}

// ---- Wertungssprints ohne Unterricht (Pilot) ----
{
  const [k] = await as('authenticated',T1,`insert into classes(name) values ('solo') returning *`);
  const [a] = await as('authenticated',T1,`insert into students(class_id,code,tap_rate) values ($1,'SO',75) returning *`,[k.id]);
  const pin = (await as('authenticated',T1,`select teacher_new_pin($1) j`,[a.id]))[0].j.pin;
  const tok = (await as('anon',null,`select student_login_pin($1) j`,[pin]))[0].j.token;
  const start = async () => (await as('anon',null,`select student_solo_start($1) j`,[tok]))[0].j;
  const save = async (c, e, t, mode='sprint') => (await as('anon',null,`select student_save($1,$2,'A1',$3,$4,'[]'::jsonb,$5) j`,[tok,mode,c,e,t]))[0].j;
  const state = async () => (await as('anon',null,`select student_state($1) j`,[tok]))[0].j;
  const stu = async () => (await as('authenticated',T1,`select set_id, stage, done from students where id=$1`,[a.id]))[0];
  const age = async (h) => db.exec(`update solo_tickets set created_at = created_at - interval '${h} hours' where student_id = '${a.id}'`);

  let j = await start();
  ok(j.error === 'off', 'Wertungssprint aus (Standard)');
  ok((await state()).solo.per_day === 0, 'state: solo aus');
  let ee = null; try { await as('authenticated',T1,`update students set solo_per_day = 3 where id=$1`,[a.id]); } catch (x) { ee = x; } ok(!!ee, 'höchstens 2 pro Tag');
  await as('authenticated',T1,`update students set solo_per_day = 2 where id=$1`,[a.id]);
  let s = (await state()).solo;
  ok(s.per_day === 2 && s.left === 2 && s.next === null, 'state: 2 frei ' + JSON.stringify(s));

  // Üben vorher ist erlaubt und verbraucht nichts
  j = await save(10, 0, null); ok(j.in_class === false && j.solo === false, 'Üben ohne Ticket zählt nicht');
  ok((await state()).solo.left === 2, 'Üben verbraucht kein Kontingent');

  j = await start(); const t1 = j.ticket;
  ok(t1 && j.solo.left === 1 && j.solo.next, 'Ticket 1, noch 1 übrig, nächster in 3 h');
  ok((await start()).ticket === t1, 'Doppeltipp: gleiches Ticket');
  j = await save(20, 0, t1);
  ok(j.in_class === true && j.solo === true && j.student, 'Sprint mit Ticket zählt');
  j = await save(25, 0, t1);
  ok(j.in_class === false && j.solo === false, 'Ticket nur einmal gültig');
  ok((await start()).error === 'wait', 'vor Ablauf von 3 h: warten');
  await age(3);
  // abgebrochener Versuch: Ticket ohne Sprint ist verbraucht
  j = await start(); const t2 = j.ticket; ok(t2 && t2 !== t1 && j.solo.left === 0, 'Ticket 2, Kontingent leer');
  await db.exec(`update solo_tickets set created_at = now() - interval '6 minutes' where id = ${t2}`);
  j = await save(22, 0, t2);
  ok(j.in_class === false, 'Ticket nach 5 Minuten abgelaufen: Übung');
  await age(4);
  ok((await start()).error === 'used', 'heute 2 verbraucht (auch abgebrochene)');
  s = (await state()).solo; ok(s.left === 0 && s.next === null, 'state: nichts mehr frei');
  // fremdes Ticket gilt nicht
  const [b] = await as('authenticated',T1,`insert into students(class_id,code,tap_rate,solo_per_day) values ($1,'SB',75,2) returning *`,[k.id]);
  const pinB = (await as('authenticated',T1,`select teacher_new_pin($1) j`,[b.id]))[0].j.pin;
  const tokB = (await as('anon',null,`select student_login_pin($1) j`,[pinB]))[0].j.token;
  const tB = (await as('anon',null,`select student_solo_start($1) j`,[tokB]))[0].j.ticket;
  ok((await save(20, 0, tB)).in_class === false, 'Ticket eines anderen Kindes zählt nicht');
  // neuer Tag: wieder 2 frei
  await db.exec(`update solo_tickets set created_at = created_at - interval '1 day' where student_id = '${a.id}'`);
  ok((await state()).solo.left === 2, 'neuer Tag: wieder 2');
  // Stufenwechsel durch zwei Wertungssprints (an verschiedenen Zeiten)
  await db.exec(`update students set stage = 1, since_sprint = (select max(id) from sprints) where id = '${a.id}'`);
  j = await save(20, 0, (await start()).ticket); await age(3);
  j = await save(21, 0, (await start()).ticket);
  ok(j.student.advanced === 'stage' && (await stu()).stage === 2, '2 Wertungssprints fehlerfrei: weiter zu Flüssigkeit');
  // Akquisition gelockert: 2× Ziel mit höchstens 1 Fehler reicht auch (Ziel 30)
  const acq = async (...v) => { await db.exec(`update students set stage = 1, since_sprint = (select max(id) from sprints) where id = '${a.id}'`);
    let r; for (const [c, e] of v) { await db.exec(`update solo_tickets set created_at = created_at - interval '1 day' where student_id = '${a.id}'`); r = await save(c, e, (await start()).ticket); } return r.student.advanced; };
  ok(await acq([41, 0], [36, 1]) === 'stage', 'Akquisition: 2× Ziel mit höchstens 1 Fehler reicht');
  ok(await acq([29, 1], [36, 1]) === null, 'Akquisition: 1 Fehler unter dem Ziel reicht nicht');
  ok(await acq([36, 1], [38, 2]) === null, 'Akquisition: 2 Fehler reichen nicht');
  // Kontrolle zählt nur in der Schule
  await db.exec(`update solo_tickets set created_at = created_at - interval '1 day' where student_id = '${a.id}'`);
  await db.exec(`update students set done = '[{"set":"M1","d":"${addDaysSql(-7)}","checks":[]}]' where id = '${a.id}'`);
  j = await save(40, 0, (await start()).ticket);
  ok(j.solo && j.student.checks.length === 0 && (await stu()).done[0].checks.length === 0, 'Wertungssprint mit Ziel besteht keine Kontrolle');
  // Schalter pro Klasse: Wertungssprints zählen als Kontrolle
  await as('authenticated',T1,`update classes set solo_checks = true where id=$1`,[k.id]); await age(24);
  j = await save(29, 0, (await start()).ticket); ok(j.solo && j.student.checks.length === 0, 'Schalter an: unter Ziel besteht nicht');
  await age(24); j = await save(40, 2, (await start()).ticket);
  ok(j.solo && JSON.stringify(j.student.checks) === '["M1"]', 'Schalter an: Wertungssprint besteht die Kontrolle');
  await as('authenticated',T1,`update classes set solo_checks = false where id=$1`,[k.id]);
  await db.exec(`update students set done = '[{"set":"M1","d":"${addDaysSql(-7)}","checks":[]}]' where id = '${a.id}'`);
  await as('authenticated',T1,`select teacher_open_window($1,12)`,[k.id]);
  ok((await start()).error === 'window', 'Unterrichtsfenster offen: kein Wertungssprint nötig');
  j = await save(40, 0, null);
  ok(j.in_class && !j.solo && JSON.stringify(j.student.checks) === '["M1"]', 'Unterrichtssprint besteht die Kontrolle');
  await as('authenticated',T1,`select teacher_close_window($1)`,[k.id]);
  await db.exec(`update classes set window_until = now() - interval '10 minutes' where id = '${k.id}'`);
  await db.exec(`update solo_tickets set created_at = created_at - interval '1 day' where student_id = '${a.id}'`);
  ok((await start()).error === 'wait', '3 h Abstand auch nach einem Unterrichtssprint');
  // Rechte
  ee = null; try { await as('anon',null,`select * from solo_tickets`); } catch (x) { ee = x; } ok(!!ee, 'anon kann solo_tickets nicht lesen');
  ee = null; try { await as('authenticated',T1,`select * from solo_tickets`); } catch (x) { ee = x; } ok(!!ee, 'Lehrkraft kann solo_tickets nicht direkt lesen');
  ee = null; try { await as('anon',null,`select _solo_info($1)`,[a.id]); } catch (x) { ee = x; } ok(!!ee, 'anon cannot call _solo_info');
  ok((await as('authenticated',T1,`select solo from sprints where student_id=$1 and solo`,[a.id])).length === 12, 'Lehrkraft sieht Kennzeichnung solo');
}

// ---- Einstufung ----
{
  const [k] = await as('authenticated',T1,`insert into classes(name) values ('einst') returning *`);
  // tap_rate 75 → App-Ziel 30 im 1+1 → Einstufung braucht 15 in 30 s
  const [a] = await as('authenticated',T1,`insert into students(class_id,code,tap_rate) values ($1,'EI',75) returning *`,[k.id]);
  const pin = (await as('authenticated',T1,`select teacher_new_pin($1) j`,[a.id]))[0].j.pin;
  const tok = (await as('anon',null,`select student_login_pin($1) j`,[pin]))[0].j.token;
  const start = async () => (await as('anon',null,`select student_place_start($1) j`,[tok]))[0].j;
  const save = async (set, c, e) => (await as('anon',null,`select student_place_save($1,$2,$3,$4,'[]'::jsonb) j`,[tok,set,c,e]))[0].j;
  const state = async () => (await as('anon',null,`select student_state($1) j`,[tok]))[0].j;
  const stu = async () => (await db.query(`select set_id, stage, placed, done, place_try_set from students where id=$1`,[a.id])).rows[0];

  let s = await state();
  ok(s.place && s.place.module === 'A' && s.place.set === 'A1' && s.place.need === 15, 'neues Kind in A1: Einstufung offen ' + JSON.stringify(s.place));
  ok((await save('A1', 20, 0)).error === 'no_try', 'ohne Start kein Ergebnis');
  let j = await start(); ok(j.ok && j.place.set === 'A1', 'Einstufung A1 gestartet');
  ok((await start()).ok, 'Doppeltipp: gleicher Versuch');
  j = await save('A1', 16, 0);
  ok(j.pass && j.set_id === 'A2' && j.place && j.place.set === 'A2', 'A1 bestanden → A2, Einstufung geht weiter');
  ok((await save('A2', 16, 0)).error === 'no_try', 'Ergebnis nur einmal pro Start');
  await start(); j = await save('A2', 19, 1);
  ok(j.pass && j.set_id === 'A3', '19 richtig, 1 Fehler (95 %): bestanden');
  await start(); j = await save('A3', 13, 1);
  ok(!j.pass && j.set_id === 'A3' && j.stage === 1, '1 Fehler bei 14 Antworten (unter 95 %): Start in A3, Akquisition');
  let st = await stu();
  ok(st.set_id === 'A3' && st.stage === 1 && JSON.stringify(st.placed) === '["A"]' && st.done.length === 0, 'A eingestuft, übersprungene Sätze ohne Kontrollen');
  ok((await state()).place === null && (await start()).error === 'closed', 'keine zweite Einstufung im Modul');
  // genau, aber zu langsam: Flüssigkeit
  await db.exec(`update students set set_id='M1', stage=1 where id='${a.id}'`);
  ok((await state()).place.module === 'M', 'neues Modul M: Einstufung offen');
  await start(); j = await save('M1', 15, 0); ok(j.pass && j.set_id === 'M2', 'M1 bestanden');
  await start(); j = await save('M2', 10, 0);
  st = await stu();
  ok(!j.pass && st.set_id === 'M2' && st.stage === 2, 'M2 genau, aber zu langsam: Start in M2, Flüssigkeit');
  // Abbruch zählt als nicht bestanden
  await db.exec(`update students set set_id='G1', stage=1 where id='${a.id}'`);
  await start(); await db.exec(`update students set place_try_at = now() - interval '1 minute' where id='${a.id}'`);
  j = await start();
  st = await stu();
  ok(j.error === 'aborted' && st.set_id === 'G1' && st.stage === 1 && st.placed.includes('G'), 'abgebrochen und neu gestartet: Start in G1, keine Wiederholung');
  // abgelaufener Versuch
  await db.exec(`update students set set_id='R1', stage=1 where id='${a.id}'`);
  await start(); await db.exec(`update students set place_try_at = now() - interval '6 minutes' where id='${a.id}'`);
  ok((await save('R1', 30, 0)).error === 'no_try', 'Ergebnis nach 5 Minuten wird nicht angenommen');
  // zählender Sprint im Modul beendet die Einstufung
  await db.exec(`update students set set_id='T1', stage=1, place_try_set=null where id='${a.id}'`);
  ok((await state()).place.module === 'T', 'T1: Einstufung offen');
  await as('authenticated',T1,`select teacher_open_window($1,12)`,[k.id]);
  await as('anon',null,`select student_save($1,'sprint','T1',5,3,'[]'::jsonb)`,[tok]);
  ok((await state()).place === null && (await stu()).placed.includes('T'), 'erster Unterrichtssprint im Modul beendet die Einstufung');
  // Einstufungssprints zählen nicht als Sprint
  const rows = await as('authenticated',T1,`select mode, skipped, in_class from sprints where student_id=$1 and mode='einstufung' order by id`,[a.id]);
  ok(rows.length === 5 && rows.map(r => r.skipped).join() === 'true,true,false,true,false' && rows.every(r => !r.in_class), 'Einstufungen gespeichert, Lehrkraft sieht übersprungen');
  // Satz in der Mitte des Moduls: keine Einstufung; Lehrkraft gibt sie frei, indem sie den ersten Satz setzt und das Modul entfernt
  await db.exec(`update students set set_id='B3', stage=1 where id='${a.id}'`);
  ok((await state()).place === null, 'mitten im Modul: keine Einstufung');
  await as('authenticated',T1,`update students set set_id='A1', stage=1, placed = placed - 'A' where id=$1`,[a.id]);
  ok((await state()).place.set === 'A1', 'Lehrkraft gibt Einstufung erneut frei');
  let ee = null; try { await as('anon',null,`select _place_open($1)`,[a.id]); } catch (x) { ee = x; } ok(!!ee, 'anon cannot call _place_open');
  // Bestandskinder: Module mit zählenden Sprints gelten als eingestuft
  const dsql = (await db.query(`select count(*)::int n from information_schema.columns where table_name='students' and column_name='placed'`)).rows[0].n;
  ok(dsql === 1, 'Spalte placed vorhanden');
}

// ---- Tipptempo: Nachtests, Median der letzten drei (höchstens −10 %), Kriterium mit gespeichertem Ziel ----
{
  const [k] = await as('authenticated',T1,`insert into classes(name) values ('Tipp') returning *`);
  const [a] = await as('authenticated',T1,`insert into students(class_id,code,set_id,stage) values ($1,'TP','A1',1) returning *`,[k.id]);
  await db.exec(`update students set placed = '["A","M"]' where id = '${a.id}'`);
  const pin = (await as('authenticated',T1,`select teacher_new_pin($1) j`,[a.id]))[0].j.pin;
  const tok = (await as('anon',null,`select student_login_pin($1) j`,[pin]))[0].j.token;
  const state = async () => (await as('anon',null,`select student_state($1) j`,[tok]))[0].j;
  const tipp = async rate => (await as('anon',null,`select student_save($1,'tipp',$2,$3,0,'[]'::jsonb) j`,[tok, (await state()).set, rate]))[0].j;
  const back = async (days, where = 'true') => db.exec(`update sprints set d = d - ${days} where student_id = '${a.id}' and mode = 'tipp' and ${where}`);
  ok((await state()).tap_due === 'erst', 'noch kein Tipptempo: Tipptest fällig (erst)');
  let r = await tipp(100); ok(r.tap_rate === 100 && (await state()).tap_due === null, 'erster Test 100: Tipptempo 100, heute kein weiterer');
  await back(8); ok((await state()).tap_due === 'woche', 'eine Woche nach dem ersten Test: Nachtest (woche)');
  r = await tipp(60); ok(r.tap_rate === 90, 'Test 60: Median 60, aber höchstens −10 % → 90 (' + r.tap_rate + ')');
  r = await tipp(120); ok(r.tap_rate === 100, 'Test 120: Median aus 120, 60, 100 → 100 (' + r.tap_rate + ')');
  r = await tipp(50); ok(r.tap_rate === 90, 'Test 50: Median 60, höchstens −10 % → 90 (' + r.tap_rate + ')');
  await back(2); await db.exec(`update students set set_id = 'M1' where id = '${a.id}'`);
  ok((await state()).tap_due === 'modul', 'letzter Test in einem anderen Modul: Nachtest (modul)');
  await db.exec(`update students set set_id = 'A1' where id = '${a.id}'`); await back(28);
  ok((await state()).tap_due === 'monat', 'letzter Test älter als 4 Wochen: Nachtest (monat)');
  await db.exec(`update sprints set d = local_today() - 1 where student_id = '${a.id}' and mode = 'tipp'`);
  ok((await state()).tap_due === null, 'Test gestern, gleiches Modul: kein Nachtest');
  const ins = (c, g) => db.query(`insert into sprints(student_id,set_id,correct,errors,kind,medium,mode,in_class,goal) values ($1,'A1',$2,0,'T','app','sprint',true,$3) returning id`, [a.id, c, g]);
  await ins(30, 20); await ins(31, 20);
  ok((await state()).tap_due === null, 'zwei Sprints über 125 %: noch kein Nachtest');
  await ins(26, 20);
  ok((await state()).tap_due === 'schnell', 'drei Unterrichtssprints ≥ 125 % des Ziels: Nachtest (schnell)');
  await db.exec(`update students set goal_app = 25 where id = '${a.id}'`);
  ok((await state()).tap_due === null, 'Ziel von Hand gesetzt: kein automatischer Nachtest');
  let e1 = null; try { await as('anon',null,`select _tap_due($1)`,[a.id]); } catch (x) { e1 = x; } ok(!!e1, 'anon cannot call _tap_due');
  // Kriterium: jeder Sprint zählt mit dem Ziel, das beim Speichern galt
  await db.exec(`update students set goal_app = 0, tap_rate = 50, stage = 2, since_sprint = (select max(id) from sprints) where id = '${a.id}'`);   // Ziel 20
  const s1 = (await db.query(`insert into sprints(student_id,set_id,correct,errors,kind,medium,mode,in_class,goal) values ($1,'A1',21,0,'T','app','sprint',true,20) returning id`,[a.id])).rows[0].id;
  await db.exec(`update students set tap_rate = 100 where id = '${a.id}'`);   // Ziel steigt auf 40
  const s2 = (await db.query(`insert into sprints(student_id,set_id,correct,errors,kind,medium,mode,in_class,goal) values ($1,'A1',41,0,'T','app','sprint',true,40) returning id`,[a.id])).rows[0].id;
  const adv = (await db.query(`select _advance($1,$2) j`,[a.id, s2])).rows[0].j;
  ok(adv.advanced === 'set', 'Ziel gestiegen: früherer Sprint zählt mit seinem damaligen Ziel (21 ≥ 20), Satz geschafft');
  await db.exec(`update students set set_id = 'A1', stage = 2, since_sprint = (select max(id) from sprints) where id = '${a.id}'`);
  await db.query(`insert into sprints(student_id,set_id,correct,errors,kind,medium,mode,in_class) values ($1,'A1',21,0,'T','app','sprint',true)`,[a.id]);
  const s4 = (await db.query(`insert into sprints(student_id,set_id,correct,errors,kind,medium,mode,in_class) values ($1,'A1',41,0,'T','app','sprint',true) returning id`,[a.id])).rows[0].id;
  ok((await db.query(`select _advance($1,$2) j`,[a.id, s4])).rows[0].j.advanced === null, 'ohne gespeichertes Ziel: aktuelles Ziel (21 < 40), noch nicht geschafft');
  const sv = (await as('anon',null,`select student_save($1,'sprint','A1',5,0,'[]'::jsonb) j`,[tok]))[0].j;
  ok((await db.query(`select goal from sprints where id = $1`,[sv.id])).rows[0].goal === 40, 'student_save speichert das Ziel mit dem Sprint');
}
// teacher_load: alles für den Start der Lehrer-App in einer Anfrage, nur eigene Klassen, schmale Auswahl der Einträge
{
  const [c] = await as('authenticated',T1,`insert into classes(name) values ('LD') returning id`);
  const [k] = await as('authenticated',T1,`insert into students(class_id,code,since) values ($1,'L1',local_today()-20) returning id`,[c.id]);
  const add = (d, medium, mode, inc, n) => db.query(`insert into sprints(student_id,d,set_id,correct,errors,kind,medium,mode,in_class) select $1, local_today()-$2::int, 'A1', 10, 0, 'T', $3, $4, $5 from generate_series(1,$6)`, [k.id, d, medium, mode, inc, n]);
  await add(5, 'app', 'sprint', false, 3);     // aktuell: kommt mit
  await add(200, 'app', 'sprint', false, 4);   // alt, zu Hause: nur im Verlauf
  await add(200, 'app', 'sprint', true, 12);   // alt, Unterricht: nur die letzten 10
  await add(250, 'papier', 'sprint', true, 1); // Papier: immer
  await add(300, 'app', 'tipp', false, 1);     // Tipptest: immer
  await add(500, 'app', 'tipp', false, 1);     // älter als 400 Tage: nie
  await add(1, 'app', 'ueben', false, 5);      // Üben: nur als letzter Eintrag
  await db.exec(`update students set since_sprint = (select max(id) from sprints) where id = '${k.id}'`);   // Satz begann nach diesen Einträgen
  const j = (await as('authenticated',T1,`select teacher_load($1, 70) j`,[c.id]))[0].j;
  ok(j.cls === c.id && j.students.length === 1 && j.students[0].code === 'L1', 'teacher_load: gewählte Klasse mit Kindern');
  ok(j.classes.some(x => x.id === c.id) && j.classes.every(x => x.teacher === T1), 'teacher_load: nur eigene Klassen');
  const by = (f) => j.sprints.filter(f).length;
  ok(j.sprints.length === 3 + 10 + 1 + 1, 'teacher_load: aktuelle, letzte 10 Unterricht, Papier, Tipptest (' + j.sprints.length + ')');
  ok(by(r => r.mode === 'ueben') === 0 && by(r => r.medium === 'app' && r.mode === 'sprint' && !r.in_class) === 3, 'teacher_load: ohne Üben und ohne alte Sprints zu Hause');
  ok(j.sprints.every((r, i, a) => i === 0 || a[i - 1].d <= r.d), 'teacher_load: nach Datum sortiert');
  ok(j.last.length === 1 && j.last[0].mode === 'ueben', 'teacher_load: neuester Eintrag je Kind auch aus Üben');
  const o = (await as('authenticated',T2,`select teacher_load($1) j`,[c.id]))[0].j;
  ok(o.cls !== c.id && !o.students.some(s => s.id === k.id) && !o.classes.some(x => x.id === c.id), 'teacher_load: fremde Klasse nicht lesbar');
  let e3 = null; try { await as('anon',null,`select teacher_load(null)`); } catch (x) { e3 = x; } ok(!!e3, 'teacher_load: anon nicht erlaubt');
}
