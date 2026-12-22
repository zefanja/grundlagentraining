// Demodaten (zwei Klassen) und Auswertung: Datenbankfunktionen mit dem echten Schema (PGlite)
// und die Ansicht „Auswertung“ der Lehrer-App im simulierten Browser.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { JSDOM } from 'jsdom'; import fs from 'fs'; import { teacherLoad } from './fake_load.mjs';
const P = new URL('../', import.meta.url).pathname;
const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); if (!c) process.exitCode = 1; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Demodaten mit demselben Code wie im Browser erzeugen
const gen = new JSDOM('<!doctype html><body></body>', { runScripts: 'dangerously' });
gen.window.eval(fs.readFileSync(P + 'web/shared.js', 'utf8'));
gen.window.eval(fs.readFileSync(P + 'web/demo.js', 'utf8'));
const demo = JSON.parse(JSON.stringify(gen.window.DemoData.build(8)));
ok(demo.length === 2 && demo[0].name === 'Demo 5a' && demo[1].name === 'Demo 6b', 'zwei Demo-Klassen');
const kb = Math.round(JSON.stringify(demo[0]).length / 1024);
ok(kb < 900, 'Datenmenge pro Klasse ' + kb + ' KB');
const all = demo.flatMap((c) => c.students);
ok(all.every((s) => /^[A-HJKMNP-Z]{2}[2-9]{2}$/.test(s.code)), 'Kürzel im Format KX47');
ok(all.filter((s) => s.done.length >= 1).length >= all.length * 0.6, 'die meisten Kinder haben Sätze abgeschlossen');
ok(all.some((s) => s.done.length === 0), 'einige Kinder ohne Fortschritt (Stillstand sichtbar)');
ok(all.every((s) => s.sprints.every((r) => r.d <= gen.window.ST.today())), 'keine Werte in der Zukunft');

// ---------- Datenbank ----------
const db = new PGlite({ extensions: { pgcrypto } });
const T1 = '11111111-1111-1111-1111-111111111111', T2 = '22222222-2222-2222-2222-222222222222';
await db.exec(`create schema auth; create schema extensions; create table auth.users(id uuid primary key); insert into auth.users values ('${T1}'),('${T2}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
create role anon nologin; create role authenticated nologin; grant usage on schema public, extensions, auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;`);
await db.exec(fs.readFileSync(P + 'supabase/schema.sql', 'utf8'));
const as = async (role, uid, sql, params = []) => { await db.exec(`reset role; select set_config('request.jwt.claim.sub','${uid || ''}',false); set role ${role};`); try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role'); } };
const [real] = await as('authenticated', T1, `insert into classes(name) values ('G6a') returning id`);
for (const c of demo) {
  const r = (await as('authenticated', T1, `select teacher_demo_load($1::jsonb) j`, [JSON.stringify(c)]))[0].j;
  ok(r.students === c.students.length && r.sprints === c.students.reduce((a, s) => a + s.sprints.length, 0), `${c.name}: ${r.students} Kinder, ${r.sprints} Sprints geladen`);
}
const cl = await as('authenticated', T1, `select id, name, is_demo, paper, jsonb_array_length(schedule) n from classes order by created_at`);
ok(cl.length === 3 && cl.filter((c) => c.is_demo).length === 2 && !cl[0].is_demo && cl[1].n === 3, 'Demo-Klassen markiert, mit Stundenplan');
ok(cl[0].paper === false && cl[1].paper === false && cl[2].paper === true, 'Papier: neue Klasse aus, Demo 5a aus, Demo 6b an');
ok((await db.query(`select count(*)::int n from sprints r join students s on s.id=r.student_id where s.class_id=$1 and r.medium='papier'`, [cl[1].id])).rows[0].n === 0, 'Demo 5a ohne Papierwerte');
const fm = (await db.query(`select count(*)::int n, count(distinct student_id)::int k, count(*) filter (where due <= local_today())::int d from fact_memory m join students s on s.id=m.student_id where s.class_id=$1`, [cl[1].id])).rows[0];
ok(fm.k === 24 && fm.n > 24 * 20 && fm.d > 0, `FSRS-Gedächtnis aus den Demo-Antworten: ${fm.n} Fakten, ${fm.d} heute fällig`);
const fsx = await as('authenticated', T1, `select * from teacher_fact_stats($1)`, [cl[2].id]);
ok(fsx.length > 20 && fsx.some((f) => / · /.test(f.fact)), 'Faktenanalyse hat Daten (' + fsx.length + ' Fakten)');
const slow = fsx.filter((f) => f.n >= 5).sort((a, b) => b.median_ms - a.median_ms)[0];
ok(!!slow, 'langsamster Fakt: ' + (slow && slow.fact + ' ' + slow.median_ms + ' ms'));
ok((await as('authenticated', T2, `select * from classes`)).length === 0, 'andere Lehrkraft sieht die Demo nicht');
let e = null; try { await as('anon', null, `select teacher_demo_load('{"students":[]}'::jsonb)`); } catch (x) { e = x; } ok(!!e, 'anonym nicht erlaubt');
e = null; try { await as('authenticated', T1, `select teacher_demo_load($1::jsonb)`, [JSON.stringify({ name: 'x', students: Array(41).fill({ code: 'A', set_id: 'A1', since: '2026-01-01' }) })]); } catch (x) { e = x; } ok(!!e, 'mehr als 40 Kinder abgelehnt');
ok((await as('authenticated', T2, `select teacher_demo_clear() j`))[0].j.deleted === 0, 'andere Lehrkraft löscht nichts');
const before = (await db.query(`select count(*)::int n from attempts`)).rows[0].n;
ok((await as('authenticated', T1, `select teacher_demo_clear() j`))[0].j.deleted === 2, 'Demodaten entfernt (2 Klassen)');
const left = await as('authenticated', T1, `select name from classes`);
ok(left.length === 1 && left[0].name === 'G6a', 'echte Klasse bleibt erhalten');
ok(before > 0 && (await db.query(`select count(*)::int n from attempts`)).rows[0].n === 0 && (await db.query(`select count(*)::int n from sprints`)).rows[0].n === 0, 'Sprints und Antworten mitgelöscht');

// ---------- Lehrer-App: Demo laden, Auswertung ----------
const inline = (f) => () => '<script>' + fs.readFileSync(P + 'web/' + f, 'utf8') + '</script>';
const html = fs.readFileSync(P + 'web/lehrer.html', 'utf8')
  .replace('<script src="config.js"></script>', '<script>window.SPRINT_CONFIG={supabaseUrl:"https://x.test",supabaseAnonKey:"k"}</script>')
  .replace('<script src="vendor/supabase.js"></script>', '<script>window.supabase={createClient:()=>window.__fake}</script>')
  .replace('<script src="vendor/qrcode.js"></script>', inline('vendor/qrcode.js'))
  .replace('<script src="shared.js"></script>', inline('shared.js'))
  .replace('<script src="import.js"></script>', inline('import.js'))
  .replace('<script src="demo.js"></script>', inline('demo.js'));
const T = { fact_memory: [], classes: [{ id: 'real', name: 'G6a', join_code: 'X', created_at: '0', schedule: [], is_demo: false, paper: false }], students: [], sprints: [] };
let id = 1; const rpcCalls = [];
class B { constructor(t) { this.t = t; this.f = []; this.op = 'select'; }
  select(c, o) { this.cnt = !!(o && o.count); return this } neq(k, v) { this.f.push((r) => r[k] !== v); return this } limit() { return this } insert(p) { this.op = 'insert'; this.p = Array.isArray(p) ? p : [p]; return this } update(p) { this.op = 'update'; this.p = p; return this } delete() { this.op = 'delete'; return this }
  eq(k, v) { this.f.push((r) => r[k] === v); return this } in(k, v) { this.f.push((r) => v.includes(r[k])); return this } gte(k, v) { this.f.push((r) => r[k] >= v); return this } order() { return this } range(a, b) { this.rng = [a, b]; return this } single() { return this }
  then(res, rej) { const m = T[this.t].filter((r) => this.f.every((f) => f(r))); return Promise.resolve({ data: this.rng ? m.slice(this.rng[0], this.rng[1] + 1) : m, error: null, count: this.cnt ? m.length : null }).then(res, rej); } }
const rpc = (fn, a) => {
  rpcCalls.push(fn);
  if (fn === 'teacher_load') return teacherLoad(T, a);
  if (fn === 'teacher_demo_load') {
    const c = { id: 'c' + id++, name: a.p.name, join_code: 'D', created_at: String(id), schedule: a.p.schedule, is_demo: true, paper: !!a.p.paper }; T.classes.push(c);
    a.p.students.forEach((s) => { const sid = 's' + id++; T.students.push({ id: sid, class_id: c.id, code: s.code, grp: s.grp, write_rate: s.write_rate, tap_rate: s.tap_rate, goal_paper: 0, goal_app: 0, set_id: s.set_id, stage: s.stage, since: s.since, done: s.done, diag: s.diag, has_pin: false });
      s.sprints.forEach((r) => T.sprints.push({ id: id++, student_id: sid, d: r.d, set_id: r.s, correct: r.c, errors: r.e, kind: r.k, medium: r.m, mode: r.mode || 'sprint', in_class: !!r.ic, created_at: r.d + 'T' + String(r.t).padStart(4, '0') })); });
    return { class: c.id };
  }
  if (fn === 'teacher_demo_clear') { const ids = T.classes.filter((c) => c.is_demo).map((c) => c.id); const sids = T.students.filter((s) => ids.includes(s.class_id)).map((s) => s.id); T.classes = T.classes.filter((c) => !c.is_demo); T.students = T.students.filter((s) => !sids.includes(s.id)); T.sprints = T.sprints.filter((r) => !sids.includes(r.student_id)); return { deleted: ids.length }; }
  return [];
};
const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://app.test/lehrer.html#einstellungen', pretendToBeVisual: true, beforeParse(w) {
  w.__fake = { auth: { getSession: async () => ({ data: { session: { user: { id: 't' } } } }), signOut: async () => {} }, from: (t) => new B(t), rpc: (fn, a) => Promise.resolve({ data: rpc(fn, a), error: null }) };
  w.ResizeObserver = class { constructor(cb) { this.cb = cb; } observe() { setTimeout(() => this.cb(), 0); } disconnect() {} };
  Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { get() { return 600; } }); Object.defineProperty(w.HTMLElement.prototype, 'clientHeight', { get() { return 260; } });
  w.confirm = () => true;
} });
const w = dom.window, d = w.document; const errs = [];
w.addEventListener('error', (ev) => errs.push(ev.message)); w.addEventListener('unhandledrejection', (ev) => errs.push('rej ' + ev.reason));
const click = (sel) => d.querySelector(sel).dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
await sleep(300);
ok(!!d.querySelector('[data-act=demo-load]') && !d.querySelector('[data-act=demo-clear]'), 'Knopf „Demodaten laden“, noch kein „entfernen“');
click('[data-act=demo-load]'); await sleep(1500);
ok(rpcCalls.filter((f) => f === 'teacher_demo_load').length === 2, 'zwei Klassen geladen');
ok([...d.querySelectorAll('#f-cls option')].map((o) => o.textContent).join('|') === 'G6a|Demo 5a (Demo)|Demo 6b (Demo)', 'Klassenauswahl mit Demo-Kennzeichnung');
ok(w.location.hash === '#auswertung' && d.querySelector('nav a.on').textContent === 'Auswertung', 'springt zur Auswertung');
await sleep(200);
const tiles = [...d.querySelectorAll('.tile')].map((t) => t.textContent);
ok(tiles.length === 5 && /24Kinder/.test(tiles[0]), 'Kennzahlen: ' + tiles.join(' · '));
// Demo 5a: Papier ausgeschaltet → nichts vom Papier sichtbar
const noPaper = () => !/Papier/.test([...d.querySelectorAll('main > *:not(#aw), #aw > .tiles, #aw > .grid2:first-of-type, #figs')].map((e) => e.textContent).join(' '));
ok(d.querySelector('nav a[data-v=erfassen]').hidden && noPaper(), 'ohne Papier: Reiter, Kennzahlen und Diagramme ohne Papier');
ok(/App: Median vom Ziel/.test(tiles.join(' ')), 'Kennzahlen aus App-Unterrichtssprints');
let trend = d.querySelector('#ch-trend svg');
ok(trend && trend.querySelectorAll('path').length === 1 && /App \d+ %/.test(trend.textContent) && !/Papier/.test(trend.textContent), 'Entwicklung: nur App-Linie');
ok(!d.querySelector('#ch-diag'), 'kein Papiertest-Vergleich');
// Demo 6b: Papier eingeschaltet
const sel = d.querySelector('#f-cls'); sel.value = sel.options[2].value; sel.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(400);
ok(!d.querySelector('nav a[data-v=erfassen]').hidden && /Papier eingetragen/.test(d.querySelector('#figs').textContent), 'mit Papier: Reiter und Kennzahl Papier sichtbar');
trend = d.querySelector('#ch-trend svg');
ok(trend && trend.querySelectorAll('path').length === 2 && trend.querySelectorAll('circle').length >= 12, 'Entwicklung: zwei Linien (Papier, App) mit Punkten');
ok(/Ziel/.test(trend.textContent) && /Papier \d+ %/.test(trend.textContent) && /App \d+ %/.test(trend.textContent), 'Ziellinie und direkte Beschriftung');
const bars = d.querySelector('#ch-done svg');
ok(bars && bars.querySelectorAll('path').length >= 3, 'Säulen: abgeschlossene Sätze pro Woche (' + bars.querySelectorAll('path').length + ')');
const diag = d.querySelector('#ch-diag svg');
ok(diag && diag.querySelectorAll('circle').length === 8 && /Plus/.test(diag.textContent) && /Geteilt/.test(diag.textContent), 'Eingangstest vs. Zwischentest für 4 Rechenarten');
ok(d.querySelectorAll('details.tbl tbody tr').length === 8, 'Tabellenansicht mit 8 Wochen');
await sleep(200);
const cmp = [...d.querySelectorAll('#cmp tbody tr')];
ok(cmp.length === 2 && cmp[1].classList.contains('cur') && /Demo 5a/.test(cmp[0].textContent) && /App/.test(cmp[0].textContent) && /Papier/.test(cmp[1].textContent) && cmp.every((tr) => tr.querySelector('svg path')), 'Klassenvergleich: 2 Klassen mit Verlauf, aktuelle markiert');
trend.querySelector('.hit').dispatchEvent(new w.MouseEvent('pointermove', { bubbles: true, clientX: 300, clientY: 100 }));
ok(d.querySelector('#tip').style.display === 'block' && /Woche ab/.test(d.querySelector('#tip').textContent) && /Papier/.test(d.querySelector('#tip').textContent), 'Tooltip: ' + d.querySelector('#tip').textContent);
// Fakten und Klasse funktionieren mit Demodaten
w.location.hash = 'klasse'; w.dispatchEvent(new w.HashChangeEvent('hashchange')); await sleep(100);
const klTable = () => [...d.querySelectorAll('main table')].filter(t => !t.closest('#devpanel')).pop();   // Klassentabelle (nicht die Tabellenansicht der Abweichung)
ok(klTable().querySelectorAll('tbody tr').length === 22 && /Papier/.test(klTable().querySelector('thead').textContent), 'Ansicht Klasse (6b) mit Papier-Spalte');
ok(d.querySelectorAll('#devpanel .dv').length > 0 && d.querySelectorAll('#devpanel .dv').length <= 22, 'Abweichung vom Ziel mit Demodaten (' + d.querySelectorAll('#devpanel .dv').length + ' Kinder)');
sel.value = sel.options[1].value; sel.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(300);
ok(klTable().querySelectorAll('tbody tr').length === 24 && !/Papier/.test(klTable().textContent) && /Stillstand|Kriterium/.test(d.querySelector('main').textContent), 'Ansicht Klasse (5a) ohne Papier-Spalte');
w.location.hash = 'schueler'; w.dispatchEvent(new w.HashChangeEvent('hashchange')); await sleep(150);
ok(!/Papier|Eingangs- und Halbjahrestest/.test(d.querySelector('main').textContent.replace(/Papierwert/g, '')), 'Ansicht Schüler (5a) ohne Papier und Papiertests');
w.location.hash = 'erfassen'; w.dispatchEvent(new w.HashChangeEvent('hashchange')); await sleep(100);
ok(d.querySelector('nav a.on').dataset.v === 'klasse', '„Papier erfassen“ ist ohne Papier nicht erreichbar');
// entfernen
w.location.hash = 'verwalten'; w.dispatchEvent(new w.HashChangeEvent('hashchange')); await sleep(100);
ok(!/Schreib|Ziel Papier/.test(d.querySelector('#stutab thead').textContent), 'Verwalten (5a): keine Papier-Spalten');
w.location.hash = 'verwalten'; w.dispatchEvent(new w.HashChangeEvent('hashchange')); await sleep(100);   // Papier: unter „Klasse verwalten“
const box = d.querySelector('input[data-act=paper][data-cid="' + sel.value + '"]'); box.checked = true; box.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(150);
ok(/Schreib/.test(d.querySelector('#stutab thead').textContent) && !d.querySelector('nav a[data-v=erfassen]').hidden, 'Papier in den Einstellungen einschalten zeigt alles wieder');
w.location.hash = 'einstellungen'; w.dispatchEvent(new w.HashChangeEvent('hashchange')); await sleep(100);
click('[data-act=demo-clear]'); await sleep(50); click('#modal .ok'); await sleep(300);
ok(rpcCalls.includes('teacher_demo_clear') && [...d.querySelectorAll('#f-cls option')].map((o) => o.textContent).join('|') === 'G6a', 'Demodaten entfernt, echte Klasse bleibt');
ok(errs.length === 0, 'keine Skriptfehler ' + errs.join(' | '));
process.exit();
