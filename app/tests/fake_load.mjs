// Nachbildung von teacher_load (supabase/schema.sql) für die Tests mit Attrappe statt Datenbank.
// Gleiche Auswahl der Einträge wie im Schema, damit die Tests auch das schmale Laden prüfen.
const addDays = (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10);
const byTime = (a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : String(a.created_at || '') < String(b.created_at || '') ? -1 : String(a.created_at || '') > String(b.created_at || '') ? 1 : 0);
export function teacherLoad(T, a) {
  const today = new Date().toISOString().slice(0, 10);
  const classes = T.classes.slice();   // Reihenfolge wie angelegt (im Schema: nach created_at)
  const c = classes.find(x => x.id === a.p_class) || classes[0] || null;
  const students = c ? T.students.filter(s => s.class_id === c.id).sort((x, y) => (x.code < y.code ? -1 : 1)) : [];
  const from = addDays(today, -400), recent = addDays(today, -Math.max(a.p_days || 70, 1));
  const sprints = [], last = [];
  for (const s of students) {
    const all = T.sprints.filter(r => r.student_id === s.id).sort(byTime);
    const rows = all.filter(r => r.mode !== 'ueben' && r.d >= from);
    const appCls = rows.filter(r => r.medium === 'app' && r.mode === 'sprint' && r.in_class).slice(-10);
    rows.forEach(r => { if (r.d >= recent || r.d >= s.since || (r.set_id === s.set_id && (r.id || 0) > (s.since_sprint || 0)) || r.medium === 'papier' || r.mode === 'tipp' || r.mode === 'einstufung' || appCls.includes(r)) sprints.push(r); });
    const key = r => r.d + (r.medium === 'app' ? '1' + String(r.created_at || '') : '0');   // wie im Schema: App vor Papier am selben Tag
    if (all.length) last.push(all.reduce((m, r) => key(r) >= key(m) ? r : m));
  }
  sprints.sort(byTime);
  return { classes, cls: c ? c.id : null, students, sprints: JSON.parse(JSON.stringify(sprints)), last: JSON.parse(JSON.stringify(last)) };
}
