#!/usr/bin/env node
// Sattelfest · tägliche Erinnerungen verschicken (läuft in GitHub Actions, .github/workflows/reminders.yml).
// Die Datenbank entscheidet, wer fällig ist (reminder_targets: Uhrzeit der Klasse erreicht, heute noch nicht
// geübt, heute noch nicht erinnert). Dieses Skript schickt nur die Push-Nachrichten und meldet das Ergebnis.
// Umgebungsvariablen (GitHub-Secrets): SUPABASE_URL, SUPABASE_ANON_KEY, REMINDER_SECRET,
// VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY; optional VAPID_SUBJECT (mailto:… oder https://…).
// Im Protokoll stehen nur Zahlen, keine Geräteadressen.

export const MESSAGE = { title: 'Sattelfest', body: 'Zeit für deinen Sprint! Eine Minute reicht.', url: 'schueler.html' };

export async function run({ env = process.env, fetchFn = fetch, push = null, log = console.log } = {}) {
  const need = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'REMINDER_SECRET', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY'];
  const missing = need.filter((k) => !String(env[k] || '').trim());
  if (missing.length) { log('Erinnerungen sind nicht eingerichtet, es fehlt: ' + missing.join(', ') + '. Nichts verschickt.'); return { skipped: true, due: 0, sent: 0 }; }
  if (!push) push = (await import('web-push')).default;
  const base = new URL(env.SUPABASE_URL.trim()).origin, key = env.SUPABASE_ANON_KEY.trim(), secret = env.REMINDER_SECRET.trim();
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + key;   // alter anon-Key (JWT)
  const rpc = async (fn, args) => {
    const r = await fetchFn(base + '/rest/v1/rpc/' + fn, { method: 'POST', headers, body: JSON.stringify(args) });
    if (!r.ok) throw new Error(fn + ': HTTP ' + r.status + ' ' + (await r.text()).slice(0, 200));
    return r.json();
  };
  const subject = String(env.VAPID_SUBJECT || '').trim() || 'https://github.com/' + (env.GITHUB_REPOSITORY || 'sattelfest');
  push.setVapidDetails(subject, env.VAPID_PUBLIC_KEY.trim(), env.VAPID_PRIVATE_KEY.trim());

  const targets = await rpc('reminder_targets', { p_secret: secret });
  const payload = JSON.stringify(MESSAGE);
  let sent = 0, gone = 0, failed = 0;
  for (const t of targets) {
    let status;
    try {
      const res = await push.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, payload, { TTL: 4 * 3600, urgency: 'normal' });
      status = (res && res.statusCode) || 201; sent++;
    } catch (e) {
      status = e.statusCode || 500;
      if (status === 404 || status === 410) gone++; else failed++;
    }
    await rpc('reminder_result', { p_secret: secret, p_endpoint: t.endpoint, p_status: status });
  }
  log(`Erinnerungen: ${targets.length} fällig, ${sent} verschickt, ${gone} Geräte abgemeldet, ${failed} fehlgeschlagen.`);
  return { due: targets.length, sent, gone, failed };
}

if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  run().catch((e) => { console.error('::error::' + e.message); process.exit(1); });
}
