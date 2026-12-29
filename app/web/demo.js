/* Demodaten zum Vorführen (z. B. in der Fachschaft): zwei Klassen mit 8 Wochen Verlauf.
   Erzeugt realistische, aber erfundene Werte mit derselben Aufgabenlogik wie die App (shared.js).
   Die Lehrer-App schickt jede Klasse an teacher_demo_load; Demo-Klassen sind markiert und
   lassen sich mit „Demodaten entfernen“ vollständig löschen. */
(function () {
  'use strict';
  const S = window.ST;

  // Reproduzierbarer Zufall (mulberry32), damit die Demo bei jedem Laden ähnlich aussieht
  function rng(seed) {
    return function () {
      seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const normal = (r, m, sd) => m + sd * Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const pick = (r, a) => a[Math.floor(r() * a.length)];

  // Schwierigkeit eines Fakts (0 leicht … 1 schwer): spätere Sätze und große Zahlen sind langsamer
  function difficulty(f) {
    const p = S.parseFact(f.t, f.s); if (!p) return 0.5;
    const idx = S.IDS.filter(x => x[0] === p.track).indexOf(p.set || f.s);
    let d = clamp(idx / 6, 0, 1) * 0.6 + clamp((p.a + p.b) / 16, 0, 1) * 0.4;
    if (p.op === ':' || p.op === '−') d += 0.12;
    return clamp(d, 0, 1);
  }

  // Schultage (Mo–Fr) der letzten n Wochen bis heute
  function schoolDays(weeks) {
    const t = S.today(), out = [];
    for (let i = weeks * 7; i >= 0; i--) { const d = S.addDays(t, -i), w = new Date(S.dnum(d) * 864e5).getUTCDay(); if (w >= 1 && w <= 5) out.push(d); }
    return out;
  }
  const wday = d => new Date(S.dnum(d) * 864e5).getUTCDay();

  function codes(r, n) {
    const L = 'ABCDEFGHJKMNPQRSTUVWXYZ', D = '23456789', used = new Set(), out = [];
    while (out.length < n) { const c = pick(r, L) + pick(r, L) + pick(r, D) + pick(r, D); if (!used.has(c)) { used.add(c); out.push(c); } }
    return out;
  }

  function attemptsFor(r, set, correct, errors, durMs) {
    const items = S.sprintItems(set, Math.min(60, correct + errors), r);
    const n = items.length; if (!n) return [];
    // Fehler bevorzugt bei schweren Fakten
    const order = items.map((f, i) => ({ i, w: difficulty(f) + r() * 0.6 })).sort((a, b) => b.w - a.w);
    const wrong = new Set(order.slice(0, Math.min(errors, n)).map(x => x.i));
    const base = durMs / n;
    return items.map((f, i) => {
      const ok = !wrong.has(i), dif = difficulty(f);
      const ms = Math.round(clamp(base * (0.55 + 0.9 * dif) * (ok ? 1 : 1.5) * (0.8 + r() * 0.4), 500, 15000));
      const g = ok ? f.r : f.r + pick(r, [-2, -1, 1, 2, 10]), e = ok ? null : S.gError(f, g);
      return { f: S.keyOf(f), s: f.s, g: Number.isInteger(g) ? g : null, e: e || undefined, ok, ms };
    });
  }

  function simulateStudent(r, cfg, days, code) {
    const t = S.today();
    const wr = Math.round(clamp(normal(r, 88, 20), 45, 140)), tr = Math.round(clamp(normal(r, 105, 25), 50, 175));
    const gP = Math.round(wr / 2.5), gAof = sid => S.goalApp({ tap_rate: tr }, sid);   // App-Ziel wie in der App (Tipptempo ÷ 2,5, Faktor pro Satz)
    let speed = clamp(normal(r, 1, 0.3), 0.4, 1.7);
    if (r() < 0.13) speed *= 0.08;                      // einige Kinder kommen kaum voran (Stillstand)
    const homer = r() < 0.35;                            // übt freiwillig zu Hause
    let set = pick(r, cfg.start), stage = 1, since = days[0], skill = clamp(normal(r, 0.68, 0.08), 0.45, 0.85), accN = 0;
    const done = [], sprints = [], last = { papier: [], app: [] };
    const reset = (d) => { last.papier = []; last.app = []; since = d; };
    const lastId = S.IDS[S.IDS.length - 1];   // nach A7 geht es wie in der App mit M1 weiter
    // Tipptest am ersten Tag
    sprints.push({ d: days[0], s: set, c: tr, e: 0, k: 'T', m: 'app', mode: 'tipp', ic: true, t: 5 });

    days.forEach((d, di) => {
      if (r() > 0.92) return;                            // krank / nicht da
      const fri = wday(d) === 5;
      skill = clamp(skill + 0.07 * speed * (1.3 - skill) + normal(r, 0, 0.012), 0.2, 1.25);
      let c, e;
      if (stage === 1) {
        accN++;
        e = Math.max(0, Math.round(normal(r, 3.2 - accN * 1.1 * speed, 0.9)));
        c = Math.round(gP * clamp(skill * 0.8 + normal(r, 0, 0.06), 0.2, 1));
      } else {
        c = Math.round(gP * clamp(skill + normal(r, 0, 0.07), 0.2, 1.35));
        e = Math.max(0, Math.round(normal(r, 2.2 * (1.05 - skill), 0.9)));
      }
      if (cfg.paper) { sprints.push({ d, s: set, c, e, k: fri ? 'K' : 'T', m: 'papier', ic: true, t: 10 + (di % 3) }); last.papier.push({ c, e }); }

      // App-Unterrichtssprint: mit Papier Mo, Mi, Do; ohne Papier an jedem Schultag
      let ca = null, ea = null;
      if ((!cfg.paper || [1, 3, 4].includes(wday(d))) && r() < 0.95) {
        ca = Math.round(gAof(set) * clamp((stage === 1 ? skill * 0.8 : skill) + normal(r, 0, 0.08), 0.2, 1.35));
        ea = Math.max(0, Math.round(normal(r, stage === 1 ? 3 - accN : 2 * (1.05 - skill), 1)));
        const sp = { d, s: set, c: ca, e: ea, k: 'T', m: 'app', ic: true, t: 20 + (di % 5) };
        if (S.dnum(t) - S.dnum(d) <= 24) sp.a = attemptsFor(r, set, ca, ea, 60000);
        sprints.push(sp); last.app.push({ c: ca, e: ea });
      }
      // freiwillig zu Hause (zählt nicht)
      if (homer && r() < 0.45) {
        const ch = Math.round(gAof(set) * clamp(skill + normal(r, 0, 0.1), 0.2, 1.35)), eh = Math.max(0, Math.round(normal(r, 1.5, 1)));
        const sp = { d, s: set, c: ch, e: eh, k: 'T', m: 'app', ic: false, t: 600 + Math.round(r() * 240) };
        if (S.dnum(t) - S.dnum(d) <= 24 && r() < 0.5) sp.a = attemptsFor(r, set, ch, eh, 60000);
        sprints.push(sp);
      }

      // Stufen- und Satzwechsel wie in der Lehrer-App
      const l2 = m => last[m].slice(-2);
      if (stage === 1 && (['papier', 'app'].some(m => { const g = m === 'app' ? gAof(set) : gP, l = l2(m); return l.length === 2 && (l.every(x => x.e === 0) || l.every(x => x.c >= g && x.e <= 1)); }) || accN > 6)) {
        stage = 2; accN = 0; reset(S.addDays(d, 1));
      } else if (stage === 2) {
        const met = m => { const g = m === 'app' ? gAof(set) : gP, l = l2(m); return l.length === 2 && l.every(x => x.c >= g && x.e <= 2); };
        if ((met('papier') || met('app')) && set !== lastId) {
          done.push({ set, d, checks: [] });
          set = S.nextSet(set); stage = 1; accN = 0; skill = clamp(normal(r, 0.7, 0.07), 0.5, 0.85); reset(S.addDays(d, 1));
        }
      }
    });
    // Kontrollen nach 7, 14, 28 Tagen (meist bestanden)
    done.forEach(x => { for (const k of [7, 14, 28]) { const dd = S.addDays(x.d, k); if (dd <= t && r() < 0.85) x.checks.push(dd); else break; } });
    // Eingangstest (Form A) vor Beginn und Zwischentest (Form B) nach 6 Wochen
    const base = cfg.diag, f = 1 + speed * 0.22;
    const dA = { label: 'Eingangstest Form A', d: S.addDays(days[0], -3) }, dB = { label: 'Zwischentest Form B', d: days[Math.min(days.length - 1, 30)] };
    for (const k of ['add', 'sub', 'mul', 'div']) { const v = Math.round(clamp(normal(r, base[k], base[k] * 0.25), 3, 40)); dA[k] = v; dB[k] = Math.round(clamp(v * f + normal(r, 0, 1.5), 3, 45)); }
    return { code, grp: pick(r, ['A', 'B', 'B', 'C']), write_rate: cfg.paper ? wr : 0, tap_rate: tr, set_id: set, stage, since: since > t ? t : since, done, diag: cfg.paper ? [dA, dB] : [], sprints };
  }

  const CLASSES = [
    { name: 'Demo 5a', n: 24, seed: 501, paper: false, start: ['A3', 'A4', 'A4', 'A5', 'A6'], diag: { add: 17, sub: 13, mul: 9, div: 7 },
      schedule: [{ dow: 1, start: '07:50', min: 15 }, { dow: 3, start: '07:50', min: 15 }, { dow: 4, start: '09:45', min: 15 }] },
    { name: 'Demo 6b', n: 22, seed: 602, paper: true, start: ['M1', 'M2', 'M2', 'M3', 'M4'], diag: { add: 22, sub: 18, mul: 12, div: 9 },
      schedule: [{ dow: 1, start: '08:40', min: 15 }, { dow: 3, start: '10:35', min: 15 }, { dow: 4, start: '08:40', min: 15 }] }
  ];

  function build(weeks) {
    const days = schoolDays(weeks || 8);
    return CLASSES.map(cfg => {
      const r = rng(cfg.seed + S.dnum(S.today()));
      return { name: cfg.name, schedule: cfg.schedule, paper: cfg.paper, students: codes(r, cfg.n).map(c => simulateStudent(r, cfg, days, c)) };
    });
  }

  window.DemoData = { build };
})();
