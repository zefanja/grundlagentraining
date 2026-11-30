// FSRS in der Aufgabenauswahl (shared.js): fällige ältere Fakten zuerst, aktueller Satz unverändert
import { JSDOM } from 'jsdom'; import fs from 'fs';
const P = new URL('../web/', import.meta.url).pathname;
const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); if (!c) process.exitCode = 1; };
const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'dangerously' });
dom.window.eval(fs.readFileSync(P + 'shared.js', 'utf8'));
const S = dom.window.ST;
const rng = (seed) => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const t = S.today(), ago = (n) => S.addDays(t, -n);

ok(Math.abs(S.fsrsR(10, 10) - 0.9) < 1e-9 && S.fsrsR(0, 5) === 1 && S.fsrsR(30, 3) < 0.6, 'Erinnerung: 90 % nach S Tagen, sinkt danach');

// Kind in M6: vorherige Sätze M4, M5 (30 %), ältere M1–M3 (20 %)
const cur = S.facts('M6').map((f) => f.t), prev = ['M4', 'M5'].flatMap((x) => S.facts(x)).map((f) => f.t), old = ['M1', 'M2', 'M3'].flatMap((x) => S.facts(x)).map((f) => f.t);
// Gedächtnis: alle älteren Fakten sicher, außer drei überfälligen
const rows = old.concat(prev).map((f) => [f, 60, ago(5), S.addDays(t, 55)]);
const overdue = ['9 · 3', '7 · 9', '8 · 9'];
overdue.forEach((f, i) => { const r = rows.find((x) => x[0] === f); r[1] = 2 + i; r[2] = ago(20); r[3] = ago(10); });
const mem = S.memMap(rows);
let hits = 0, curN = 0, runs = 40;
for (let k = 0; k < runs; k++) {
  const items = S.sprintItems('M6', 60, rng(k + 1), mem).map((x) => x.t);
  if (overdue.every((f) => items.includes(f))) hits++;
  curN += items.filter((f) => cur.includes(f)).length;
}
ok(hits === runs, 'überfällige alte Fakten kommen in jedem Sprint dran (' + hits + '/' + runs + ')');
const base = [...Array(runs)].reduce((a, _, k) => a + S.sprintItems('M6', 60, rng(k + 1)).filter((x) => cur.includes(x.t)).length, 0);
ok(curN === base, 'Anteil aktueller Satz unverändert (' + (curN / runs).toFixed(1) + ' von 60)');
let rnd = 0; for (let k = 0; k < runs; k++) { const items = S.sprintItems('M6', 60, rng(k + 100)).map((x) => x.t); if (overdue.every((f) => items.includes(f))) rnd++; }
ok(rnd < runs / 2, 'ohne FSRS nur zufällig (' + rnd + '/' + runs + ')');

// Reihenfolge: fällig (niedrigste Erinnerung zuerst) → nie geübt → sicher
const pool = S.facts('M2');
const m2 = S.memMap([[pool[0].t, 1, ago(10), ago(9)], [pool[1].t, 5, ago(10), ago(5)], [pool[2].t, 90, ago(1), S.addDays(t, 89)]]);
const order = S.byMemory(pool, m2, rng(7)).map((f) => f.t);
ok(order[0] === pool[0].t && order[1] === pool[1].t, 'fällig zuerst, am stärksten vergessen vorn');
ok(order[order.length - 1] === pool[2].t && order.slice(2, -1).length === pool.length - 3, 'nie geübte vor sicheren');
// ohne Gedächtnis exakt wie bisher
ok(JSON.stringify(S.sprintItems('A5', 60, rng(3)).map((x) => x.t)) === JSON.stringify(S.sprintItems('A5', 60, rng(3), S.memMap([])).map((x) => x.t)), 'leeres Gedächtnis: Auswahl wie bisher');
ok(S.sprintItems('A1', 60, rng(4), mem).length === 60, 'erster Satz (ohne ältere Sätze) funktioniert');
