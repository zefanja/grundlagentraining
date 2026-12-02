// Module T, B, D, Q, N und Stufen nach FSRS-Gedächtnis: Logik (shared.js) und Schüler-App (simulierter Browser)
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { JSDOM } from 'jsdom';
import fs from 'fs';
const P = new URL('../', import.meta.url).pathname;
const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); if (!c) process.exitCode = 1; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SHARED = fs.readFileSync(P + 'web/shared.js', 'utf8');
const g = {}; new Function('globalThis', SHARED.replace(/\}\)\(typeof window[^\n]*$/, '})(globalThis);'))(g); const S = g.ST;
let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

// ---- Logik ----
const today = S.today();
for (const id of S.IDS) {
  const F = S.facts(id, null, rnd);
  const bad = F.filter(f => !(f.fmt === 'janein' ? (f.a === 'j' || f.a === 'n') : typeof f.r === 'number' && isFinite(f.r)) || S.keyOf(f).length > 16);
  if (!F.length || bad.length) ok(false, id + ': Aufgaben gültig ' + JSON.stringify(bad.slice(0, 2)));
}
ok(true, 'alle ' + S.IDS.length + ' Sätze erzeugen gültige Aufgaben (Ergebnis, Schlüssel ≤ 16 Zeichen)');
// Rechnen die Generatoren richtig? Stichprobe über den Text
const calc = t => { const x = t.replace(/−/g, '-').replace(/,/g, '.').replace(/·/g, '*').replace(/:/g, '/'); return /^[-\d.()\s*/+]+$/.test(x) ? Function('return ' + x)() : null; };
let checked = 0, wrongCalc = [];
for (const id of ['G1', 'G2', 'G3', 'G5', 'G6', 'D1', 'D2', 'D3', 'N1', 'N2']) S.facts(id, null, rnd).forEach(f => { const v = calc(f.t); if (v === null) return; checked++; if (Math.abs(v - f.r) > 1e-9) wrongCalc.push(f.t + ' = ' + f.r); });
ok(checked > 1000 && !wrongCalc.length, 'Ergebnisse stimmen (' + checked + ' Aufgaben nachgerechnet) ' + wrongCalc.slice(0, 3).join(' | '));
const T = [...S.facts('T1', null, rnd), ...S.facts('T2', null, rnd)];
ok(T.every(f => (f.a === 'j') === (+f.t.split(' ')[0] % +f.t.split(' ')[2].replace('?', '') === 0)), 'T1/T2: Ja genau dann, wenn teilbar');
ok(Math.abs(T.filter(f => f.a === 'j').length / T.length - 0.5) < 0.01, 'T1/T2: halb Ja, halb Nein');
const T4 = S.facts('T4'); ok(T4.find(f => f.t === 'Primzahl: 91?').a === 'n' && T4.find(f => f.t === 'Primzahl: 97?').a === 'j' && T4.find(f => f.t === 'Primzahl: 1?').a === 'n', 'T4: 91 nein, 97 ja, 1 nein');
ok(S.isRight({ r: 0.5 }, S.parseNum('0,50')) && S.isRight({ r: -12 }, S.parseNum('−12')) && !S.isRight({ r: -12 }, 12) && S.isRight({ fmt: 'janein', a: 'n' }, 'n'), 'Vergleich nach Wert: 0,50 = 0,5; −12; Ja/Nein');
ok(S.typedLen({ r: -12 }) === 3 && S.typedLen({ r: 0.75 }) === 4 && S.fmtNum(0.1 + 0.2) === '0,3', 'getippte Länge mit Minus und Komma, ohne Rundungsfehler');
const n2 = S.facts('N2').find(f => f.t === '(−3) · 4');
ok(S.gError(n2, 12) === 'vorzeichen' && S.gError(n2, -15) === 'fakt', 'N2: Vorzeichenfehler vs. Faktenfehler');
const d3 = S.facts('D3', null, rnd).find(f => f.t === '0,2 · 0,4');
ok(d3 && S.gError(d3, 0.8) === 'stelle' && S.gError(d3, 0.06) === 'fakt' && d3.base.t === '2 · 4', 'D3: Kommafehler vs. Faktenfehler, Grundaufgabe 2 · 4');
const d1 = S.facts('D1', null, rnd).find(f => f.lv === 2 && f.t.includes('·'));
ok(S.gError(d1, d1.r / 10) === 'stelle' && S.gError(d1, d1.r + 7) === null && S.gError({ t: '7 · 8', r: 56, s: 'M7' }, 54) === null && S.gError({ fmt: 'janein', a: 'j', s: 'T1' }, 'n') === null, 'Fehlerart: D1 ohne Grundaufgabe → stelle oder keine; 1×1 und Ja/Nein ohne Art');
ok(S.keysFor('D2').join() === ',' && S.keysFor('N1').join() === '−' && S.keysFor('T3').length === 0, 'Zusatztasten: Komma in B/D, Minus in N');

// Stufen nach Gedächtnis
const mem = d => new Map([['G2|3·7', { s: d, last: today, due: S.addDays(today, 3) }]]);
const lvOf = m => [...new Set(S.adapt(S.facts('G2', null, rnd), m).filter(f => f.key === 'G2|3·7').map(f => f.lv))].join();
ok(lvOf(new Map()) === '1' && lvOf(mem(1)) === '1' && lvOf(mem(5)) === '2' && lvOf(mem(30)) === '3', 'G2: Stufe nach Stabilität: neu/1 Tag → 1, 5 Tage → 2, 30 Tage → 3');
const old = new Map([['G2|3·7', { s: 30, last: S.addDays(today, -200), due: S.addDays(today, -170) }]]);
ok(lvOf(old) === '1', 'G2: lange nicht geübt (Erinnerung unter 85 %) → wieder Stufe 1');
const t1 = S.adapt(S.facts('T1', null, rnd), new Map([['T1|4', { s: 20, last: today, due: S.addDays(today, 20) }]]));
ok(t1.filter(f => f.key === 'T1|4').every(f => +f.t.split(' ')[0] >= 1000) && t1.filter(f => f.key === 'T1|2').every(f => +f.t.split(' ')[0] < 100), 'T1: sicher bei „durch 4“ → vierstellige Zahlen, „durch 2“ noch zweistellig');
const sp = S.sprintItems('G3', 60, rnd, new Map([['G3|7+8', { s: 20, last: today, due: S.addDays(today, 20) }]]));
const g78 = sp.filter(f => f.key === 'G3|7+8');
ok(sp.length === 60 && g78.every(f => f.lv === 3) && sp.filter(f => f.s === 'G3' && f.key !== 'G3|7+8').every(f => f.lv === 1), 'Sprint G3: sicherer Schlüssel auf Stufe 3, neue auf Stufe 1');
ok(S.facts('Q1').every(f => !f.lv) && S.adapt(S.facts('Q1'), new Map()).length === S.facts('Q1').length, 'endliche Sätze (Q1) ohne Stufen');
ok(S.keyLabel('T1|4') === 'durch 4' && S.keyLabel('D4|m-cm') === 'm → cm' && S.keyLabel('N2|3·4') === 'wie 3 · 4' && S.keyLabel('7 · 8') === '7 · 8', 'lesbare Schlüssel für die Lehrer-App');

// App-Icon und Manifest (Sattelfest)
{ const man = JSON.parse(fs.readFileSync(P + 'web/manifest.webmanifest', 'utf8'));
  const files = man.icons.map(i => i.src).concat(['icon-180.png']);
  ok(man.name === 'Sattelfest' && man.start_url === './' && files.every(f => fs.existsSync(P + 'web/' + f)) && man.icons.some(i => i.purpose === 'maskable'), 'Manifest: Name, Start, alle Icons vorhanden');
  ok(['index', 'schueler', 'lehrer'].every(f => { const h = fs.readFileSync(P + 'web/' + f + '.html', 'utf8'); return h.includes('rel="manifest"') && h.includes('href="icon.svg"') && h.includes('icon-180.png') && /<title>Sattelfest/.test(h); }), 'Alle Seiten: Titel Sattelfest, Icon und Manifest verlinkt'); }

// ---- Schüler-App ----
const db = new PGlite({ extensions: { pgcrypto } });
const T1ID = '11111111-1111-1111-1111-111111111111';
await db.exec(`create schema auth; create schema extensions; create table auth.users(id uuid primary key); insert into auth.users values ('${T1ID}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
create role anon nologin; create role authenticated nologin; grant usage on schema public, extensions, auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;`);
await db.exec(fs.readFileSync(P + 'supabase/schema.sql', 'utf8'));
const as = async (role, uid, sql, params = []) => { await db.exec(`reset role; select set_config('request.jwt.claim.sub','${uid || ''}',false); set role ${role};`); try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role'); } };
const [cls] = await as('authenticated', T1ID, `insert into classes(name) values ('7a') returning *`);
let html = fs.readFileSync(P + 'web/schueler.html', 'utf8');
html = html.replace('<script src="config.js"></script>', '<script>window.SPRINT_CONFIG={supabaseUrl:"https://x.test",supabaseAnonKey:"k"}</script>')
  .replace('<script src="shared.js"></script>', '<script>' + SHARED + '</script>');
async function student(code, set) {
  const [st] = await as('authenticated', T1ID, `insert into students(class_id,code,set_id,stage,tap_rate,placed) values ($1,$2,$3,1,120,jsonb_build_array(left($3,1))) returning *`, [cls.id, code, set]);
  const pin = (await as('authenticated', T1ID, `select teacher_new_pin($1) j`, [st.id]))[0].j.pin;
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://app.test/schueler.html#p=' + pin, pretendToBeVisual: true, beforeParse(w) {
    let clock = 0; w.__clock = v => clock = v; w.__adv = d => clock += d; w.performance.now = () => clock;
    w.requestAnimationFrame = cb => setTimeout(() => cb(clock), 5); w.cancelAnimationFrame = id => clearTimeout(id);
    w.fetch = async (url, opts) => { const fn = url.split('/rpc/')[1]; const a = JSON.parse(opts.body); const keys = Object.keys(a);
      const sql = `select public.${fn}(${keys.map((k, i) => k + '=>$' + (i + 1) + (k === 'p_attempts' ? '::jsonb' : '')).join(',')}) j`;
      const rows = await as('anon', null, sql, keys.map(k => k === 'p_attempts' ? JSON.stringify(a[k]) : a[k])); return { ok: true, status: 200, json: async () => rows[0].j }; };
  } });
  const w = dom.window, d = w.document, errs = []; w.addEventListener('error', e => errs.push(e.message));
  const press = k => { const b = d.querySelector(`.pad button[data-k="${k}"]`); if (!b) throw new Error('keine Taste ' + k + ' in ' + d.body.textContent.slice(0, 80)); b.dispatchEvent(new w.MouseEvent('pointerdown', { bubbles: true })); };
  const prob = () => d.querySelector('#prob').textContent;
  await sleep(700);
  return { st, w, d, errs, press, prob, start: async () => { w.__clock(0); d.querySelector('#go').click(); await sleep(2700); }, end: async () => { w.__adv(60001); await sleep(700); } };
}
const fig = d => d.body.textContent.replace(/\s/g, '');
const atts = async id => (await db.query(`select a.fact, a.set_id, a.given, a.given_t, a.err, a.ok from attempts a join sprints s on s.id = a.sprint_id where s.student_id = $1 order by a.id`, [id])).rows;
const solveYN = t => { let m = t.match(/^(\d+) durch (\d+)\?$/); if (m) return +m[1] % +m[2] === 0 ? 'j' : 'n'; m = t.match(/^Primzahl: (\d+)\?$/); const n = +m[1]; if (n < 2) return 'n'; for (let k = 2; k * k <= n; k++) if (n % k === 0) return 'n'; return 'j'; };

// T1: Ja/Nein-Tasten, falsche Antworten werden abgezogen
{
  const A = await student('T1K', 'T1'); await A.start();
  ok(A.d.querySelector('.pad.yn') && A.d.querySelectorAll('.pad.yn button').length === 2 && !A.d.querySelector('.pad button[data-k="ok"]'), 'T1: Ja/Nein-Tasten statt Ziffern');
  for (let i = 0; i < 10; i++) { const t = A.prob(), r = solveYN(t); A.w.__adv(1500); A.press(i < 2 ? (r === 'j' ? 'n' : 'j') : r); }
  await A.end();
  ok(/6richtig2Fehler/.test(fig(A.d)) && /2falscheJa\/Nein-Antwortenabgezogen/.test(fig(A.d)), 'T1: 8 richtig, 2 falsch → zählt 6 (2 abgezogen)');
  const a = await atts(A.st.id);
  ok(a.length === 10 && a.every(x => x.fact.startsWith('T1|') && (x.given_t === 'j' || x.given_t === 'n') && x.given === null), 'DB: Ja/Nein als Text, Schlüssel T1|Teiler ' + JSON.stringify(a[0]));
  A.d.querySelector('#rep').click(); await sleep(100);
  ok(/Endziffer|Letzte zwei Ziffern/.test(A.d.body.textContent), 'T1: Reparatur zeigt die Begründung');
  ok(A.errs.length === 0, 'T1: keine Skriptfehler ' + A.errs.join('|'));
}
// T3: Ziffern im T-Modul, Ja/Nein-Aufgaben aus T1/T2 dazwischen wechseln die Tastatur
{
  const A = await student('T3K', 'T3'); await A.start();
  let kinds = new Set();
  for (let i = 0; i < 16; i++) {
    const t = A.prob(); A.w.__adv(1500);
    if (A.d.querySelector('.pad.yn')) { kinds.add('yn'); A.press(solveYN(t)); continue; }
    kinds.add('num'); let m = t.match(/^(\d+) = (\d+) · /), r = m ? +m[1] / +m[2] : calc(t.split(' =')[0]);
    for (const c of String(r)) A.press(c);
  }
  await A.end();
  ok(kinds.has('yn') && kinds.has('num') && /16richtig0Fehler/.test(fig(A.d)), 'T3-Sprint: Tastatur wechselt zwischen Ziffern und Ja/Nein, 16 richtig');
  ok(A.errs.length === 0, 'T3: keine Skriptfehler ' + A.errs.join('|'));
}
// D2: Komma-Taste, Nachwarten, 1,10 = 1,1
{
  const A = await student('D2K', 'D2'); await A.start();
  ok(A.d.querySelector('.pad button[data-k=","]'), 'D2: Komma-Taste');
  const typeNum = v => { for (const c of S.fmtNum(v)) A.press(c); };
  let t = A.prob().split(' =')[0], r = calc(t); A.w.__adv(1500); typeNum(r);
  ok(A.prob().startsWith(t + ' ='), 'D2: nach der letzten Ziffer kurzes Nachwarten (' + t + ' = ' + S.fmtNum(r) + ')');
  { const t0 = Date.now(); while (A.prob().startsWith(t + ' =') && Date.now() - t0 < 5000) await sleep(50); }   // bis zu 5 s (langsame Rechner)
  ok(!A.prob().startsWith(t + ' ='), 'D2: dann ohne OK weiter');
  t = A.prob().split(' =')[0]; r = calc(t); A.w.__adv(1500); typeNum(r); if (!S.fmtNum(r).includes(',')) A.press(','); A.press('0'); await sleep(50);   // 1,10 statt 1,1
  // Ergebnis unter 1 ohne führende 0 tippen (,3 → 0,3); andere Aufgaben normal mit OK
  let n = 2, comma = null;
  for (let i = 0; i < 40 && !comma; i++, n++) {
    t = A.prob().split(' =')[0]; r = calc(t); A.w.__adv(1500);
    if (r > 0 && r < 1) { comma = t; A.press(','); for (const c of S.fmtNum(r).split(',')[1]) A.press(c); A.press('ok'); }
    else { for (const c of S.fmtNum(r)) A.press(c); A.press('ok'); }
  }
  await A.end();
  const a = await atts(A.st.id);
  ok(a.length === n && a.every(x => x.ok), 'D2: 1,10 zählt wie 1,1; ,3 wird 0,3 (' + n + ' Antworten, alle richtig) ' + JSON.stringify(a.filter(x => !x.ok)));
  ok(!!comma && a.some(x => x.given_t && x.given_t.includes(',')), 'DB: Kommazahl als Text gespeichert (' + comma + ')');
  ok(A.errs.length === 0, 'D2: keine Skriptfehler ' + A.errs.join('|'));
}
// N2: Minus-Taste, Vorzeichenfehler zählt nicht bei der Grundaufgabe, Faktenfehler schon
{
  const A = await student('N2K', 'N2'); await A.start();
  ok(A.d.querySelector('.pad button[data-k="−"]'), 'N2: Minus-Taste');
  const typeNum = v => { const s = S.fmtNum(v); if (s.startsWith('−')) A.press('−'); for (const c of s.replace('−', '')) A.press(c); A.press('ok'); };
  const items = [];
  for (let i = 0; i < 3; i++) { const t = A.prob().split(' =')[0], r = calc(t); items.push(t); A.w.__adv(1500); typeNum(i === 0 ? -r : i === 1 ? r + (r < 0 ? -1 : 1) : r); }
  await A.end();
  const a = await atts(A.st.id);
  const nAtt = a.filter(x => x.set_id[0] === 'N'), base = a.filter(x => 'AM'.includes(x.set_id[0]));
  ok(nAtt.map(x => x.ok).join() === 'false,false,true', 'N-Sprint: Vorzeichen falsch, Betrag falsch, richtig (' + items.join(' | ') + ')');
  ok(base.length === 1 && !base[0].ok, 'N-Sprint: nur der Faktenfehler zählt auch bei der Grundaufgabe ' + JSON.stringify(base));
  ok(nAtt.map(x => x.err || '-').join() === 'vorzeichen,fakt,-' && base[0].err === null, 'DB: Fehlerart gespeichert (vorzeichen, fakt; Grundaufgabe ohne Art)');
  const st = await as('authenticated', T1ID, `select fact, errors, e_fakt, e_stelle, e_vz from teacher_fact_stats($1, $2)`, [cls.id, A.st.id]);
  const sum = k => st.reduce((t, r) => t + r[k], 0);
  ok(sum('e_vz') === 1 && sum('e_fakt') === 1 && sum('e_stelle') === 0, 'teacher_fact_stats: Fehler nach Art ' + JSON.stringify(st.filter(r => r.errors)));
  ok(A.errs.length === 0, 'N2: keine Skriptfehler ' + A.errs.join('|'));
}
// B1: Brüche gestapelt, fehlender Zähler
{
  const A = await student('B1K', 'B1'); await A.start();
  let fr = false;
  for (let i = 0; i < 6; i++) { if (A.d.querySelector('#prob .fr')) fr = true; const t = A.prob(); A.w.__adv(1500);
    const f = S.facts('B1').find(x => S.fmtNum(x.r) !== '' && (x.t.includes('▢') ? t.startsWith(x.t.split('▢')[0].replace(/\/.*/, '')) && t.replace(/\s/g, '').startsWith(x.t.split(' =')[0].replace(/\s/g, '')) : t.replace(/\s/g, '').startsWith(x.t.replace('/', ''))));
    for (const c of S.fmtNum(f.r)) A.press(c); A.press('ok'); }
  await A.end();
  ok(fr, 'B1: Brüche gestapelt angezeigt');
  ok(/6richtig0Fehler/.test(fig(A.d)), 'B1: 6 richtig');
  ok(A.errs.length === 0, 'B1: keine Skriptfehler ' + A.errs.join('|'));
}
// Nachtest: eine Woche nach dem ersten Tipptest; fürs Ziel zählt der Median (höchstens −10 %)
{
  const dom2 = await student('TPK2', 'M3');   // Kind mit Tipptempo 120; der Test liegt 8 Tage zurück
  await db.query(`insert into sprints(student_id,d,set_id,correct,errors,kind,medium,mode,in_class) values ($1, local_today() - 8, 'M3', 120, 0, 'T', 'app', 'tipp', false)`, [dom2.st.id]);
  // Seite neu aufbauen: Zustand wird beim Start geladen
  dom2.d.querySelector('#out').click(); await sleep(400);
  const pin = (await as('authenticated', T1ID, `select teacher_new_pin($1) j`, [dom2.st.id]))[0].j.pin;
  const pinEl = dom2.d.querySelector('#pin'); pinEl.value = pin; pinEl.dispatchEvent(new dom2.w.Event('input', { bubbles: true })); await sleep(700);
  ok(/Noch einmal: der Tipptest/.test(dom2.d.body.textContent) && /Mittelwert deiner letzten drei Tests/.test(dom2.d.body.textContent) && !dom2.d.querySelector('#go'), 'Nachtest nach einer Woche: Erklärung, vor dem Sprint');
  dom2.d.querySelector('#tipp').click(); await sleep(2700);
  dom2.w.__clock(0); for (let i = 0; i < 20; i++) dom2.press(dom2.d.querySelector('#tg').textContent);
  dom2.w.__adv(30001); await sleep(500);
  ok(/Tipptest: 40 Ziffern/.test(dom2.d.body.textContent) && /Mittelwert deiner letzten Tests: 108/.test(dom2.d.body.textContent) && dom2.d.querySelector('#go'), 'gemessen 40, fürs Ziel zählt 108 (Median, höchstens −10 %): ' + (dom2.d.body.textContent.match(/Tipptest:[^.]*\.[^.]*\./) || [''])[0]);
  ok(dom2.errs.length === 0, 'Nachtest: keine Skriptfehler ' + dom2.errs.join('|'));
}
process.exit();
