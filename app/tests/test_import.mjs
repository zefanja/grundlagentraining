// Import einer Klassenliste: Excel/CSV lesen, zufällige Kürzel, Namen gehen NIE an Supabase,
// Zuordnungsliste als Druck/PDF und CSV.
import { JSDOM } from 'jsdom'; import fs from 'fs'; import { teacherLoad } from './fake_load.mjs';
const P = new URL('../web/', import.meta.url).pathname;
const FIX = new URL('./fixtures/', import.meta.url).pathname;
const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); if (!c) process.exitCode = 1; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const inline = (f) => () => '<script>' + fs.readFileSync(P + f, 'utf8') + '</script>';

let html = fs.readFileSync(P + 'lehrer.html', 'utf8')
  .replace('<script src="config.js"></script>', '<script>window.SPRINT_CONFIG={supabaseUrl:"https://x.test",supabaseAnonKey:"k"}</script>')
  .replace('<script src="vendor/supabase.js"></script>', '<script>window.supabase={createClient:()=>window.__fake}</script>')
  .replace('<script src="vendor/qrcode.js"></script>', inline('vendor/qrcode.js'))
  .replace('<script src="shared.js"></script>', inline('shared.js'))
  .replace('<script src="import.js"></script>', inline('import.js'));

const T = { classes: [{ id: 'c1', name: '6a', join_code: 'K7M3QX', created_at: '1', schedule: [] }],
  students: [{ id: 's1', class_id: 'c1', code: 'AB23', grp: 'B', write_rate: 0, tap_rate: 0, goal_paper: 0, goal_app: 0, set_id: 'A1', stage: 1, since: '2026-11-01', done: [], diag: [], has_pin: true }], sprints: [] };
const sent = []; let id = 1;
class B { constructor(t) { this.t = t; this.f = []; this.op = 'select'; this.p = null; this.one = false; }
  select() { return this } neq() { return this } limit() { return this } insert(p) { this.op = 'insert'; this.p = Array.isArray(p) ? p : [p]; return this } update(p) { this.op = 'update'; this.p = p; return this } delete() { this.op = 'delete'; return this }
  eq(k, v) { this.f.push((r) => r[k] === v); return this } in(k, v) { this.f.push((r) => v.includes(r[k])); return this } gte() { return this } order() { return this } range() { return this } single() { this.one = true; return this }
  exec() { const tb = T[this.t]; if (this.p) sent.push(JSON.stringify({ t: this.t, op: this.op, p: this.p }));
    if (this.op === 'insert') { const rows = this.p.map((r) => ({ id: 'n' + id++, grp: 'B', write_rate: 0, tap_rate: 0, goal_paper: 0, goal_app: 0, set_id: 'A1', stage: 1, since: '2026-11-30', done: [], diag: [], has_pin: false, ...r })); tb.push(...rows); return this.one ? rows[0] : rows; }
    return tb.filter((r) => this.f.every((f) => f(r))); }
  then(res, rej) { return Promise.resolve({ data: this.exec(), error: null }).then(res, rej); } }
const blobs = []; let printed = 0;
const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://app.test/lehrer.html#verwalten', pretendToBeVisual: true, beforeParse(w) {
  w.__fake = { auth: { getSession: async () => ({ data: { session: { user: { id: 't' } } } }), signOut: async () => {} }, from: (t) => new B(t),
    rpc: (fn, a) => { if (fn === 'teacher_load') return Promise.resolve({ data: teacherLoad(T, a), error: null }); if (fn !== 'teacher_reminder_info') sent.push(JSON.stringify({ rpc: fn, a })); /* reine Leseabfrage der Verwaltungsseite zählt nicht */ return Promise.resolve({ data: fn === 'teacher_new_pin' ? { pin: String(10000000 + id++) } : [], error: null }); } };
  w.DecompressionStream = globalThis.DecompressionStream; w.Response = globalThis.Response; w.TextDecoder = globalThis.TextDecoder;
  w.ResizeObserver = class { observe() {} disconnect() {} };
  w.print = () => printed++;
  w.URL.createObjectURL = (b) => { blobs.push(b); return 'blob:x'; };
  w.HTMLAnchorElement.prototype.click = function () {};
} });
const w = dom.window, d = w.document; const errs = [];
w.addEventListener('error', (e) => errs.push(e.message)); w.addEventListener('unhandledrejection', (e) => errs.push('rej ' + e.reason));
const click = (sel) => d.querySelector(sel).dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const choose = async (name, bytes) => {
  const inp = d.querySelector('#imp-file');
  const u8 = new Uint8Array(bytes);
  Object.defineProperty(inp, 'files', { configurable: true, value: [{ name, arrayBuffer: async () => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) }] });
  inp.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(300);
};
await sleep(300);
ok(!!d.querySelector('#imp-file'), 'Import-Feld unter Verwalten');

// 1) Excel-Datei wie die Klassentabelle (lfd.Nr. | Name | Vorname), mit Leerzeile
await choose('klassenliste.xlsx', fs.readFileSync(FIX + 'klassenliste.xlsx'));
const rows = [...d.querySelectorAll('#imptab tbody tr')].map((tr) => [...tr.children].map((td) => td.textContent));
ok(rows.length === 5, 'xlsx: 5 Kinder erkannt, Leerzeile und Zusatzangaben (Klasse:, Gesamt:, Klassenlehrer: …) ignoriert (' + rows.length + ')');
ok(!rows.some((r) => /Klasse|Gesamt|Klassen|Eltern|Stand/.test(r.join(' '))), 'keine Fußzeilen in der Vorschau');
ok(rows[0][1] === 'Müller' && rows[0][2] === 'Anna-Lena' && rows[4][1] === 'Nguyễn' && rows[4][2] === 'Thảo', 'xlsx: Umlaute und Sonderzeichen korrekt');
ok(rows.map((r) => r[0]).join(',') === '1,2,3,4,5', 'xlsx: lfd. Nr. übernommen');
const codes = rows.map((r) => r[3]);
ok(codes.every((c) => /^[A-HJKMNP-Z]{2}[2-9]{2}$/.test(c)), 'Kürzel zufällig im Format KX47: ' + codes.join(' '));
ok(new Set(codes).size === 5 && !codes.includes('AB23'), 'Kürzel eindeutig, kein Konflikt mit vorhandenem Kind');
ok(sent.length === 0, 'Beim Lesen der Datei wird nichts gesendet');

click('[data-act=imp-reroll]'); await sleep(50);
const codes2 = [...d.querySelectorAll('#imptab tbody tr td.code')].map((td) => td.textContent);
ok(codes2.join() !== codes.join(), 'Kürzel neu würfeln');

click('[data-act=imp-go]'); await sleep(300);
const names = ['Müller', 'Anna-Lena', 'Özdemir', 'Emre', 'Weiß', 'Jörg', 'Test', 'Böse', 'Nguyễn', 'Thảo'];
const wire = sent.join('\n');
ok(names.every((n) => !wire.includes(n) && !wire.includes(JSON.stringify(n).slice(1, -1))), 'Keine Namen an Supabase gesendet');
const ins = sent.map((x) => JSON.parse(x)).find((x) => x.op === 'insert');
ok(ins && ins.p.length === 5 && ins.p.every((r) => Object.keys(r).sort().join() === 'class_id,code'), 'Insert enthält nur class_id und Kürzel');
ok(sent.filter((x) => x.includes('teacher_new_pin')).length === 5, '5 PINs erzeugt');
ok(d.querySelectorAll('#stutab tbody tr[data-sid]').length === 6, 'Kinder in der Tabelle');
ok(/Zuordnungsliste jetzt sichern/.test(d.body.textContent), 'Hinweis: Zuordnungsliste sichern');

click('[data-act=roster-print]'); await sleep(50);
const pr = d.querySelector('#print .roster');
ok(printed === 1 && pr && /Müller/.test(pr.textContent) && codes2.every((c) => pr.textContent.includes(c)) && /Klasse 6a/.test(pr.textContent), 'Zuordnungsliste gedruckt (Namen, Kürzel, Klasse)');
ok(!/\d{4} \d{4}/.test([...pr.querySelectorAll('td')].map((t) => t.textContent).join(' ')), 'Zuordnungsliste enthält keine PINs');

click('[data-act=roster-csv]'); await sleep(50);
const csv = blobs.length ? await new Promise((r) => { const fr = new w.FileReader(); fr.onload = () => r(fr.result); fr.readAsText(blobs[0]); }) : '';
const lines = csv.replace(/^\uFEFF/, '').split('\r\n');
const bom = blobs.length ? new Uint8Array(await new Promise((r) => { const fr = new w.FileReader(); fr.onload = () => r(fr.result); fr.readAsArrayBuffer(blobs[0]); })).slice(0, 3).join() : '';
ok(bom === '239,187,191' && lines[0] === 'Nr.;Name;Vorname;Kürzel;Klasse', 'CSV mit BOM und Kopfzeile');
ok(lines.length === 6 && lines[1].startsWith('1;Müller;Anna-Lena;'), 'CSV-Zeilen: ' + lines[1]);
ok(lines.some((l) => l.startsWith("4;'=Test;Böse;")), 'CSV: Formel-Injektion entschärft');

click('[data-act=cards]'); await sleep(1700);
ok(printed === 2 && d.querySelectorAll('#print .card').length === 5, 'Zugangskarten für die importierten Kinder');
{ const c0 = [...d.querySelectorAll('#print .card')].find((c) => /Anna-Lena Müller/.test(c.textContent));
  ok(c0 && c0.querySelector('.who.name').textContent === 'Anna-Lena Müller' && /Klasse 6a · Kürzel /.test(c0.querySelector('.cls').textContent) && c0.querySelector('.pin'), 'erste Karten (direkt nach dem Import): Klarname, Klasse und Kürzel, PIN');
  ok(!sent.some((x) => /Müller|Anna-Lena/.test(x)), 'Klarnamen gehen nie an Supabase'); }
// Nach „Fertig“ (Zuordnungsliste geschlossen) kennt die Seite die Namen nicht mehr: Karten nur mit Kürzel
click('[data-act=roster-close]'); await sleep(50); d.querySelector('#modal .ok').click(); await sleep(100);
click('[data-act=cards]'); await sleep(300);
ok(d.querySelectorAll('#print .card').length === 5 && !/Müller|Anna-Lena/.test(d.querySelector('#print').textContent) && /Kürzel /.test(d.querySelector('#print .who').textContent), 'spätere Karten: nur Kürzel und PIN, keine Namen');

// 2) CSV in Windows-1252 mit Titelzeilen über der Kopfzeile
const latin1 = Buffer.from('Klassenliste 6a;;\r\n;;\r\nlfd. Nr.;Nachname;Vorname\r\n1;Weiß;Jürgen\r\n2;"Groß; Klein";Zoë\r\n', 'latin1');
const people = await w.ClassImport.readClassList({ name: 'liste.csv', arrayBuffer: async () => latin1.buffer.slice(latin1.byteOffset, latin1.byteOffset + latin1.byteLength) });
ok(people.length === 2 && people[0].name === 'Weiß' && people[0].vorname === 'Jürgen' && people[1].name === 'Groß; Klein' && people[1].vorname === 'Zoë', 'CSV (Windows-1252, Semikolon, Titelzeilen) gelesen');

// 3) Fehlende Kopfzeile → verständliche Meldung, nichts angelegt
const before = sent.length;
await choose('falsch.csv', Buffer.from('a;b\n1;2\n'));
ok(/Kopfzeile mit „Name“ und „Vorname“ nicht gefunden/.test(d.querySelector('#toast').textContent) && sent.length === before, 'Meldung bei fehlender Kopfzeile');
await choose('alt.xls', Buffer.from([0xd0, 0xcf, 0x11, 0xe0]));
ok(/\.xls/.test(d.querySelector('#toast').textContent), 'Meldung bei altem .xls-Format');

ok(errs.length === 0, 'keine Skriptfehler ' + errs.join(' | '));
