/* Gemeinsame Logik für Lehrer- und Schüler-App: Sätze, Fakten, Sprint-Mischung, Ziele. */
(function (g) {
  'use strict';
  const DOT = '·', MINUS = '−';
  const SETS = [
    ['A1', '+0, +1, +2', 'Nachbarzahl: +1 ist die nächste Zahl, +2 die übernächste.'],
    ['A2', 'Zehnerfreunde, +10', 'Zehnerfreunde ergeben zusammen 10. +10: die Zehnerstelle wird um 1 größer.'],
    ['A3', 'Verdoppeln bis 10 + 10', 'Doppelte zuerst sicher auswendig.'],
    ['A4', 'Fast-Verdoppeln', 'Das Doppelte der kleineren Zahl plus 1.'],
    ['A5', '+9', 'Plus 10 und dann 1 weniger.'],
    ['A6', 'Zehnerübergang mit 8 und 7', 'Erst bis zur 10 auffüllen, dann den Rest dazu.'],
    ['A7', 'Restliche Plusaufgaben', 'Nutze die Aufgabe, die du schon kannst.'],
    ['M1', DOT + '0, ' + DOT + '1, ' + DOT + '10', 'Mal 0 ist 0. Mal 1 bleibt die Zahl. Mal 10 hängt eine 0 an.'],
    ['M2', DOT + '2, ' + DOT + '5', 'Mal 2 ist verdoppeln. Mal 5 ist die Hälfte von mal 10.'],
    ['M3', DOT + '9', 'Mal 10 und dann einmal weniger.'],
    ['M4', 'Quadratzahlen', 'Ankerfakten: auswendig lernen.'],
    ['M5', DOT + '4', 'Doppelt verdoppeln.'],
    ['M6', DOT + '3', 'Mal 2 und einmal mehr.'],
    ['M7', '6 ' + DOT + ' 7, 6 ' + DOT + ' 8, 7 ' + DOT + ' 8', 'Vom Quadrat aus: eine Reihe mehr.'],
    ['R1', ': 2, : 5, : 10 mit Rest', 'Welche Zahl der Reihe liegt direkt darunter? Der Abstand ist der Rest.'],
    ['R2', ': 9, : 3 mit Rest', 'Die 9er-Reihe: 10er-Reihe und jedes Mal 1 weniger.'],
    ['R3', ': 4, : 6 mit Rest', 'Die 4er-Reihe ist das Doppelte der 2er-Reihe.'],
    ['R4', ': 7, : 8 mit Rest', 'Vom Quadrat aus: 7 ' + DOT + ' 7 = 49, 8 ' + DOT + ' 8 = 64.']
  ];
  // Division mit Rest: Teiler je Satz. Aufgabe d·q + m : d mit q = 1…9, m = 0…d−1 (bei : 10 nur Rest 2, 5, 8).
  // Ergebnis als eine Zahl: q·10 + m (7 R 5 → 75), die App setzt das R nach der ersten Ziffer selbst.
  const R_DIV = { R1: [2, 5, 10], R2: [9, 3], R3: [4, 6], R4: [7, 8] };
  const R_SET = {}; Object.keys(R_DIV).forEach(sid => R_DIV[sid].forEach(d => { R_SET[d] = sid; }));
  const IDS = SETS.map(s => s[0]);
  const setName = id => (SETS.find(s => s[0] === id) || [id, ''])[1];
  const setHint = id => (SETS.find(s => s[0] === id) || [id, '', ''])[2];
  const nextSet = id => { const i = IDS.indexOf(id); return i >= 0 && i < IDS.length - 1 ? IDS[i + 1] : id; };

  const R = n => Array.from({ length: n }, (_, i) => i);
  function candidates(sid) {
    const r11 = R(11);
    switch (sid) {
      case 'A1': return [0, 1, 2].flatMap(b => r11.map(a => [a, b]));
      case 'A2': return [1, 2, 3, 4, 5].map(a => [a, 10 - a]).concat(r11.map(a => [a, 10]));
      case 'A3': return R(8).map(i => [i + 3, i + 3]);
      case 'A4': return R(8).map(i => [i + 2, i + 3]);
      case 'A5': return r11.map(a => [a, 9]);
      case 'A6': return R(7).map(i => [8, i + 3]).concat(R(7).map(i => [7, i + 3]));
      case 'A7': return r11.flatMap(a => r11.map(b => [a, b]));
      case 'M1': return [0, 1, 10].flatMap(b => r11.map(a => [a, b]));
      case 'M2': return [2, 5].flatMap(b => r11.map(a => [a, b]));
      case 'M3': return r11.map(a => [a, 9]);
      case 'M4': return [3, 4, 6, 7, 8].map(a => [a, a]);
      case 'M5': return [3, 6, 7, 8].map(b => [4, b]);
      case 'M6': return [6, 7, 8].map(b => [3, b]);
      case 'M7': return [[6, 7], [6, 8], [7, 8]];
    }
    return [];
  }
  const PAIRS = {}, PAIR_SET = {};
  const seen = { A: new Set(), M: new Set() };
  IDS.forEach(sid => {
    const tr = sid[0], out = [];
    if (tr === 'R') { PAIRS[sid] = []; return; }
    candidates(sid).forEach(([a, b]) => {
      const k = Math.min(a, b) + ',' + Math.max(a, b);
      if (!seen[tr].has(k)) { seen[tr].add(k); out.push([Math.min(a, b), Math.max(a, b)]); PAIR_SET[tr + k] = sid; }
    });
    PAIRS[sid] = out;
  });

  // Fakt: {t: Text, r: Ergebnis, s: Satz}
  function family(sid, [a, b], op) {
    const F = [];
    if (sid[0] === 'A') {
      const s = a + b;
      F.push(['+', a + ' + ' + b, s]); if (a !== b) F.push(['+', b + ' + ' + a, s]);
      F.push(['-', s + ' ' + MINUS + ' ' + a, b]); if (a !== b) F.push(['-', s + ' ' + MINUS + ' ' + b, a]);
    } else {
      const p = a * b;
      F.push(['*', a + ' ' + DOT + ' ' + b, p]); if (a !== b) F.push(['*', b + ' ' + DOT + ' ' + a, p]);
      if (a) F.push([':', p + ' : ' + a, b]);
      if (b && a !== b) F.push([':', p + ' : ' + b, a]);
    }
    return F.filter(f => !op || f[0] === op).map(f => ({ t: f[1], r: f[2], s: sid }));
  }
  function restFacts(sid) {
    const F = [];
    (R_DIV[sid] || []).forEach(d => { for (let q = 1; q <= 9; q++) for (let m = 0; m < d; m++) if (d !== 10 || [0, 2, 5, 8].includes(m)) F.push({ t: (d * q + m) + ' : ' + d, r: q * 10 + m, s: sid, fmt: 'rest' }); });
    return F;
  }
  const facts = (sid, op) => sid[0] === 'R' ? restFacts(sid).filter(f => !op || op === ':') : (PAIRS[sid] || []).flatMap(p => family(sid, p, op));
  // Antwort als Text: 75 → „7 R 5“, ohne Rest nur „7“
  const ansText = (f, g) => { const v = g === undefined ? f.r : g; if (v == null) return ''; return f.fmt === 'rest' ? (v % 10 ? Math.floor(v / 10) + ' R ' + (v % 10) : String(Math.floor(v / 10))) : String(v); };
  // Rechenweg für die Reparatur: „6 · 7 = 42, bis 47 fehlen 5.“ bzw. „…, kein Rest.“
  function restHint(f) {
    const m = String(f.t).match(/^(\d+) : (\d+)$/); if (!m || f.fmt !== 'rest') return '';
    const x = +m[1], d = +m[2], q = Math.floor(x / d), b = d * q;
    return d + ' ' + DOT + ' ' + q + ' = ' + b + (x > b ? ', bis ' + x + (x - b === 1 ? ' fehlt 1.' : ' fehlen ' + (x - b) + '.') : ', kein Rest.');
  }

  // Text -> Satz und Familie (für die Faktenanalyse)
  // set: Satz, aus dem die Antwort stammt (nötig, weil z. B. 42 : 6 im M- und im R-Bereich vorkommt)
  function parseFact(t, set) {
    const m = String(t).match(/^(\d+) (\+|−|·|:) (\d+)$/);
    if (!m) return null;
    const x = +m[1], o = m[2], y = +m[3];
    if (o === ':' && y && ((set && set[0] === 'R') || x % y)) {
      const q = Math.floor(x / y);
      return { op: o, a: y, b: q, rem: x - y * q, track: 'R', set: R_SET[y] || set || null };
    }
    let a, b, tr;
    if (o === '+') { a = x; b = y; tr = 'A'; }
    else if (o === MINUS) { a = y; b = x - y; tr = 'A'; }
    else if (o === DOT) { a = x; b = y; tr = 'M'; }
    else { a = y; b = y ? x / y : 0; tr = 'M'; }
    const lo = Math.min(a, b), hi = Math.max(a, b);
    return { op: o, a: lo, b: hi, track: tr, set: PAIR_SET[tr + lo + ',' + hi] || null };
  }

  function shuffle(a, rnd) { rnd = rnd || Math.random; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function drawSeq(pools, rnd) {
    let items = [];
    pools.forEach(([pool, k]) => { if (!pool.length || k <= 0) return; let bag = []; while (bag.length < k) bag = bag.concat(shuffle(pool.slice(), rnd)); items = items.concat(bag.slice(0, k)); });
    for (let tries = 0; tries < 200; tries++) { shuffle(items, rnd); if (items.every((x, i) => i === 0 || x.t !== items[i - 1].t)) break; }
    return items;
  }
  // FSRS (Free Spaced Repetition Scheduler): Wahrscheinlichkeit, dass ein Fakt nach t Tagen noch sitzt.
  // Stabilität S = Tage, nach denen die Erinnerung auf 90 % gesunken ist (gleiche Formel wie im Schema).
  const fsrsR = (t, S) => Math.pow(1 + 19 / 81 * Math.max(0, t) / Math.max(S, 0.01), -0.5);
  // Gedächtnis aus student_state: [[Fakt, Stabilität, letzte Wiederholung, fällig], …] → Map
  function memMap(rows) { const m = new Map(); (rows || []).forEach(r => m.set(r[0], { s: +r[1], last: r[2], due: r[3] })); return m; }
  // Reihenfolge für die Wiederholung: fällige Fakten (niedrigste Erinnerung zuerst), dann nie geübte, dann sichere
  function byMemory(pool, mem, rnd, day) {
    const t = dnum(day || today()), due = [], fresh = [], safe = [];
    pool.forEach(f => {
      const c = mem.get(f.t);
      if (!c) fresh.push(f);
      else { const r = fsrsR(t - dnum(c.last), c.s); (c.due <= (day || today()) ? due : safe).push({ f, r }); }
    });
    due.sort((a, b) => a.r - b.r); safe.sort((a, b) => a.r - b.r);
    return due.map(x => x.f).concat(shuffle(fresh, rnd), safe.map(x => x.f));
  }
  function takeRanked(list, k) { const out = []; for (let i = 0; out.length < k && list.length; i++) out.push(list[i % list.length]); return out; }

  // Wie auf den Sprintblättern: 50 % Satz, 30 % zwei Sätze davor, 20 % ältere, bei M zusätzlich 4 Plus/Minus pro 60.
  // Mit Gedächtnis (mem, aus FSRS) kommen bei den 30 % und 20 % zuerst die fälligen Fakten dran statt zufälliger.
  // R-Sätze: im aktuellen Satz 20 % Aufgaben ohne Rest, dazu 6 von 60 Malaufgaben zur Erhaltung (fällige zuerst).
  function sprintItems(sid, n, rnd, mem) {
    n = n || 60;
    const i = IDS.indexOf(sid), tr = sid[0];
    const track = IDS.slice(0, Math.max(i, 0)).filter(x => x[0] === tr);
    const cur = facts(sid), prev = track.slice(-2).flatMap(x => facts(x)), old = track.slice(0, -2).flatMap(x => facts(x));
    const scr = tr === 'M' ? Math.round(n * 4 / 60) : tr === 'R' ? Math.round(n * 6 / 60) : 0;
    const w = tr === 'R'
      ? [[cur.filter(f => f.r % 10), 40], [cur.filter(f => !(f.r % 10)), 10], [prev, prev.length ? 30 : 0], [old, old.length ? 20 : 0]]
      : [[cur, 50], [prev, prev.length ? 30 : 0], [old, old.length ? 20 : 0]];
    const nCur = tr === 'R' ? 2 : 1;   // Töpfe des aktuellen Satzes (ohne Gedächtnis-Auswahl)
    const tot = w.reduce((s, x) => s + x[1], 0), m = n - scr;
    const counts = w.map(x => Math.round(m * x[1] / tot)); counts[0] += m - counts.reduce((s, x) => s + x, 0);
    let pools = w.map((x, k) => [x[0], counts[k]]);
    if (scr) pools.push([tr === 'M' ? IDS.filter(x => x[0] === 'A').flatMap(x => facts(x)) : IDS.filter(x => x[0] === 'M').flatMap(x => facts(x, '*')).filter(f => f.t.split(' ' + DOT + ' ').every(v => v >= 2 && v <= 9)), scr]);
    if (mem && mem.size) {
      // feste Auswahl für Wiederholungs-Töpfe, Mischen der Reihenfolge übernimmt drawSeq
      pools = pools.map(([pool, k], i) => i < nCur || !pool.length || k <= 0 ? [pool, k] : [takeRanked(byMemory(pool, mem, rnd), k), k]);
    }
    return drawSeq(pools, rnd);
  }

  // Ziele in richtigen Aufgaben pro Minute
  const goalPaper = s => s.goal_paper || (s.write_rate ? Math.round(s.write_rate / 2.5) : 30);
  // App: pro Aufgabe ~1,7 Ziffern + 1× OK = 2,7 Tipps; gleiche Zwei-Drittel-Regel -> Tipptempo / 4
  const goalApp = s => s.goal_app || (s.tap_rate ? Math.max(10, Math.round(s.tap_rate / 4)) : goalPaper(s));

  const pad = n => String(n).padStart(2, '0');
  const isoLocal = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => isoLocal(new Date());
  const dnum = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
  const addDays = (s, n) => new Date((dnum(s) + n) * 864e5).toISOString().slice(0, 10);
  const wday = s => new Date(dnum(s) * 864e5).getUTCDay();
  const fmtDate = s => ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][wday(s)] + ' ' + (+s.slice(8, 10)) + '.' + (+s.slice(5, 7)) + '.';
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  g.ST = { DOT, MINUS, SETS, IDS, R_DIV, setName, setHint, nextSet, PAIRS, family, facts, ansText, restHint, parseFact, shuffle, sprintItems, fsrsR, memMap, byMemory, goalPaper, goalApp, today, dnum, addDays, wday, fmtDate, esc, pad };
})(typeof window !== 'undefined' ? window : globalThis);
