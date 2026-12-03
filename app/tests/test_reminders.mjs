// Tägliche Erinnerungen (Web-Push): Datenbank (reminder_targets mit fester Uhrzeit), Absender-Skript, Schüler-App
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { JSDOM } from 'jsdom';
import fs from 'fs';
const P = new URL('../', import.meta.url).pathname;
const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); if (!c) process.exitCode = 1; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const db = new PGlite({ extensions: { pgcrypto } });
const T1 = '11111111-1111-1111-1111-111111111111';
await db.exec(`create schema auth; create schema extensions; create table auth.users(id uuid primary key); insert into auth.users values ('${T1}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
create role anon nologin; create role authenticated nologin; grant usage on schema public, extensions, auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;`);
await db.exec(fs.readFileSync(P + 'supabase/schema.sql', 'utf8'));
const as = async (role, uid, sql, params = []) => { await db.exec(`reset role; select set_config('request.jwt.claim.sub','${uid || ''}',false); set role ${role};`); try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role'); } };
const [cls] = await as('authenticated', T1, `insert into classes(name) values ('6c') returning *`);
const mk = async code => { const [s] = await as('authenticated', T1, `insert into students(class_id,code,set_id,tap_rate) values ($1,$2,'A1',90) returning *`, [cls.id, code]);
  const pin = (await as('authenticated', T1, `select teacher_new_pin($1) j`, [s.id]))[0].j.pin;
  return { s, tok: (await as('anon', null, `select student_login_pin($1) j`, [pin]))[0].j.token }; };
const A = await mk('RA'), B = await mk('RB');
const secret = (await db.query(`select sender_secret s from push_config`)).rows[0].s;
const save = (tok, ep) => as('anon', null, `select student_push_save($1,$2,$3,$4) j`, [tok, ep, 'B' + 'x'.repeat(86), 'a'.repeat(22)]).then(r => r[0].j);
const targets = async (at, sec = secret) => (await as('anon', null, `select reminder_targets($1, ($2::timestamp at time zone 'Europe/Berlin')) j`, [sec, at]))[0].j;

// ---- Datenbank ----
const st = (await as('anon', null, `select student_state($1) j`, [A.tok]))[0].j;
ok(st.reminder && st.reminder.on === true && st.reminder.time === '16:30' && st.reminder.weekend === false, 'Standard: Erinnerung an, 16:30, nur Schultage ' + JSON.stringify(st.reminder));
ok((await save(A.tok, 'http://unsicher.test/x')).error === 'invalid', 'nur https-Adressen');
ok((await save(A.tok, 'https://push.test/a1')).ok && (await save(A.tok, 'https://push.test/a2')).ok && (await save(B.tok, 'https://push.test/b1')).ok, 'Geräte angemeldet (A zwei, B eins)');
for (let i = 3; i <= 7; i++) await save(A.tok, 'https://push.test/a' + i);
ok((await db.query(`select count(*)::int n from push_subs where student_id = $1`, [A.s.id])).rows[0].n === 5, 'höchstens 5 Geräte pro Kind (älteste fallen weg)');
await db.exec(`delete from push_subs where student_id = '${A.s.id}' and endpoint not in ('https://push.test/a6','https://push.test/a7')`);
ok((await as('anon', null, `select * from push_subs`).catch(() => 'denied')) === 'denied' && (await as('authenticated', T1, `select * from push_subs`).catch(() => 'denied')) === 'denied', 'Tabelle push_subs nicht direkt lesbar');
let e1 = null; try { await targets('2026-12-09 16:35', 'falsch'); } catch (e) { e1 = e; } ok(!!e1, 'falsches Geheimwort: abgelehnt');
// Mittwoch, 9.12.2026
ok((await targets('2026-12-09 16:00')).length === 0, 'vor 16:30: niemand fällig');
let t = await targets('2026-12-09 16:35');
ok(t.length === 3 && t.every(x => x.endpoint && x.p256dh && x.auth), '16:35: drei Geräte (A zwei, B eins)');
ok((await targets('2026-12-09 17:05')).length === 0, 'derselbe Tag: nur einmal erinnert');
// Donnerstag: A hat schon geübt, B nur den Tipptest gemacht
await db.query(`insert into sprints(student_id,d,set_id,correct,errors,kind,medium,mode) values ($1,'2026-12-10','A1',5,0,'T','app','ueben'),($2,'2026-12-10','A1',90,0,'T','app','tipp')`, [A.s.id, B.s.id]);
t = await targets('2026-12-10 16:40');
ok(t.length === 1 && t[0].endpoint === 'https://push.test/b1', 'heute schon geübt: keine Erinnerung; Tipptest zählt nicht als Üben');
await db.exec(`update students set reminded_on = null`);
ok((await targets('2026-12-11 19:31')).length === 0, 'mehr als 3 Stunden nach der Uhrzeit: nicht mehr');
ok((await targets('2026-12-12 16:40')).length === 0, 'Samstag: keine Erinnerung');
await as('authenticated', T1, `update classes set reminder_weekend = true where id = $1`, [cls.id]);
ok((await targets('2026-12-13 16:40')).length === 3, 'mit „auch am Wochenende“: Sonntag erinnert');
await as('authenticated', T1, `update classes set reminders = false where id = $1`, [cls.id]);
ok((await targets('2026-12-14 16:40')).length === 0, 'Erinnerung der Klasse aus: niemand');
await as('authenticated', T1, `update classes set reminders = true, reminder_time = '18:00' where id = $1`, [cls.id]);
ok((await targets('2026-12-15 17:00')).length === 0 && (await targets('2026-12-15 18:05')).length === 3, 'eigene Uhrzeit 18:00');
let e2 = null; try { await as('authenticated', T1, `update classes set reminder_time = '23:00' where id = $1`, [cls.id]); } catch (e) { e2 = e; } ok(!!e2, 'Uhrzeit nur 06:00 bis 21:00');
const res = (ep, s) => as('anon', null, `select reminder_result($1,$2,$3) j`, [secret, ep, s]);
await res('https://push.test/a6', 410);
for (let i = 0; i < 5; i++) await res('https://push.test/a7', 500);
await res('https://push.test/b1', 201);
const left = (await db.query(`select endpoint, last_sent is not null sent from push_subs order by endpoint`)).rows;
ok(left.length === 1 && left[0].endpoint === 'https://push.test/b1' && left[0].sent, 'Ergebnis: 410 abgemeldet, 5× Fehler gelöscht, Erfolg vermerkt');
ok((await as('anon', null, `select student_push_delete($1,$2) j`, [B.tok, 'https://push.test/b1']))[0].j.ok && (await db.query(`select count(*)::int n from push_subs`)).rows[0].n === 0, 'Kind meldet Gerät ab');
const info = (await as('authenticated', T1, `select teacher_reminder_info($1) j`, [cls.id]))[0].j;
ok(info.secret === secret && info.students === 0, 'Lehrkraft: Geheimwort und Zahl der angemeldeten Kinder');
let e3 = null; try { await as('anon', null, `select teacher_reminder_info($1)`, [cls.id]); } catch (e) { e3 = e; } ok(!!e3, 'anon: kein Zugriff auf das Geheimwort');

// ---- Absender-Skript ----
const { run, MESSAGE } = await import(P + 'scripts/send-reminders.mjs');
const logs = []; let r0 = await run({ env: {}, log: m => logs.push(m) });
ok(r0.skipped && /nicht eingerichtet/.test(logs[0]), 'Absender ohne Secrets: nichts verschickt, verständliche Meldung');
await db.exec(`update students set reminded_on = null; update classes set reminder_time = '06:00', reminder_weekend = true`);
await save(A.tok, 'https://push.test/neu1'); await save(B.tok, 'https://push.test/weg');
const fetchFn = async (url, opts) => { const fn = url.split('/rpc/')[1], a = JSON.parse(opts.body);
  if (opts.headers.apikey !== 'anon-key') return { ok: false, status: 401, text: async () => 'no key' };
  const keys = Object.keys(a), rows = await as('anon', null, `select public.${fn}(${keys.map((k, i) => k + '=>$' + (i + 1)).join(',')}) j`, keys.map(k => a[k]));
  return { ok: true, status: 200, json: async () => rows[0].j, text: async () => '' }; };
const pushed = []; const fakePush = { setVapidDetails: (s, pub, priv) => pushed.push(['vapid', s, pub, priv]),
  sendNotification: async (sub, payload) => { pushed.push([sub.endpoint, JSON.parse(payload)]); if (sub.endpoint.endsWith('weg')) { const e = new Error('gone'); e.statusCode = 410; throw e; } return { statusCode: 201 }; } };
const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'anon-key', REMINDER_SECRET: secret, VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'priv', GITHUB_REPOSITORY: 'schule/sattelfest' };
const nowBerlin = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: 'numeric', hourCycle: 'h23' }).format(new Date());
const r1 = await run({ env, fetchFn, push: fakePush, log: m => logs.push(m) });
if (+nowBerlin >= 6 && +nowBerlin < 9) {
  ok(r1.due === 2 && r1.sent === 1 && r1.gone === 1 && pushed[0][1] === 'https://github.com/schule/sattelfest', 'Absender: 2 fällig, 1 verschickt, 1 abgemeldet ' + JSON.stringify(r1));
  ok(pushed.some(p => p[0] === 'https://push.test/neu1' && p[1].title === MESSAGE.title && /Sprint/.test(p[1].body)) && (await db.query(`select count(*)::int n from push_subs where endpoint = 'https://push.test/weg'`)).rows[0].n === 0, 'Nachricht verschickt, abgemeldetes Gerät gelöscht');
  ok(!logs.some(l => /push\.test/.test(l)), 'Protokoll ohne Geräteadressen: ' + logs[logs.length - 1]);
} else {
  // Außerhalb 6–9 Uhr ist um 06:00 niemand fällig (Fenster 3 h): Versand trotzdem über die Uhrzeit prüfen
  await db.exec(`update classes set reminder_time = '${String(Math.min(21, Math.max(6, +nowBerlin))).padStart(2, '0')}:00'`);
  const r2 = await run({ env, fetchFn, push: fakePush, log: m => logs.push(m) });
  ok(r2.due === 2 && r2.sent === 1 && r2.gone === 1 && pushed[0][1] === 'https://github.com/schule/sattelfest', 'Absender: 2 fällig, 1 verschickt, 1 abgemeldet ' + JSON.stringify(r2));
  ok(pushed.some(p => p[0] === 'https://push.test/neu1' && p[1].title === MESSAGE.title && /Sprint/.test(p[1].body)) && (await db.query(`select count(*)::int n from push_subs where endpoint = 'https://push.test/weg'`)).rows[0].n === 0, 'Nachricht verschickt, abgemeldetes Gerät gelöscht');
  ok(!logs.some(l => /push\.test/.test(l)), 'Protokoll ohne Geräteadressen: ' + logs[logs.length - 1]);
}
let e4 = null; try { await run({ env: { ...env, SUPABASE_ANON_KEY: 'falsch' }, fetchFn, push: fakePush, log: () => {} }); } catch (e) { e4 = e; } ok(e4 && /HTTP 401/.test(e4.message), 'Absender: Fehler der Datenbank wird gemeldet');
await db.exec(`delete from push_subs; update students set reminded_on = null; update classes set reminder_time = '16:30', reminder_weekend = false`);

// ---- Schüler-App ----
let html = fs.readFileSync(P + 'web/schueler.html', 'utf8');
html = html.replace('<script src="config.js"></script>', '<script>window.SPRINT_CONFIG={supabaseUrl:"https://x.test",supabaseAnonKey:"k",vapidPublicKey:"BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"}</script>')
  .replace('<script src="shared.js"></script>', '<script>' + fs.readFileSync(P + 'web/shared.js', 'utf8') + '</script>');
async function open(tok, { standalone = true, perm = 'default', storage = {} } = {}) {
  let sub = null; const reg = { pushManager: { getSubscription: async () => sub, subscribe: async o => { const k = o.applicationServerKey; if (!k || k.constructor.name !== 'Uint8Array' || k.length !== 65 || !o.userVisibleOnly) throw new Error('bad key'); return (sub = { endpoint: 'https://push.test/geraet-' + tok.slice(0, 6), toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'B' + 'k'.repeat(86), auth: 'a'.repeat(22) } }; }, unsubscribe: async () => { sub = null; return true; } }); } } };
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://app.test/schueler.html', pretendToBeVisual: true, beforeParse(w) {
    for (const [k, v] of Object.entries(storage)) w.localStorage.setItem(k, v);
    w.localStorage.setItem('st-token', JSON.stringify(tok));
    w.matchMedia = q => ({ matches: standalone && /standalone/.test(q) });
    w.Notification = { permission: perm, requestPermission: async () => (w.Notification.permission = 'granted') };
    w.PushManager = function () {};
    Object.defineProperty(w.navigator, 'serviceWorker', { value: { register: async () => reg, ready: Promise.resolve(reg) } });
    w.fetch = async (url, opts) => { const fn = url.split('/rpc/')[1], a = JSON.parse(opts.body), keys = Object.keys(a);
      const rows = await as('anon', null, `select public.${fn}(${keys.map((k, i) => k + '=>$' + (i + 1) + (k === 'p_attempts' ? '::jsonb' : '')).join(',')}) j`, keys.map(k => k === 'p_attempts' ? JSON.stringify(a[k]) : a[k]));
      return { ok: true, status: 200, json: async () => rows[0].j }; };
  } });
  await sleep(700);
  const errs = []; dom.window.addEventListener('error', e => errs.push(e.message));
  return { w: dom.window, d: dom.window.document, errs };
}
await db.exec(`insert into sprints(student_id,set_id,correct,errors,kind,medium,mode) values ('${A.s.id}','A1',90,0,'T','app','tipp'),('${B.s.id}','A1',90,0,'T','app','tipp')`);   // Tipptest erledigt
let X = await open(A.tok);
ok(X.d.querySelector('#pushcard') && /Tägliche Erinnerung um 16:30 Uhr/.test(X.d.querySelector('#pushcard').textContent), 'installierte App: Karte „Tägliche Erinnerung um 16:30 Uhr“');
X.d.querySelector('#pushyes').click(); await sleep(400);
const subs = (await db.query(`select endpoint, student_id from push_subs`)).rows;
ok(subs.length === 1 && subs[0].student_id === A.s.id && /Erinnerung ist an/.test(X.d.body.textContent) && !X.d.querySelector('#pushcard'), 'Erlauben: Gerät angemeldet, Bestätigung');
ok(/Erinnerung täglich um 16:30 Uhr · ausschalten/.test(X.d.querySelector('#pushline').textContent), 'Zeile: Erinnerung an, ausschaltbar');
X.d.querySelector('#pushoff').click(); await sleep(400);
ok((await db.query(`select count(*)::int n from push_subs`)).rows[0].n === 0 && X.w.localStorage.getItem('st-push-off') === 'true' && /Erinnerungen sind aus · einschalten/.test(X.d.querySelector('#pushline').textContent), 'Ausschalten: Gerät abgemeldet, bleibt aus');
X.d.querySelector('#pushon').click(); await sleep(400);
ok((await db.query(`select count(*)::int n from push_subs`)).rows[0].n === 1 && /Erinnerung ist an/.test(X.d.body.textContent), 'wieder einschalten');
ok(X.errs.length === 0, 'keine Skriptfehler ' + X.errs.join('|'));
X = await open(B.tok, { standalone: true, perm: 'granted' });
await sleep(300);
ok((await db.query(`select count(*)::int n from push_subs where student_id = $1`, [B.s.id])).rows[0].n === 1 && !X.d.querySelector('#pushcard'), 'Erlaubnis schon da: Gerät beim Öffnen still angemeldet, keine Karte');
X = await open(B.tok, { standalone: false });
ok(!X.d.querySelector('#pushcard') && /Home-Bildschirm/.test(X.d.querySelector('#pushline').textContent), 'im Browser (nicht installiert): keine Abfrage, Hinweis auf Home-Bildschirm');
X = await open(B.tok, { standalone: true, storage: { 'st-device': 'gemeinsam' } });
ok(!X.d.querySelector('#pushcard') && !X.d.querySelector('#pushline'), 'gemeinsames Gerät: keine Erinnerungen');
await db.exec(`delete from push_subs`);
const todayDb = (await db.query(`select local_today()::text d`)).rows[0].d;
X = await open(A.tok, { standalone: true, storage: { 'st-push-later': JSON.stringify(todayDb) } });
ok(!X.d.querySelector('#pushcard') && /einschalten/.test(X.d.querySelector('#pushline').textContent), 'Später: heute keine Karte mehr, einschalten bleibt möglich');
await as('authenticated', T1, `update classes set reminders = false where id = $1`, [cls.id]);
X = await open(A.tok);
ok(!X.d.querySelector('#pushcard') && !X.d.querySelector('#pushline'), 'Erinnerung der Klasse aus: keine Abfrage');
process.exit();
