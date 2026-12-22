// Lehrer-App laden: eine Anfrage beim Start, ganzer Verlauf eines Kindes erst beim Ansehen
import { JSDOM } from 'jsdom'; import fs from 'fs'; import { teacherLoad } from './fake_load.mjs';
const P = new URL('../web/', import.meta.url).pathname;
const html = fs.readFileSync(P + 'lehrer.html', 'utf8')
  .replace('<script src="config.js"></script>', '<script>window.SPRINT_CONFIG={supabaseUrl:"https://x.test",supabaseAnonKey:"k"}</script>')
  .replace('<script src="vendor/supabase.js"></script>', '<script>window.supabase={createClient:()=>window.__fake}</script>')
  .replace('<script src="vendor/qrcode.js"></script>', '')
  .replace('<script src="shared.js"></script>', () => '<script>' + fs.readFileSync(P + 'shared.js', 'utf8') + '</script>');
const today = new Date().toISOString().slice(0, 10), add = (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10);
const T = { classes: [{ id: 'c1', name: '5a', join_code: 'X', created_at: '1', paper: false, schedule: [] }],
  students: [{ id: 's1', class_id: 'c1', code: 'K1', grp: 'B', write_rate: 0, tap_rate: 75, goal_paper: 0, goal_app: 0, set_id: 'A2', stage: 1, since: add(today, -10), done: [], diag: [], has_pin: true }], sprints: [] };
let id = 1;
for (let i = 200; i >= 150; i -= 10) T.sprints.push({ id: id++, student_id: 's1', d: add(today, -i), set_id: 'A1', correct: 10, errors: 0, kind: 'T', medium: 'app', mode: 'sprint', in_class: false, solo: false, created_at: add(today, -i) + 'T10' });
T.sprints.push({ id: id++, student_id: 's1', d: add(today, -2), set_id: 'A2', correct: 15, errors: 0, kind: 'T', medium: 'app', mode: 'sprint', in_class: true, solo: false, created_at: add(today, -2) + 'T10' });
T.sprints.push({ id: id++, student_id: 's1', d: today, set_id: 'A2', correct: 5, errors: 0, kind: 'T', medium: 'app', mode: 'ueben', in_class: false, solo: false, created_at: today + 'T08:00:00Z' });
const calls = [];
class B { constructor(t) { this.t = t; this.f = []; }
  select(c, o) { this.cols = c || ''; this.cnt = !!(o && o.count); return this } eq(k, v) { this.f.push(r => r[k] === v); return this } neq(k, v) { this.f.push(r => r[k] !== v); return this }
  in(k, v) { this.f.push(r => v.includes(r[k])); return this } gte(k, v) { this.f.push(r => r[k] >= v); return this } order() { return this } limit(n) { this.lim = n; return this } range(a, b) { this.rng = [a, b]; return this }
  then(res, rej) { calls.push('from:' + this.t + (this.t === 'sprints' && /^id,/.test(this.cols) ? ':verlauf' : '')); const m = T[this.t].filter(r => this.f.every(f => f(r))); let out = this.rng ? m.slice(this.rng[0], this.rng[1] + 1) : m; if (this.lim != null) out = out.slice(0, this.lim);
    return Promise.resolve({ data: JSON.parse(JSON.stringify(out)), error: null, count: this.cnt ? m.length : null }).then(res, rej); } }
const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://app.test/lehrer.html#klasse', pretendToBeVisual: true, beforeParse(w) {
  w.__fake = { auth: { getSession: async () => ({ data: { session: { user: { id: 't' } } } }), signOut: async () => {} }, from: t => new B(t),
    rpc: (fn, a) => { calls.push('rpc:' + fn); return Promise.resolve({ data: fn === 'teacher_load' ? teacherLoad(T, a) : [], error: null }); } };
  w.ResizeObserver = class { constructor(cb) { this.cb = cb } observe() { setTimeout(() => this.cb(), 0) } disconnect() {} };
  Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { get() { return 700 } }); Object.defineProperty(w.HTMLElement.prototype, 'clientHeight', { get() { return 300 } });
} });
const w = dom.window, d = w.document, sleep = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL'), m); if (!c) process.exitCode = 1; };
await sleep(300);
ok(calls.join(',') === 'rpc:teacher_load', 'Start: genau eine Anfrage (' + calls.join(',') + ')');
ok(/1\s*heute aktiv/.test(d.querySelector('#actpanel .tiles').textContent), 'Zuletzt aktiv: Üben von heute zählt ohne eigene Anfrage');
calls.length = 0;
w.location.hash = 'schueler'; await sleep(300);
ok(calls.includes('from:sprints:verlauf'), 'Ansicht Kind: ganzer Verlauf wird nachgeladen');
const titles = [...d.querySelectorAll('#chart title')].map(t => t.textContent).join(' | ');
const old = add(today, -200).split('-');
ok(titles.includes(' ' + +old[2] + '.' + +old[1] + '.'), 'Diagramm zeigt auch alte Einträge (' + titles.slice(0, 60) + ' …)');
calls.length = 0; w.location.hash = 'klasse'; await sleep(100); w.location.hash = 'schueler'; await sleep(200);
ok(!calls.includes('from:sprints:verlauf'), 'Verlauf wird pro Kind nur einmal geladen');
// Datenbank noch ohne teacher_load (schema.sql nicht neu ausgeführt): App lädt wie früher und weist darauf hin
const dom2 = new JSDOM(html, { runScripts: 'dangerously', url: 'https://app.test/lehrer.html#klasse', pretendToBeVisual: true, beforeParse(w) {
  w.__fake = { auth: { getSession: async () => ({ data: { session: { user: { id: 't' } } } }), signOut: async () => {} }, from: t => new B(t),
    rpc: fn => Promise.resolve(fn === 'teacher_load' ? { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.teacher_load' } } : { data: [], error: null }) };
  w.ResizeObserver = class { constructor(cb) { this.cb = cb } observe() {} disconnect() {} };
} });
await sleep(300);
const d2 = dom2.window.document;
ok(/K1/.test(d2.querySelector('#main').textContent) && /schema\.sql/.test(d2.querySelector('#status').textContent), 'altes Schema: Klasse wird trotzdem angezeigt, Hinweis auf schema.sql');
process.exit();
