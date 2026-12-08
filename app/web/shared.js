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
    ['G1', 'Zehner plus und minus Zehner', 'Rechne mit Zehnern wie mit Einern: 7 + 8 = 15, also 70 + 80 = 150.'],
    ['G2', 'Zehner mal Einer', 'Rechne 3 ' + DOT + ' 7 = 21, dann hänge die 0 an: 210.'],
    ['G3', 'Zehnerübergang mit Zweistelligen', 'Die Einer rechnen wie bei 7 + 8, der Zehner wächst um 1.'],
    ['G4', 'Ergänzen auf 100', 'Erst bis zum nächsten Zehner, dann bis 100.'],
    ['G5', 'Verdoppeln und Halbieren bis 200', 'Zehner und Einer einzeln verdoppeln oder halbieren.'],
    ['G6', 'Zehner mal Zehner, durch Zehner', 'Rechne 3 ' + DOT + ' 4 = 12, dann hänge beide Nullen an: 30 ' + DOT + ' 40 = 1200.'],
    ['G7', 'Ergänzen auf 1000', 'Wie auf 100, eine Stelle weiter: erst bis zum Hunderter, dann bis 1000.'],
    ['R1', ': 2, : 5, : 10 mit Rest', 'Welche Zahl der Reihe liegt direkt darunter? Der Abstand ist der Rest.'],
    ['R2', ': 9, : 3 mit Rest', 'Die 9er-Reihe: 10er-Reihe und jedes Mal 1 weniger.'],
    ['R3', ': 4, : 6 mit Rest', 'Die 4er-Reihe ist das Doppelte der 2er-Reihe.'],
    ['R4', ': 7, : 8 mit Rest', 'Vom Quadrat aus: 7 ' + DOT + ' 7 = 49, 8 ' + DOT + ' 8 = 64.'],
    ['T1', 'Teilbar durch 2, 4, 5, 10', 'Schau auf die Endziffer. Bei 4: Gehen die letzten zwei Ziffern durch 4?'],
    ['T2', 'Teilbar durch 3, 6, 9', 'Geht die Quersumme durch 3 oder 9? Durch 6: gerade und durch 3.'],
    ['T3', 'Teilerpaare über das 1' + DOT + '1 hinaus', 'Zerlegen: 84 : 7 = 70 : 7 + 14 : 7 = 10 + 2 = 12.'],
    ['T4', 'Primzahlen bis 100', 'Geht die Zahl durch 2, 3, 5 oder 7? Dann ist sie keine Primzahl.'],
    ['T5', 'kgV (Hauptnenner)', 'Geh die Reihe der größeren Zahl durch, bis die kleinere hineinpasst.'],
    ['T6', 'ggT (Kürzen)', 'Die größte Zahl, die in beiden steckt.'],
    ['B1', 'Halbe, Viertel, Zehntel', '1/4 = 0,25 · 3/4 = 0,75 · 3/10 = 0,3'],
    ['B2', 'Fünftel, Achtel, Zwanzigstel', '1/5 = 0,2 · 1/8 = 0,125 · 1/20 = 0,05'],
    ['B3', 'Prozent', '1/4 = 25 % · 0,35 = 35 % · 1 % = 1/100'],
    ['B4', 'Kürzen und Erweitern', 'Zähler und Nenner durch dieselbe Zahl teilen oder mit ihr malnehmen.'],
    ['D1', 'Mal und durch 10, 100, 1000', 'Das Komma rückt so viele Stellen, wie die Zahl Nullen hat.'],
    ['D2', 'Zehntel plus und minus', 'Rechne mit Zehnteln wie mit Einern: 3 + 8 = 11, also 0,3 + 0,8 = 1,1.'],
    ['D3', 'Mal mit Kommazahlen', 'Erst ohne Komma rechnen, dann so viele Stellen hinter dem Komma wie beide Zahlen zusammen.'],
    ['D4', 'Größen umrechnen', '1 m = 100 cm · 1 kg = 1000 g · 1 l = 1000 ml · 1 h = 60 min'],
    ['Q1', 'Quadratzahlen 11² bis 15²', 'Ankerfakten: 12² = 144, 15² = 225.'],
    ['Q2', 'Quadratzahlen 16² bis 20², 25²', 'Ankerfakten: 16² = 256, 20² = 400, 25² = 625.'],
    ['Q3', 'Kubikzahlen und Zweierpotenzen', '2' + '¹⁰' + ' = 1024. Jede Zweierpotenz ist das Doppelte der vorigen.'],
    ['Q4', 'Zehnerpotenzen', '10 hoch 3 = 1000: so viele Nullen wie die Hochzahl.'],
    ['N1', 'Plus und minus mit negativen Zahlen', 'Plus geht auf dem Zahlenstrahl nach rechts, minus nach links. Minus eine negative Zahl wird plus.'],
    ['N2', 'Mal und geteilt mit negativen Zahlen', 'Gleiche Vorzeichen: plus. Verschiedene Vorzeichen: minus.']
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
    if (tr !== 'A' && tr !== 'M') { PAIRS[sid] = []; return; }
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

  /* ---------- Generative Module (G, T, B, D, Q, N) ----------
     Aufgabe: { t: Text, r: Ergebnis (Zahl) | a: 'j'/'n' bei Ja/Nein, s: Satz, key: Gedächtnis-Schlüssel,
                base: Grundaufgabe {t, s} (Faktenfehler zählen dort mit), lv: Stufe 1–3, hold, fmt, why }
     – Zahlen werden jedes Mal neu gewürfelt; FSRS läuft über key (z. B. „G2|3·7“), nicht über den Text.
     – lv: Schwierigkeit innerhalb eines Schlüssels. Welche Stufe kommt, entscheidet das Gedächtnis (levelOf):
       unsicher → 1, gefestigt → 2, sicher → 3. Endliche Sätze (T3–T6, B1–B3, Q) haben keine Stufen.
     – hold: Hier ist die Zahl der Nullen bzw. Stellen die Frage. Die App wartet nach der letzten Ziffer kurz auf
       eine weitere Ziffer (sonst zählte 7 statt 70 als richtig) und wertet zu kurze Antworten nach einer Pause
       (sonst ließe sich die richtige Länge durch Ausprobieren finden). Siehe schueler.html, inputKey.
     – fmt 'janein': Ja/Nein-Tasten; falsche Antworten werden im Sprint abgezogen (Raten lohnt sich nicht). */
  const HOLD = new Set(['G1', 'G2', 'G6', 'G7', 'B1', 'B2', 'B3', 'D1', 'D2', 'D3', 'D4', 'Q4', 'N1', 'N2']);
  const G_HOLD = {}; HOLD.forEach(x => { G_HOLD[x] = true; });
  const P29 = []; for (let a = 2; a <= 9; a++) for (let b = a; b <= 9; b++) P29.push([a, b]);
  const pick = (rnd, a) => a[Math.floor((rnd || Math.random)() * a.length)];
  const rint = (rnd, lo, hi) => lo + Math.floor((rnd || Math.random)() * (hi - lo + 1));
  const r6 = v => Math.round(v * 1e6) / 1e6;
  // Zahl → Text wie getippt: −12, 0,75 (ohne Tausenderpunkte)
  const fmtNum = v => v == null ? '' : (v < 0 ? MINUS : '') + String(r6(Math.abs(v))).replace('.', ',');
  // Getippter Text → Zahl
  const parseNum = b => { if (!b || b === MINUS || b === ',') return null; const v = Number(String(b).replace(MINUS, '-').replace(',', '.')); return isNaN(v) ? null : v; };
  const pl = (a, b) => a + ' + ' + b, mi = (a, b) => a + ' ' + MINUS + ' ' + b, ti = (a, b) => a + ' ' + DOT + ' ' + b, di = (a, b) => a + ' : ' + b;
  const neg = v => MINUS + v, par = v => '(' + MINUS + v + ')', F = fmtNum;
  const baseOf = t => ({ t, s: (parseFact(t) || {}).set || null });
  const SUP = n => String(n).split('').map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]).join('');
  const gcd = (a, b) => b ? gcd(b, a % b) : a;

  const GEN = {
    // ---- G: Große Zahlen ----
    G1: (add, rnd) => P29.forEach(([a, b]) => {
      const k = 'G1|' + a + '+' + b, s = a + b, H = rint(rnd, 1, 8) * 100;
      add(1, pl(a * 10, b * 10), s * 10, k, pl(a, b)); if (a !== b) add(1, pl(b * 10, a * 10), s * 10, k, pl(b, a));
      add(2, mi(s * 10, a * 10), b * 10, k, mi(s, a)); if (a !== b) add(2, mi(s * 10, b * 10), a * 10, k, mi(s, b));
      add(3, pl(H + a * 10, b * 10), H + s * 10, k, pl(a, b)); add(3, mi(H + s * 10, b * 10), H + a * 10, k, mi(s, b));
    }),
    G2: (add, rnd) => P29.forEach(([a, b]) => {
      const k = 'G2|' + a + DOT + b, [x, y] = pick(rnd, [[a, b], [b, a]]), p = x * y;   // x wird zum Zehner
      add(1, ti(x * 10, y), p * 10, k, ti(x, y)); add(1, ti(y, x * 10), p * 10, k, ti(y, x));
      add(2, di(p * 10, y), x * 10, k, di(p, y)); add(2, di(p * 10, x * 10), y, k, di(p, x));
      add(3, ti(x * 100, y), p * 100, k, ti(x, y)); add(3, di(p * 100, y), x * 100, k, di(p, y));
    }),
    G3: (add, rnd) => P29.filter(([a, b]) => a + b > 10).forEach(([a, b]) => {
      const k = 'G3|' + a + '+' + b;
      [[a, b], [b, a]].forEach(([x, y], i) => {
        if (i && a === b) return;
        const T1 = rint(rnd, 1, 3), T2 = rint(rnd, 4, 8);
        add(1, pl(T1 * 10 + x, y), T1 * 10 + x + y, k, pl(x, y));
        add(2, pl(y, T2 * 10 + x), T2 * 10 + x + y, k, pl(y, x)); add(2, pl(T2 * 10 + x, y), T2 * 10 + x + y, k, pl(x, y));
        add(3, mi(T2 * 10 + x + y, y), T2 * 10 + x, k, mi(x + y, y));
      });
    }),
    G4: add => { for (let x = 11; x <= 89; x++) {
      const k = 'G4|' + (x % 10 ? 'e' + x % 10 : 'z' + x / 10);
      add(1, x + ' + ▢ = 100', 100 - x, k); add(2, mi(100, x), 100 - x, k);
      add(3, (100 + x) + ' + ▢ = 200', 100 - x, k); add(3, mi(200, 100 + x), 100 - x, k);
    } },
    G5: add => { for (let x = 11; x <= 99; x++) {
      const k = 'G5|' + (Math.floor(x / 10) % 2 ? 'u' : 'g') + x % 10;   // ungerader/gerader Zehner, Einer
      const lv = x < 50 ? 1 : 2;
      add(lv, ti(2, x), 2 * x, k); add(lv, ti(x, 2), 2 * x, k); add(3, di(2 * x, 2), x, k);
    } },
    G6: (add, rnd) => P29.forEach(([a, b]) => {
      const k = 'G6|' + a + DOT + b, p = a * b;
      add(1, ti(a * 10, b * 10), p * 100, k, ti(a, b));
      add(2, pick(rnd, [ti(a, b * 100), ti(a * 100, b)]), p * 100, k, ti(a, b));
      add(3, di(p * 100, b * 10), a * 10, k, di(p, b)); add(3, di(p * 100, a * 10), b * 10, k, di(p, a));
      add(3, di(p * 10, a * 10), b, k, di(p, a));
    }),
    G7: (add, rnd) => { for (let x = 110; x <= 890; x += 10) {
      const k = 'G7|' + (x % 100 ? 'z' + (x / 10) % 10 : 'h'), y = x + rint(rnd, 1, 9);
      add(1, x + ' + ▢ = 1000', 1000 - x, k); add(2, mi(1000, x), 1000 - x, k);
      add(3, y + ' + ▢ = 1000', 1000 - y, k);
    } },

    // ---- T: Teiler und Vielfache ----
    T1: (add, rnd) => [2, 4, 5, 10].forEach(d => [[10, 99], [100, 999], [1000, 9999]].forEach(([lo, hi], i) => {
      for (let j = 0; j < 8; j++) {
        const yes = j % 2 === 0; let n;
        do { n = rint(rnd, lo, hi); } while ((n % d === 0) !== yes);
        const e = n % 10, z = n % 100;
        const why = d === 4 ? 'Letzte zwei Ziffern: ' + z + (yes ? ' geht' : ' geht nicht') + ' durch 4.'
          : 'Endziffer ' + e + (d === 2 ? (yes ? ' ist gerade.' : ' ist ungerade.') : d === 5 ? (yes ? '.' : ': weder 0 noch 5.') : (yes ? '.' : ': keine 0.'));
        add(i + 1, n + ' durch ' + d + '?', null, 'T1|' + d, null, { fmt: 'janein', a: yes ? 'j' : 'n', why });
      }
    })),
    T2: (add, rnd) => [3, 6, 9].forEach(d => [[10, 99], [100, 999], [1000, 9999]].forEach(([lo, hi], i) => {
      for (let j = 0; j < 8; j++) {
        const yes = j % 2 === 0; let n;
        do { n = rint(rnd, lo, hi); } while ((n % d === 0) !== yes);
        const ds = String(n).split(''), q = ds.reduce((s, c) => s + +c, 0);
        const why = 'Quersumme ' + ds.join(' + ') + ' = ' + q + (d === 6 ? ', ' + (n % 2 ? 'ungerade' : 'gerade') : '') + '.';
        add(i + 1, n + ' durch ' + d + '?', null, 'T2|' + d, null, { fmt: 'janein', a: yes ? 'j' : 'n', why });
      }
    })),
    T3: add => { for (let a = 3; a <= 9; a++) for (let b = 11; a * b <= 100; b++) {
      const n = a * b; add(0, n + ' = ' + a + ' ' + DOT + ' ▢', b); add(0, di(n, a), b); add(0, di(n, b), a);
    } },
    T4: add => { for (let n = 1; n <= 100; n++) {
      if (n > 5 && (n % 2 === 0 || n % 5 === 0)) continue;
      let p = 0; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = d; break; }
      const prime = n > 1 && !p;
      add(0, 'Primzahl: ' + n + '?', null, null, null, { fmt: 'janein', a: prime ? 'j' : 'n',
        why: n === 1 ? '1 ist keine Primzahl.' : prime ? n + ' hat nur die Teiler 1 und ' + n + '.' : n + ' = ' + p + ' ' + DOT + ' ' + n / p + '.' });
    } },
    T5: add => { for (let x = 2; x <= 12; x++) for (let y = x + 1; y <= 12; y++) { const v = x * y / gcd(x, y); if (v <= 60) add(0, 'kgV(' + x + ', ' + y + ')', v); } },
    T6: add => { const seenT6 = new Set(); for (let g = 2; g <= 12; g++) for (let n = 2; n <= 5 && g * n <= 60; n++) for (let m = 1; m < n; m++) {
      if (gcd(m, n) !== 1) continue; const t = 'ggT(' + g * m + ', ' + g * n + ')'; if (!seenT6.has(t)) { seenT6.add(t); add(0, t, g); }
    } },

    // ---- B: Bruch, Dezimal, Prozent (Brüche: nur der fehlende Zähler wird getippt) ----
    B1: add => [[1, 2], [1, 4], [3, 4], [1, 10], [2, 10], [3, 10], [4, 10], [6, 10], [7, 10], [8, 10], [9, 10]].forEach(([p, q]) => {
      add(0, p + '/' + q, p / q); add(0, F(p / q) + ' = ▢/' + q, p);
    }),
    B2: add => [[1, 5], [2, 5], [3, 5], [4, 5], [1, 8], [3, 8], [5, 8], [7, 8], [1, 20], [3, 20], [1, 25], [1, 50]].forEach(([p, q]) => {
      add(0, p + '/' + q, p / q); add(0, F(p / q) + ' = ▢/' + q, p);
    }),
    B3: add => {
      [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 10], [7, 10], [1, 8], [1, 20], [1, 25], [1, 100]].forEach(([p, q]) => {
        add(0, p + '/' + q + ' = ▢ %', r6(100 * p / q)); add(0, F(r6(100 * p / q)) + ' % = ▢/' + q, p);
      });
      [0.35, 0.05, 0.6, 0.08, 1.5].forEach(v => add(0, F(v) + ' = ▢ %', r6(100 * v)));
    },
    B4: (add, rnd) => [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 6], [5, 6], [3, 8], [5, 8], [2, 7], [3, 10], [7, 10]].forEach(([p, q]) => {
      const k = 'B4|' + p + '/' + q;
      [[2, 3], [4, 5, 6], [7, 8, 9, 12]].forEach((ks, i) => {
        const m = pick(rnd, ks);
        add(i + 1, (m * p) + '/' + (m * q) + ' = ▢/' + q, p, k); add(i + 1, p + '/' + q + ' = ▢/' + (m * q), m * p, k);
      });
    }),

    // ---- D: Dezimalzahlen und Größen ----
    D1: (add, rnd) => [10, 100, 1000].forEach(P => {
      const kM = 'D1|' + DOT + P, kD = 'D1|:' + P;
      for (let j = 0; j < 3; j++) {
        const n1 = rint(rnd, 2, 99), n2 = rint(rnd, 11, 99) / 10, n3 = rint(rnd, 1, 999) / 100;
        add(1, ti(n1, P), n1 * P, kM); add(2, ti(F(n2), P), r6(n2 * P), kM); add(3, ti(F(n3), P), r6(n3 * P), kM);
        let m2; do { m2 = rint(rnd, 2, 999); } while (m2 % P === 0);
        const m3 = P === 1000 ? rint(rnd, 1, 99) : rint(rnd, 11, 99) / 10;   // höchstens 3 Nachkommastellen
        add(1, di(n1 * P, P), n1, kD); add(2, di(m2, P), r6(m2 / P), kD); add(3, di(F(m3), P), r6(m3 / P), kD);
      }
    }),
    D2: (add, rnd) => P29.forEach(([a, b]) => {
      const k = 'D2|' + a + '+' + b, s = a + b, W = rint(rnd, 1, 9);
      add(1, pl(F(a / 10), F(b / 10)), s / 10, k, pl(a, b)); if (a !== b) add(1, pl(F(b / 10), F(a / 10)), s / 10, k, pl(b, a));
      add(2, pl(F(W + a / 10), F(b / 10)), r6(W + s / 10), k, pl(a, b));
      add(3, mi(F(s / 10), F(a / 10)), b / 10, k, mi(s, a)); add(3, mi(F(r6(W + s / 10)), F(b / 10)), r6(W + a / 10), k, mi(s, b));
    }),
    D3: (add, rnd) => P29.forEach(([a, b]) => {
      const k = 'D3|' + a + DOT + b, p = a * b;
      add(1, ti(F(a / 10), b), r6(p / 10), k, ti(a, b)); add(1, ti(b, F(a / 10)), r6(p / 10), k, ti(b, a));
      add(2, ti(F(a / 10), F(b / 10)), r6(p / 100), k, ti(a, b));
      add(3, pick(rnd, [[ti(F(a / 100), b), r6(p / 100)], [ti(F(a / 10), b * 10), p]]).concat([k, ti(a, b)]));
    }),
    D4: (add, rnd) => [['m', 'cm', 100], ['m', 'mm', 1000], ['cm', 'mm', 10], ['km', 'm', 1000], ['kg', 'g', 1000], ['t', 'kg', 1000],
      ['l', 'ml', 1000], ['h', 'min', 60], ['min', 's', 60], ['€', 'ct', 100]].forEach(([u1, u2, f]) => {
      const k = 'D4|' + u1 + '-' + u2;
      for (let j = 0; j < 2; j++) {
        const n1 = rint(rnd, 2, 12), n2 = f === 60 ? rint(rnd, 1, 4) + 0.5 : rint(rnd, 11, 99) / 10, n3 = f === 60 ? rint(rnd, 1, 4) + 0.5 : rint(rnd, 11, 99) / 10;
        add(1, F(n1) + ' ' + u1 + ' = ▢ ' + u2, n1 * f, k);
        add(2, F(n2) + ' ' + u1 + ' = ▢ ' + u2, r6(n2 * f), k);
        add(3, F(r6(n3 * f)) + ' ' + u2 + ' = ▢ ' + u1, n3, k);
      }
    }),

    // ---- Q: Quadratzahlen und Potenzen ----
    Q1: add => { for (let n = 11; n <= 15; n++) { add(0, n + '²', n * n); add(0, '√' + n * n, n); } },
    Q2: add => { [16, 17, 18, 19, 20, 25].forEach(n => { add(0, n + '²', n * n); add(0, '√' + n * n, n); }); },
    Q3: add => { [2, 3, 4, 5, 10].forEach(b => add(0, b + '³', b ** 3)); for (let e = 4; e <= 10; e++) add(0, '2' + SUP(e), 2 ** e); },
    Q4: add => { for (let e = 2; e <= 6; e++) { add(0, '10' + SUP(e), 10 ** e, 'Q4|10^' + e); add(0, '10 hoch ▢ = ' + 10 ** e, e, 'Q4|log' + e); } },

    // ---- N: Negative Zahlen ----
    N1: add => { for (let x = 1; x <= 8; x++) for (let y = x + 1; y <= 9; y++) {
      const k = 'N1|' + x + ',' + y;
      add(1, mi(x, y), x - y, k, mi(y, x));
      add(2, pl(neg(y), x), x - y, k, mi(y, x)); add(2, pl(neg(x), y), y - x, k, mi(y, x)); add(2, mi(neg(x), y), -(x + y), k, pl(x, y));
      add(3, mi(x, par(y)), x + y, k, pl(x, y)); add(3, mi(neg(y), par(x)), x - y, k, mi(y, x));
    } },
    N2: add => P29.forEach(([a, b]) => {
      const k = 'N2|' + a + DOT + b, p = a * b;
      add(1, ti(par(a), b), -p, k, ti(a, b)); add(1, ti(a, par(b)), -p, k, ti(a, b));
      add(2, ti(par(a), par(b)), p, k, ti(a, b));
      add(3, di(neg(p), a), -b, k, di(p, a)); add(3, di(neg(p), par(a)), b, k, di(p, a)); add(3, di(p, par(b)), -a, k, di(p, b));
    })
  };
  function genFacts(sid, rnd) {
    const out = [];
    const add = (lv, t, r, key, base, extra) => {
      if (Array.isArray(t)) { [t, r, key, base] = t; }   // D3: add(lv, [t, r, key, base])
      out.push(Object.assign({ t, r, s: sid, key: key || null, base: base ? baseOf(base) : null, lv: lv || 0, hold: HOLD.has(sid) }, extra || {}));
    };
    if (GEN[sid]) GEN[sid](add, rnd);
    return out;
  }
  // Schlüssel fürs Gedächtnis: bei generativen Sätzen der Satz-Schlüssel, sonst der Aufgabentext
  const keyOf = f => f.key || f.t;
  // Stufe aus dem FSRS-Gedächtnis des Schlüssels: nie geübt oder unsicher (Erinnerung < 85 % oder Stabilität < 3 Tage) → 1,
  // Stabilität 3–10 Tage → 2, ab 10 Tagen → 3
  function levelOf(key, mem, day) {
    const c = mem && mem.get(key); if (!c) return 1;
    const r = fsrsR(dnum(day || today()) - dnum(c.last), c.s);
    if (r < 0.85 || c.s < 3) return 1;
    return c.s < 10 ? 2 : 3;
  }
  // Aus einem Topf je Schlüssel nur die Aufgaben der passenden Stufe (fehlt sie, die nächst leichtere)
  function adapt(pool, mem, day) {
    if (!pool.some(f => f.lv)) return pool;
    const by = new Map(); pool.forEach(f => { const k = keyOf(f); if (!by.has(k)) by.set(k, []); by.get(k).push(f); });
    const out = [];
    by.forEach((items, k) => {
      if (!items[0].lv) { out.push(...items); return; }
      const L = levelOf(k, mem, day);
      const ok = items.filter(f => f.lv <= L), top = Math.max(...ok.map(f => f.lv));
      out.push(...(ok.length ? ok.filter(f => f.lv === top) : items));
    });
    return out;
  }
  // Fehlerart einer falschen Zahl-Antwort in den Aufbaumodulen (wird mit jeder Antwort gespeichert):
  //   vorzeichen: Betrag stimmt (−3 · 4 → 12)
  //   stelle: ohne Komma, Vorzeichen und Rand-Nullen stimmen die Ziffern (30 · 7 → 2100, 0,4 · 0,2 → 0,8, 3,5 · 100 → 35)
  //   fakt: die Grundaufgabe stimmt nicht (30 · 7 → 240; 47 + 8 → 54); zählt zusätzlich bei der Grundaufgabe
  //   null: keine Antwort, Ja/Nein, Rest, 1+1/1×1 oder ohne Grundaufgabe und nicht als Stellenfehler erkennbar
  function gError(f, g) {
    if (g == null || typeof g !== 'number' || f.fmt || f.r == null || Math.abs(g - f.r) < 1e-9 || !GEN[f.s]) return null;
    if (f.s === 'G3') return g % 10 === f.r % 10 ? 'stelle' : 'fakt';
    if (Math.abs(Math.abs(g) - Math.abs(f.r)) < 1e-9) return 'vorzeichen';
    const dg = v => String(r6(Math.abs(v))).replace('.', '').replace(/^0+/, '').replace(/0+$/, '') || '0';
    return dg(g) === dg(f.r) ? 'stelle' : f.base ? 'fakt' : null;
  }
  const facts = (sid, op, rnd) => sid[0] === 'R' ? restFacts(sid).filter(f => !op || op === ':') : GEN[sid] ? genFacts(sid, rnd) : (PAIRS[sid] || []).flatMap(p => family(sid, p, op));
  // Lesbarer Name für einen Gedächtnis-Schlüssel (Lehrer-App)
  function keyLabel(k) {
    const m = String(k).match(/^([A-Z]\d)\|(.*)$/); if (!m) return String(k);
    const [, s, x] = m;
    if (s === 'T1' || s === 'T2') return 'durch ' + x;
    if (s === 'D1') return x.replace(/^([·:])/, '$1 ');
    if (s === 'D4') return x.replace('-', ' → ');
    if (s === 'B4') return 'Brüche wie ' + x;
    if (s === 'Q4') return x.startsWith('log') ? '10 hoch ▢ = 1' + '0'.repeat(+x.slice(3)) : '10' + SUP(x.split('^')[1]);
    if (s[0] === 'G' && /^[eguzh]/.test(x)) return s === 'G5' ? 'Einer ' + x.slice(1) : x[0] === 'e' ? 'Einer ' + x.slice(1) : x[0] === 'h' ? 'Hunderter' : 'Zehner ' + x.slice(1);
    return 'wie ' + x.replace(/([+·])/, ' $1 ').replace(',', ' und ');
  }
  // Antwort als Text: 75 → „7 R 5“, ohne Rest nur „7“
  const ansText = (f, g) => {
    if (f.fmt === 'janein') { const v = g === undefined ? f.a : g; return v === 'j' ? 'Ja' : v === 'n' ? 'Nein' : ''; }
    const v = g === undefined ? f.r : g; if (v == null) return '';
    return f.fmt === 'rest' ? (v % 10 ? Math.floor(v / 10) + ' R ' + (v % 10) : String(Math.floor(v / 10))) : fmtNum(v);
  };
  // Richtig? Zahlen nach Wert (0,50 = 0,5), Ja/Nein nach Buchstabe
  const isRight = (f, g) => f.fmt === 'janein' ? g === f.a : g != null && f.r != null && Math.abs(g - f.r) < 1e-9;
  // Antwort so, wie sie getippt wird (für das automatische OK: Zahl der Zeichen)
  const typedLen = f => fmtNum(f.r).length;
  // Zusatztasten pro Modul
  const keysFor = sid => ({ B: [','], D: [','], N: [MINUS] })[sid[0]] || [];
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
      const c = mem.get(keyOf(f));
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
    const cur = facts(sid, null, rnd), prev = track.slice(-2).flatMap(x => facts(x, null, rnd)), old = track.slice(0, -2).flatMap(x => facts(x, null, rnd));
    const scr = tr === 'M' ? Math.round(n * 4 / 60) : tr === 'R' ? Math.round(n * 6 / 60) : 0;
    const w = tr === 'R'
      ? [[cur.filter(f => f.r % 10), 40], [cur.filter(f => !(f.r % 10)), 10], [prev, prev.length ? 30 : 0], [old, old.length ? 20 : 0]]
      : [[cur, 50], [prev, prev.length ? 30 : 0], [old, old.length ? 20 : 0]];
    const nCur = tr === 'R' ? 2 : 1;   // Töpfe des aktuellen Satzes (ohne Gedächtnis-Auswahl)
    const tot = w.reduce((s, x) => s + x[1], 0), m = n - scr;
    const counts = w.map(x => Math.round(m * x[1] / tot)); counts[0] += m - counts.reduce((s, x) => s + x, 0);
    let pools = w.map((x, k) => [x[0], counts[k]]);
    if (pools.some(([p]) => p.some(f => f.lv))) pools = pools.map(([pool, k]) => [adapt(pool, mem), k]);   // Stufe nach Gedächtnis
    if (scr) pools.push([tr === 'M' ? IDS.filter(x => x[0] === 'A').flatMap(x => facts(x)) : IDS.filter(x => x[0] === 'M').flatMap(x => facts(x, '*')).filter(f => f.t.split(' ' + DOT + ' ').every(v => v >= 2 && v <= 9)), scr]);
    if (mem && mem.size) {
      // feste Auswahl für Wiederholungs-Töpfe, Mischen der Reihenfolge übernimmt drawSeq
      // bei G kommen viele Aufgaben auf einen Schlüssel: je Schlüssel eine zufällige Aufgabe
      const oneEach = pool => { const seen = new Set(); return shuffle(pool.slice(), rnd).filter(f => !seen.has(keyOf(f)) && seen.add(keyOf(f))); };
      pools = pools.map(([pool, k], i) => i < nCur || !pool.length || k <= 0 ? [pool, k] : [takeRanked(byMemory(GEN[sid] ? oneEach(pool) : pool, mem, rnd), k), k]);
    }
    return drawSeq(pools, rnd);
  }

  // Ziele in richtigen Aufgaben pro Minute
  const goalPaper = s => s.goal_paper || (s.write_rate ? Math.round(s.write_rate / 2.5) : 30);
  // App: OK geht von selbst (nach der letzten Ziffer). Zeit pro Aufgabe = Tipps + Denkzeit (1,15 Tipps).
  // 1+1 und 1×1: 1,35 Ziffern + 1,15 = 2,5 → Tipptempo ÷ 2,5 (APP_DIV). Kalibriert an Klassendaten: Ziel ÷ 3 lag bei 25,
  // die Kinder schafften 40–50 Aufgaben (≈ 1,7 Tipps pro Aufgabe); ÷ 2,5 ist ein vorsichtiger erster Schritt.
  // Andere Sätze: Faktor = 2,5 / (Tipps pro Aufgabe + 1,15); gleiche Tabelle in schema.sql (_set_factor).
  // Tipps: getippte Zeichen (Ziffern, Komma, Minus); Ja/Nein 1; R ohne Rest + 1 (OK); Sätze mit Nachwarten (hold) + 0,7.
  // Denkaufgaben (Ja/Nein-Urteile, Teilerpaare, kgV, ggT, Prozent, Kürzen) brauchen mehr als die Denkzeit einer
  // Grundaufgabe: dort ist der Faktor ein geschätzter Startwert (SET_FACTOR_EST), niedriger als die Tipp-Formel.
  const APP_DIV = 2.5, APP_THINK = 1.15;
  const SET_FACTOR = { G1: 0.57, G2: 0.56, G3: 0.79, G4: 0.79, G5: 0.71, G6: 0.57, G7: 0.51, R1: 0.79, R2: 0.79, R3: 0.79, R4: 0.79,
    T1: 0.77, T2: 0.66, T3: 0.71, T4: 0.56, T5: 0.56, T6: 0.56, B1: 0.64, B2: 0.58, B3: 0.66, B4: 0.66,
    D1: 0.46, D2: 0.52, D3: 0.5, D4: 0.48, Q1: 0.68, Q2: 0.68, Q3: 0.67, Q4: 0.51, N1: 0.67, N2: 0.63 };
  const SET_FACTOR_EST = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'B3', 'B4'];
  const goalBase = s => s.goal_app || (s.tap_rate ? Math.max(10, Math.round(s.tap_rate / APP_DIV)) : goalPaper(s));
  const goalApp = (s, sid) => Math.max(1, Math.round(goalBase(s) * (SET_FACTOR[sid || s.set_id || s.set] || 1)));

  const pad = n => String(n).padStart(2, '0');
  const isoLocal = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => isoLocal(new Date());
  const dnum = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
  const addDays = (s, n) => new Date((dnum(s) + n) * 864e5).toISOString().slice(0, 10);
  const wday = s => new Date(dnum(s) * 864e5).getUTCDay();
  const fmtDate = s => ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][wday(s)] + ' ' + (+s.slice(8, 10)) + '.' + (+s.slice(5, 7)) + '.';
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  g.ST = { APP_DIV, APP_THINK, DOT, MINUS, SETS, IDS, R_DIV, G_HOLD, SET_FACTOR, SET_FACTOR_EST, setName, setHint, nextSet, PAIRS, family, facts, keyOf, keyLabel, levelOf, adapt, gError, ansText, isRight, typedLen, keysFor, fmtNum, parseNum, restHint, parseFact, shuffle, sprintItems, fsrsR, memMap, byMemory, goalPaper, goalBase, goalApp, today, dnum, addDays, wday, fmtDate, esc, pad };
})(typeof window !== 'undefined' ? window : globalThis);
