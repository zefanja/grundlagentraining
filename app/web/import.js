/* Klassenliste importieren: liest .xlsx oder .csv NUR im Browser.
   Namen verlassen den Rechner nie; an Supabase gehen nur die zufälligen Kürzel.
   Keine externe Bibliothek: .xlsx ist ein ZIP mit XML, entpackt wird mit DecompressionStream. */
(function () {
  'use strict';

  // ---------- ZIP ----------
  async function inflateRaw(bytes) {
    const ds = new DecompressionStream('deflate-raw');
    const w = ds.writable.getWriter(); w.write(bytes); w.close();
    return new Uint8Array(await new Response(ds.readable).arrayBuffer());
  }
  async function readZip(buf) {
    const u8 = new Uint8Array(buf), dv = new DataView(buf);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Keine gültige Excel-Datei (.xlsx).');
    const count = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
    const files = {}, dec = new TextDecoder();
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const off = dv.getUint32(p + 42, true), name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
      files[name] = { method, csize, off };
      p += 46 + nlen + xlen + clen;
    }
    return async (name) => {
      const f = files[name]; if (!f) return null;
      const start = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true);
      const data = u8.subarray(start, start + f.csize);
      const out = f.method === 0 ? data : f.method === 8 ? await inflateRaw(data) : null;
      if (!out) throw new Error('Unbekannte Kompression in der Excel-Datei.');
      return new TextDecoder().decode(out);
    };
  }

  // ---------- XLSX ----------
  const xml = (s) => new DOMParser().parseFromString(s, 'application/xml');
  const all = (node, tag) => Array.from(node.getElementsByTagNameNS('*', tag));
  const text = (node) => all(node, 't').map((t) => t.textContent).join('');
  const colIndex = (ref) => { let n = 0; for (const ch of (ref.match(/^[A-Z]+/i) || ['A'])[0].toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };

  async function readXlsx(buf) {
    const get = await readZip(buf);
    let sheetPath = 'xl/worksheets/sheet1.xml';
    const wb = await get('xl/workbook.xml'), rels = await get('xl/_rels/workbook.xml.rels');
    if (wb && rels) {
      const first = all(xml(wb), 'sheet')[0];
      const rid = first && (first.getAttribute('r:id') || first.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'));
      const rel = all(xml(rels), 'Relationship').find((r) => r.getAttribute('Id') === rid);
      if (rel) { const t = rel.getAttribute('Target'); sheetPath = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, ''); }
    }
    const ssx = await get('xl/sharedStrings.xml');
    const shared = ssx ? all(xml(ssx), 'si').map(text) : [];
    const sx = await get(sheetPath); if (!sx) throw new Error('Erstes Tabellenblatt nicht gefunden.');
    const rows = [];
    for (const r of all(xml(sx), 'row')) {
      const row = [];
      all(r, 'c').forEach((c, i) => {
        const ref = c.getAttribute('r'), t = c.getAttribute('t'), v = all(c, 'v')[0];
        const val = t === 's' ? shared[+(v && v.textContent)] : t === 'inlineStr' ? text(c) : v ? v.textContent : '';
        row[ref ? colIndex(ref) : i] = (val == null ? '' : String(val)).trim();
      });
      const rn = +r.getAttribute('r'); rows[rn ? rn - 1 : rows.length] = row;
    }
    return Array.from(rows, (r) => Array.from(r || [], (x) => x || ''));
  }

  // ---------- CSV ----------
  function readCsv(buf) {
    let s; try { s = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { s = new TextDecoder('windows-1252').decode(buf); }
    s = s.replace(/^\uFEFF/, '');
    const first = s.split(/\r?\n/)[0] || '', sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ',';
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (q) { if (ch === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { row.push(cur.trim()); cur = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && s[i + 1] === '\n') i++; row.push(cur.trim()); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
    if (cur || row.length) { row.push(cur.trim()); rows.push(row); }
    return rows;
  }

  // ---------- Kopfzeile finden ----------
  const norm = (v) => String(v || '').toLowerCase().replace(/[\s._:-]/g, '');
  function extractPeople(rows) {
    for (let h = 0; h < Math.min(rows.length, 30); h++) {
      const head = (rows[h] || []).map(norm);
      const iV = head.findIndex((x) => x === 'vorname' || x === 'vornamen' || x === 'rufname');
      const iN = head.findIndex((x) => x === 'name' || x === 'nachname' || x === 'familienname');
      if (iV < 0 || iN < 0) continue;
      const iNr = head.findIndex((x) => /^(lfd)?nr$|^lfdnr|^nummer$|^nr$/.test(x));
      const people = [];
      for (const r of rows.slice(h + 1)) {
        const name = (r[iN] || '').trim(), vorname = (r[iV] || '').trim();
        if (!name && !vorname) continue;
        // Gibt es eine Spalte „lfd. Nr.“, zählen nur Zeilen mit einer Nummer darin. So bleiben
        // Zusatzangaben unter der Liste (Klasse:, Gesamt:, Klassenlehrer: …) draußen.
        if (iNr >= 0) {
          const nr = String(r[iNr] || '').trim().replace(/\.0+$/, '').replace(/\.$/, '');
          if (!/^\d{1,3}$/.test(nr)) continue;
          people.push({ nr: String(+nr), name, vorname });
        } else people.push({ nr: String(people.length + 1), name, vorname });
      }
      return people;
    }
    throw new Error('Kopfzeile mit „Name“ und „Vorname“ nicht gefunden.');
  }

  async function readClassList(file) {
    const buf = await file.arrayBuffer();
    const u8 = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
    const isZip = u8[0] === 0x50 && u8[1] === 0x4b;
    if (!isZip && /\.xlsx?$/i.test(file.name || '')) throw new Error(/\.xls$/i.test(file.name) ? 'Altes Excel-Format (.xls): bitte in Excel als .xlsx speichern.' : 'Datei ist keine gültige .xlsx-Datei.');
    return extractPeople(isZip ? await readXlsx(buf) : readCsv(buf));
  }

  // ---------- Zufällige Kürzel ----------
  // 2 Buchstaben + 2 Ziffern, ohne verwechselbare Zeichen (kein I/L/O, 0/1): z. B. KX47
  const LET = 'ABCDEFGHJKMNPQRSTUVWXYZ', DIG = '23456789';
  function randomCodes(n, taken) {
    const used = new Set([...(taken || [])].map((c) => String(c).toUpperCase())), out = [];
    const r = new Uint32Array(4);
    while (out.length < n) {
      crypto.getRandomValues(r);
      const c = LET[r[0] % LET.length] + LET[r[1] % LET.length] + DIG[r[2] % DIG.length] + DIG[r[3] % DIG.length];
      if (!used.has(c)) { used.add(c); out.push(c); }
    }
    return out;
  }

  window.ClassImport = { readClassList, readXlsx, readCsv, extractPeople, randomCodes };
})();
