import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { JSDOM } from 'jsdom';
import fs from 'fs';
const P=new URL('../', import.meta.url).pathname;
const db = new PGlite({ extensions: { pgcrypto } });
const T1='11111111-1111-1111-1111-111111111111';
await db.exec(`create schema auth; create schema extensions; create table auth.users(id uuid primary key); insert into auth.users values ('${T1}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
create role anon nologin; create role authenticated nologin; grant usage on schema public, extensions, auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;`);
await db.exec(fs.readFileSync(P+'supabase/schema.sql','utf8'));
const as = async (role, uid, sql, params=[]) => { await db.exec(`reset role; select set_config('request.jwt.claim.sub','${uid||''}',false); set role ${role};`); try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role'); } };
const [cls]=await as('authenticated',T1,`insert into classes(name) values ('6b') returning *`);
const [st]=await as('authenticated',T1,`insert into students(class_id,code,set_id,stage,write_rate) values ($1,'07','M5',2,90) returning *`,[cls.id]);
const PIN=(await as('authenticated',T1,`select teacher_new_pin($1) j`,[st.id]))[0].j.pin;
const WRONG=PIN==='13579246'?'24681357':'13579246';

let html=fs.readFileSync(P+'web/schueler.html','utf8');
html=html.replace('<script src="config.js"></script>','<script>window.SPRINT_CONFIG={supabaseUrl:"https://x.test",supabaseAnonKey:"k"}</script>')
         .replace('<script src="shared.js"></script>','<script>'+fs.readFileSync(P+'web/shared.js','utf8')+'</script>');
const dom=new JSDOM(html,{runScripts:'dangerously',url:'https://app.test/schueler.html',pretendToBeVisual:true,beforeParse(w){
  let clock=0; w.__clock=v=>clock=v; w.__adv=d=>clock+=d; w.performance.now=()=>clock;
  w.requestAnimationFrame=cb=>setTimeout(()=>cb(clock),5); w.cancelAnimationFrame=id=>clearTimeout(id);
  w.fetch=async(url,opts)=>{const fn=url.split('/rpc/')[1];const a=JSON.parse(opts.body);const keys=Object.keys(a);
    const sql=`select public.${fn}(${keys.map((k,i)=>k+'=>$'+(i+1)+(k==='p_attempts'?'::jsonb':'')).join(',')}) j`;
    const vals=keys.map(k=>k==='p_attempts'?JSON.stringify(a[k]):a[k]);
    const rows=await as('anon',null,sql,vals); return {ok:true,status:200,json:async()=>rows[0].j};};
}});
const w=dom.window,d=w.document;const errs=[];w.addEventListener('error',e=>errs.push(e.message));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const press=k=>{const b=d.querySelector(`.pad button[data-k="${k}"]`);if(!b)throw new Error('no key '+k+' in '+d.body.textContent.slice(0,80));b.dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true}))};
const ok=(c,m)=>{console.log(c?'OK  ':'FAIL',m);if(!c)process.exitCode=1};
await sleep(300);
ok(d.body.textContent.includes('PIN von deiner Karte')&&!/Klassencode|Kürzel/.test(d.body.textContent),'Login-Seite: nur PIN');
const pinEl=()=>d.querySelector('#pin');
ok(pinEl().tagName==='INPUT'&&pinEl().type==='password'&&pinEl().autocomplete==='current-password'&&pinEl().inputMode==='numeric'&&d.querySelector('#pinf input[autocomplete=username]'),'PIN ist ein echtes Formularfeld (Passwortmanager: Benutzer + Passwort)');
press('0'); ok(pinEl().value==='0','führende Null wird angenommen'); press('del');
for(const k of '1234567') press(k); await sleep(100);
ok(pinEl().value==='1234567'&&/7 von 8/.test(d.querySelector('#pinst').textContent),'Zifferntastatur schreibt ins Feld: '+pinEl().value);
press('ok'); await sleep(100); ok(pinEl().value==='1234567'&&/8 Ziffern/.test(d.querySelector('#pinst').textContent),'7 Ziffern: kein Login-Versuch');
pinEl().dispatchEvent(new w.FocusEvent('focus')); ok(d.querySelector('#app').classList.contains('native-kbd'),'Feld angetippt (Gerätetastatur): App-Tastatur ausgeblendet ('+w.getComputedStyle(d.querySelector('.pad')).display+')');
pinEl().dispatchEvent(new w.FocusEvent('blur')); ok(!d.querySelector('#app').classList.contains('native-kbd')&&w.getComputedStyle(d.querySelector('.pad')).display!=='none','Feld verlassen: App-Tastatur wieder da');
pinEl().dispatchEvent(new w.FocusEvent('focus'));   // bleibt beim Anmelden „fokussiert“: die Sprint-Tastatur muss trotzdem erscheinen
d.querySelector('#eye').click(); ok(pinEl().type==='text'&&d.querySelector('#eye').textContent==='verbergen','PIN zeigen/verbergen'); d.querySelector('#eye').click();
for(let i=0;i<7;i++) press('del');
// Einfügen mit Leerzeichen, ohne vorher ins Feld zu klicken (Einfügen auf der Seite)
const pasteOn=(el,text)=>{const e=new w.Event('paste',{bubbles:true,cancelable:true});e.clipboardData={getData:()=>text};el.dispatchEvent(e);};
pasteOn(d.body,WRONG.slice(0,4)+' '+WRONG.slice(4)); await sleep(400);
ok(d.body.textContent.includes('Diese PIN gibt es nicht'),'eingefügte PIN „1234 5678“: Anmeldung automatisch, falsche PIN gemeldet');
// Link der Zugangskarte ins Feld einfügen
pasteOn(pinEl(),'https://app.test/schueler.html#p='+WRONG); await sleep(400);
ok(d.body.textContent.includes('Diese PIN gibt es nicht')&&pinEl().value==='','Link der Karte einfügen: PIN erkannt');
// Passwortmanager füllt das Feld aus
pinEl().value=PIN; pinEl().dispatchEvent(new w.Event('input',{bubbles:true})); await sleep(500);
ok(d.body.textContent.includes('Hallo 07'),'Passwortmanager füllt die PIN aus: angemeldet');
ok(!d.querySelector('#app').classList.contains('native-kbd'),'nach der Anmeldung: App-Tastatur nicht mehr ausgeblendet');
ok(d.body.textContent.includes('Tipptest'),'tipptest prompt shown');
// Erste Anmeldung: Tipptest ist Pflicht, mit Erklärung; Sprint erst danach
ok(/Zuerst: der Tipptest/.test(d.body.textContent)&&/persönliches Ziel/.test(d.body.textContent)&&!d.querySelector('#go'),'erste Anmeldung: Erklärung, Tipptest vor dem ersten Sprint');
// Kaum getippt: Test zählt nicht, Erklärung erscheint wieder
d.querySelector('#tipp').click(); await sleep(2700);
w.__clock(0); for(let i=0;i<3;i++){ press(d.querySelector('#tg').textContent); }
w.__adv(30001); await sleep(400);
ok(/nur 3 Ziffern/.test(d.body.textContent)&&/Zuerst: der Tipptest/.test(d.body.textContent),'zu wenige Ziffern: noch einmal, nichts gespeichert');
w.__clock(0);
// Tipptest
d.querySelector('#tipp').click(); await sleep(2700);
w.__clock(0);
for(let i=0;i<20;i++){ press(d.querySelector('#tg').textContent); }
press('5'===d.querySelector('#tg').textContent?'4':'5'); // one miss
w.__adv(30001); await sleep(400);
ok(/Tipptest: 40 Ziffern/.test(d.body.textContent),'tipp result 40/min ('+d.body.textContent.match(/Tipptest: \d+/)+')');
ok(d.body.textContent.includes('Ziel in der App ist jetzt 16')&&/Jetzt kann es losgehen/.test(d.body.textContent)&&d.querySelector('#go'),'App-Ziel 16 (40 ÷ 2,5), danach Startseite mit Sprint');
// Sprint
w.__clock(0); d.querySelector('#go').click(); await sleep(2700);
const solve=t=>{const [x,o,y]=t.split(' ');return o==='+'?+x+ +y:o==='−'?x-y:o==='·'?x*y:x/y};
// automatisches OK nach der letzten Ziffer; ein OK direkt danach wird ignoriert
for(let i=0;i<6;i++){ const t=d.querySelector('#prob').textContent.split(' =')[0]; let r=solve(t); if(i===2) r=r%10===9?r-1:r+1; w.__adv(1500); for(const ch of String(r)) press(ch); if(i===0) ok(!d.querySelector('#prob').textContent.startsWith(t+' ='),'nach der letzten Ziffer geht es ohne OK weiter'); press('ok'); }
w.__adv(1500); press('ok'); // skip one -> Lücke
w.__adv(60001); await sleep(500);
const txt=d.body.textContent;
ok(/5richtig2Fehler/.test(txt.replace(/\s/g,'')),'result shown: '+txt.replace(/\s+/g,' ').slice(0,90));
await sleep(300);
const rows=await db.query(`select mode,correct,errors,medium from sprints order by id`);
ok(rows.rows.length===2&&rows.rows[1].correct===5&&rows.rows[1].errors===2,'db rows '+JSON.stringify(rows.rows));
const at=await db.query(`select count(*)::int n, sum(case when ok then 1 else 0 end)::int k from attempts`);
ok(at.rows[0].n===7&&at.rows[0].k===5,'attempts '+JSON.stringify(at.rows[0]));
// repair
d.querySelector('#rep').click(); await sleep(100);
ok(d.body.textContent.includes('Anschauen'),'repair view');
press('ok'); await sleep(50);
ok(d.body.textContent.includes('aus dem Kopf'),'repair ask');
ok(errs.length===0,'no script errors '+errs.join('|'));

// ---- Teil 2: QR-Link mit PIN, gemeinsames Gerät, Unterrichtssprint ----
const win=(await as('authenticated',T1,`select teacher_open_window($1,12) j`,[cls.id]))[0].j;
// Vorbereitung automatischer Satzwechsel: App-Ziel 4, ein zählender Sprint mit Ziel liegt schon vor
await db.exec(`update students set goal_app = 4, since_sprint = (select coalesce(max(id),0) from sprints) where id = '${st.id}'`);
await db.exec(`insert into sprints(student_id, set_id, correct, errors, kind, medium, mode, in_class) values ('${st.id}', 'M5', 6, 0, 'T', 'app', 'sprint', true)`);
const dom2=new JSDOM(html,{runScripts:'dangerously',url:'https://app.test/schueler.html#p='+PIN+'&geraet=gemeinsam',pretendToBeVisual:true,beforeParse(w){
  let clock=0; w.__clock=v=>clock=v; w.__adv=d=>clock+=d; w.performance.now=()=>clock;
  w.requestAnimationFrame=cb=>setTimeout(()=>cb(clock),5); w.cancelAnimationFrame=id=>clearTimeout(id);
  w.fetch=async(url,opts)=>{const fn=url.split('/rpc/')[1];const a=JSON.parse(opts.body);const keys=Object.keys(a);
    const sql=`select public.${fn}(${keys.map((k,i)=>k+'=>$'+(i+1)+(k==='p_attempts'?'::jsonb':'')).join(',')}) j`;
    const vals=keys.map(k=>k==='p_attempts'?JSON.stringify(a[k]):a[k]);
    const rows=await as('anon',null,sql,vals); return {ok:true,status:200,json:async()=>rows[0].j};};
}});
const w2=dom2.window,d2=w2.document;const errs2=[];w2.addEventListener('error',e=>errs2.push(e.message));
const press2=k=>{const b=d2.querySelector(`.pad button[data-k="${k}"]`);if(!b)throw new Error('no key '+k+' in '+d2.body.textContent.slice(0,80));b.dispatchEvent(new w2.MouseEvent('pointerdown',{bubbles:true}))};
await sleep(700);
ok(d2.body.textContent.includes('Hallo 07'),'Auto-Login über QR-Link mit PIN');
ok(!w2.location.hash.includes('p='),'PIN aus der Adresszeile entfernt');
ok(w2.localStorage.getItem('st-token')===null,'gemeinsames Gerät speichert keine Anmeldung');
ok(d2.body.textContent.includes('Unterrichtssprint ist freigegeben'),'Freigabe-Karte sichtbar, keine Codeeingabe');
w2.__clock(0);
d2.querySelector('#cls').click(); await sleep(2900);
for(let i=0;i<4;i++){ const t=d2.querySelector('#prob').textContent.split(' =')[0]; w2.__adv(1200); for(const ch of String(solve(t))) press2(ch); press2('ok'); }
w2.__adv(60001); await sleep(600);
ok(d2.body.textContent.includes('zählt als Unterrichtssprint'),'Ergebnis: zählt als Unterrichtssprint');
const ic=await db.query(`select in_class, correct from sprints where mode='sprint' and medium='app' order by id desc limit 1`);
ok(ic.rows[0].in_class===true&&ic.rows[0].correct===4,'DB: in_class '+JSON.stringify(ic.rows[0]));
ok(/Satz geschafft!/.test(d2.querySelector('#adv').textContent)&&/M6/.test(d2.querySelector('#adv').textContent),'Rückmeldung: '+d2.querySelector('#adv').textContent);
const st2=(await db.query(`select set_id, stage, done from students where id=$1`,[st.id])).rows[0];
ok(st2.set_id==='M6'&&st2.stage===1&&st2.done.some(x=>x.set==='M5'),'DB: automatisch weiter mit M6');
d2.querySelector('#home').click(); await sleep(400);
ok(d2.body.textContent.includes('PIN von deiner Karte'),'nach Fertig abgemeldet (gemeinsames Gerät)');
ok(errs2.length===0,'keine Skriptfehler Teil 2 '+errs2.join('|'));

// ---- Teil 3: Modul R (Division mit Rest), R nach der ersten Ziffer automatisch ----
const [st3]=await as('authenticated',T1,`insert into students(class_id,code,set_id,stage,tap_rate) values ($1,'R3K','R3',1,120) returning *`,[cls.id]);
const PIN3=(await as('authenticated',T1,`select teacher_new_pin($1) j`,[st3.id]))[0].j.pin;
const dom3=new JSDOM(html,{runScripts:'dangerously',url:'https://app.test/schueler.html#p='+PIN3,pretendToBeVisual:true,beforeParse(w){
  let clock=0; w.__clock=v=>clock=v; w.__adv=d=>clock+=d; w.performance.now=()=>clock;
  w.requestAnimationFrame=cb=>setTimeout(()=>cb(clock),5); w.cancelAnimationFrame=id=>clearTimeout(id);
  w.fetch=async(url,opts)=>{const fn=url.split('/rpc/')[1];const a=JSON.parse(opts.body);const keys=Object.keys(a);
    const sql=`select public.${fn}(${keys.map((k,i)=>k+'=>$'+(i+1)+(k==='p_attempts'?'::jsonb':'')).join(',')}) j`;
    const vals=keys.map(k=>k==='p_attempts'?JSON.stringify(a[k]):a[k]);
    const rows=await as('anon',null,sql,vals); return {ok:true,status:200,json:async()=>rows[0].j};};
}});
const w3=dom3.window,d3=w3.document;const errs3=[];w3.addEventListener('error',e=>errs3.push(e.message));
const press3=k=>{const b=d3.querySelector(`.pad button[data-k="${k}"]`);if(!b)throw new Error('no key '+k+' in '+d3.body.textContent.slice(0,80));b.dispatchEvent(new w3.MouseEvent('pointerdown',{bubbles:true}))};
await sleep(700);
ok(d3.body.textContent.includes('Hallo R3K')&&d3.body.textContent.includes('mit Rest'),'R3: Startseite zeigt Satz mit Rest');
w3.__clock(0); d3.querySelector('#go').click(); await sleep(2700);
let sawR=false, nRest=0, nMul=0, wrongT=null;
for(let i=0;i<12;i++){
  const t=d3.querySelector('#prob').textContent.split(' =')[0], [x,o,y]=t.split(' ');
  w3.__adv(1500);
  if(o===':'){ const q=Math.floor(x/y), m=x%y; nRest++;
    press3(String(q)); if(/R/.test(d3.querySelector('#prob').textContent.split('=')[1])) sawR=true;
    if(!wrongT){ wrongT=t; press3(String((m+1)%y)); } else if(m) press3(String(m));
  } else { nMul++; for(const ch of String(x*y)) press3(ch); }
  press3('ok');
}
w3.__adv(60001); await sleep(600);
ok(sawR,'nach der ersten Ziffer erscheint „R“');
ok(/11richtig1Fehler/.test(d3.body.textContent.replace(/\s/g,'')),'R-Sprint: 11 richtig, 1 Fehler ('+nRest+' mit Rest, '+nMul+' mal)');
const wrongLi=d3.querySelector('.wrong li').textContent;
ok(wrongLi.startsWith(wrongT+' = '),'Reparaturliste zeigt die falsche Aufgabe: '+wrongLi);
const at3=(await db.query(`select a.fact,a.set_id,a.given,a.ok from attempts a join sprints s on s.id=a.sprint_id where s.student_id=$1 order by a.id`,[st3.id])).rows;
const okEnc=at3.filter(r=>r.fact.includes(':')&&r.ok).every(r=>{const [x,,y]=r.fact.split(' ');return r.given===Math.floor(x/y)*10+x%y;});
ok(at3.length===12&&okEnc,'DB: Antwort als q·10+Rest gespeichert '+JSON.stringify(at3.slice(0,3)));
d3.querySelector('#rep').click(); await sleep(100);
ok(/fehl(en|t)|kein Rest/.test(d3.body.textContent),'Reparatur zeigt den Rechenweg: '+d3.querySelector('.stage').textContent.replace(/\s+/g,' ').slice(0,80));
ok(errs3.length===0,'keine Skriptfehler Teil 3 '+errs3.join('|'));

// ---- Teil 4: Modul G. G3 geht nach der letzten Ziffer von selbst weiter, G1/G2 brauchen OK ----
const [st4]=await as('authenticated',T1,`insert into students(class_id,code,set_id,stage,tap_rate) values ($1,'G3K','G3',1,120) returning *`,[cls.id]);
const PIN4=(await as('authenticated',T1,`select teacher_new_pin($1) j`,[st4.id]))[0].j.pin;
const dom4=new JSDOM(html,{runScripts:'dangerously',url:'https://app.test/schueler.html#p='+PIN4,pretendToBeVisual:true,beforeParse(w){
  let clock=0; w.__clock=v=>clock=v; w.__adv=d=>clock+=d; w.performance.now=()=>clock;
  w.requestAnimationFrame=cb=>setTimeout(()=>cb(clock),5); w.cancelAnimationFrame=id=>clearTimeout(id);
  w.fetch=async(url,opts)=>{const fn=url.split('/rpc/')[1];const a=JSON.parse(opts.body);const keys=Object.keys(a);
    const sql=`select public.${fn}(${keys.map((k,i)=>k+'=>$'+(i+1)+(k==='p_attempts'?'::jsonb':'')).join(',')}) j`;
    const vals=keys.map(k=>k==='p_attempts'?JSON.stringify(a[k]):a[k]);
    const rows=await as('anon',null,sql,vals); return {ok:true,status:200,json:async()=>rows[0].j};};
}});
const w4=dom4.window,d4=w4.document;const errs4=[];w4.addEventListener('error',e=>errs4.push(e.message));
const press4=k=>{const b=d4.querySelector(`.pad button[data-k="${k}"]`);if(!b)throw new Error('no key '+k+' in '+d4.body.textContent.slice(0,80));b.dispatchEvent(new w4.MouseEvent('pointerdown',{bubbles:true}))};
await sleep(700);
ok(d4.body.textContent.includes('Hallo G3K')&&d4.body.textContent.includes('Zehnerübergang mit Zweistelligen'),'G3: Startseite');
w4.__clock(0); d4.querySelector('#go').click(); await sleep(2700);
let nAuto=0, nOk=0, lateTried=false, faktT=null;
for(let i=0;i<14;i++){
  const raw=d4.querySelector('#prob').textContent, t=raw.split(' =')[0];
  let r=solve(t);
  const isG3=/^\d+ [+−] \d+$/.test(t)&&!/0 [+−] \d+0$/.test(t)&&!/^\d+0 [+−] \d+0$/.test(t);
  w4.__adv(1500);
  if(isG3&&!faktT){ faktT=t; r=r-r%10+((r%10)+1)%10; }   // Einer falsch: Faktenfehler
  for(const ch of String(r)) press4(ch);
  const still=d4.querySelector('#prob').textContent.startsWith(t+' =');
  if(isG3){ nAuto++; if(still) throw new Error('kein automatisches Weiter bei '+t);
    if(!lateTried){ lateTried=true; press4('ok'); } }   // verspätetes OK direkt danach: wird ignoriert
  else { nOk++; if(!still) throw new Error('G1/G2 ohne OK weitergeschaltet: '+t); press4('ok'); }
}
w4.__adv(60001); await sleep(600);
ok(nAuto>0&&nOk>0,'G3-Sprint: G3 sofort weiter, G1/G2 warten kurz ('+nAuto+' sofort, '+nOk+' mit Nachwarten, hier per OK)');
ok(/13richtig1Fehler/.test(d4.body.textContent.replace(/\s/g,'')),'G3-Sprint: 13 richtig, 1 Fehler, verspätetes OK zählt nicht als Lücke');
const at4=(await db.query(`select a.fact,a.set_id,a.given,a.err,a.ok from attempts a join sprints s on s.id=a.sprint_id where s.student_id=$1 order by a.id`,[st4.id])).rows;
ok(at4.filter(r=>r.set_id[0]==='G').length===14&&at4.filter(r=>r.set_id[0]==='G').every(r=>/^G\d\|/.test(r.fact)),'DB: G-Antworten unter dem Schlüssel gespeichert '+JSON.stringify(at4.slice(0,2)));
const baseErr=at4.filter(r=>r.set_id[0]==='A');
ok(at4.filter(r=>r.set_id==='G3'&&!r.ok).every(r=>r.err==='fakt'),'DB: Fehlerart „fakt“ beim G3-Fehler gespeichert');
ok(baseErr.length===1&&!baseErr[0].ok,'Faktenfehler bei '+faktT+' zählt auch bei der Grundaufgabe '+JSON.stringify(baseErr));
const mem4=(await db.query(`select fact from fact_memory where student_id=$1`,[st4.id])).rows.map(r=>r.fact);
ok(mem4.some(f=>f.startsWith('G3|'))&&mem4.includes(baseErr[0]&&baseErr[0].fact),'Gedächtnis: G-Schlüssel und Grundaufgabe');
d4.querySelector('#rep').click(); await sleep(100); press4('ok'); await sleep(50);
const rq=d4.querySelector('#prob').textContent.split(' =')[0]; for(const ch of String(solve(rq))) press4(ch); await sleep(400);
ok(d4.body.textContent.includes('Anschauen'),'Reparatur: G3 auch ohne OK (nächster Schritt erreicht)');
ok(errs4.length===0,'keine Skriptfehler Teil 4 '+errs4.join('|'));

// ---- Teil 5: G2 – Nachwarten auf eine weitere 0, zu kurze Antworten nach einer Pause ----
await db.exec(`update students set set_id='G2' where id='${st4.id}'`);
const dom5=new JSDOM(html,{runScripts:'dangerously',url:'https://app.test/schueler.html#p='+PIN4,pretendToBeVisual:true,beforeParse(w){
  let clock=0; w.__clock=v=>clock=v; w.__adv=d=>clock+=d; w.performance.now=()=>clock;
  w.requestAnimationFrame=cb=>setTimeout(()=>cb(clock),5); w.cancelAnimationFrame=id=>clearTimeout(id);
  w.fetch=async(url,opts)=>{const fn=url.split('/rpc/')[1];const a=JSON.parse(opts.body);const keys=Object.keys(a);
    const sql=`select public.${fn}(${keys.map((k,i)=>k+'=>$'+(i+1)+(k==='p_attempts'?'::jsonb':'')).join(',')}) j`;
    const vals=keys.map(k=>k==='p_attempts'?JSON.stringify(a[k]):a[k]);
    const rows=await as('anon',null,sql,vals); return {ok:true,status:200,json:async()=>rows[0].j};};
}});
const w5=dom5.window,d5=w5.document;const errs5=[];w5.addEventListener('error',e=>errs5.push(e.message));
const press5=k=>{const b=d5.querySelector(`.pad button[data-k="${k}"]`);if(!b)throw new Error('no key '+k);b.dispatchEvent(new w5.MouseEvent('pointerdown',{bubbles:true}))};
const cur5=()=>d5.querySelector('#prob').textContent.split(' =')[0];
await sleep(700); w5.__clock(0); d5.querySelector('#go').click(); await sleep(2700);
let t5=cur5(); w5.__adv(1500); for(const ch of String(solve(t5))) press5(ch);
ok(cur5()===t5,'G2: richtige Länge erreicht, App wartet noch kurz ('+t5+')');
// Zeitabhängig: bis zu 5 s warten statt einer festen Zeit (GitHub-Rechner sind manchmal langsam)
const waitFor=async(cond,ms=5000)=>{const t=Date.now();while(!cond()&&Date.now()-t<ms) await sleep(50);return cond();};
ok(await waitFor(()=>cur5()!==t5),'G2: nach 0,35 s ohne OK weiter');
t5=cur5(); w5.__adv(1500); for(const ch of String(solve(t5))+'0') press5(ch);
ok(cur5()!==t5,'G2: zusätzliche 0 wird sofort gewertet ('+t5+' → '+solve(t5)+'0)');
t5=cur5(); w5.__adv(1500); for(const ch of String(solve(t5)).slice(0,-1)) press5(ch);
await sleep(600); ok(cur5()===t5,'G2: zu kurze Antwort, nach 0,6 s noch nicht gewertet');
ok(await waitFor(()=>cur5()!==t5),'G2: zu kurze Antwort nach 1,5 s gewertet');
w5.__adv(60001); await sleep(600);
ok(/1richtig2Fehler/.test(d5.body.textContent.replace(/\s/g,'')),'G2-Sprint: 1 richtig, 2 Fehler');
ok(errs5.length===0,'keine Skriptfehler Teil 5 '+errs5.join('|'));
// ---- Teil 6: Wertungssprint ohne Unterricht (Pilot) ----
const [cls6]=await as('authenticated',T1,`insert into classes(name) values ('pilot') returning *`);
const [st6]=await as('authenticated',T1,`insert into students(class_id,code,set_id,stage,tap_rate,solo_per_day) values ($1,'PI','M5',2,120,2) returning *`,[cls6.id]);
const PIN6=(await as('authenticated',T1,`select teacher_new_pin($1) j`,[st6.id]))[0].j.pin;
const dom6=new JSDOM(html,{runScripts:'dangerously',url:'https://app.test/schueler.html#p='+PIN6,pretendToBeVisual:true,beforeParse(w){
  let clock=0; w.__clock=v=>clock=v; w.__adv=d=>clock+=d; w.performance.now=()=>clock;
  w.requestAnimationFrame=cb=>setTimeout(()=>cb(clock),5); w.cancelAnimationFrame=id=>clearTimeout(id);
  w.fetch=async(url,opts)=>{const fn=url.split('/rpc/')[1];const a=JSON.parse(opts.body);const keys=Object.keys(a);
    const sql=`select public.${fn}(${keys.map((k,i)=>k+'=>$'+(i+1)+(k==='p_attempts'?'::jsonb':'')).join(',')}) j`;
    const vals=keys.map(k=>k==='p_attempts'?JSON.stringify(a[k]):a[k]);
    const rows=await as('anon',null,sql,vals); return {ok:true,status:200,json:async()=>rows[0].j};};
}});
const w6=dom6.window,d6=w6.document;const errs6=[];w6.addEventListener('error',e=>errs6.push(e.message));
const press6=k=>{const b=d6.querySelector(`.pad button[data-k="${k}"]`);if(!b)throw new Error('no key '+k);b.dispatchEvent(new w6.MouseEvent('pointerdown',{bubbles:true}))};
await sleep(700);
ok(d6.body.textContent.includes('Wertungssprint')&&d6.body.textContent.includes('Heute noch 2 von 2')&&d6.querySelector('#solo'),'Pilot: Karte Wertungssprint, 2 frei');
ok(d6.body.textContent.includes('zählen der Wertungssprint und der Sprint im Unterricht'),'Pilot: Hinweistext angepasst');
w6.__clock(0); d6.querySelector('#solo').click(); await sleep(3000);
for(let i=0;i<3;i++){ const t=d6.querySelector('#prob').textContent.split(' =')[0]; w6.__adv(1200); for(const ch of String(solve(t))) press6(ch); press6('ok'); }
w6.__adv(60001); await sleep(600);
ok(d6.body.textContent.includes('zählt als Wertungssprint'),'Ergebnis: zählt als Wertungssprint');
const r6=(await db.query(`select in_class, solo, correct from sprints where student_id=$1 order by id desc limit 1`,[st6.id])).rows[0];
ok(r6.in_class===true&&r6.solo===true&&r6.correct===3,'DB: Wertungssprint '+JSON.stringify(r6));
d6.querySelector('#home').click(); await sleep(500);
ok(d6.body.textContent.includes('Der nächste geht ab')&&!d6.querySelector('#solo'),'danach: nächster erst in 3 Stunden');
ok(errs6.length===0,'keine Skriptfehler Teil 6 '+errs6.join('|'));
// ---- Teil 7: Anmelden per Kamera (Kamera und QR-Erkennung simuliert) ----
{
  const [st7]=await as('authenticated',T1,`insert into students(class_id,code,set_id,tap_rate) values ($1,'CAM','A1',120) returning *`,[cls6.id]);
  const PIN7=(await as('authenticated',T1,`select teacher_new_pin($1) j`,[st7.id]))[0].j.pin;
  let detects=0, stopped=0;
  const dom7=new JSDOM(html,{runScripts:'dangerously',url:'https://app.test/schueler.html',pretendToBeVisual:true,beforeParse(w){
    w.requestAnimationFrame=cb=>setTimeout(()=>cb(0),5); w.cancelAnimationFrame=id=>clearTimeout(id);
    const track={stop(){stopped++},applyConstraints:async()=>{}};
    Object.defineProperty(w.navigator,'mediaDevices',{value:{getUserMedia:async c=>{w.__constraints=c;return{getTracks:()=>[track],getVideoTracks:()=>[track]}}}});
    w.HTMLMediaElement.prototype.play=async()=>{};
    Object.defineProperty(w.HTMLVideoElement.prototype,'videoWidth',{get:()=>1920});
    Object.defineProperty(w.HTMLVideoElement.prototype,'videoHeight',{get:()=>1080});
    // erst nichts, dann ein fremder QR-Code, dann die Karte
    w.BarcodeDetector=class{static async getSupportedFormats(){return['qr_code']} async detect(){detects++;return detects<3?[]:detects<5?[{rawValue:'https://example.org/'}]:[{rawValue:'https://x.test/schueler.html#p='+PIN7}]}};
    w.fetch=async(url,opts)=>{const fn=url.split('/rpc/')[1];const a=JSON.parse(opts.body);const keys=Object.keys(a);
      const sql=`select public.${fn}(${keys.map((k,i)=>k+'=>$'+(i+1)+(k==='p_attempts'?'::jsonb':'')).join(',')}) j`;
      const vals=keys.map(k=>k==='p_attempts'?JSON.stringify(a[k]):a[k]);
      const rows=await as('anon',null,sql,vals); return {ok:true,status:200,json:async()=>rows[0].j};};
  }});
  const w7=dom7.window,d7=w7.document;const errs7=[];w7.addEventListener('error',e=>errs7.push(e.message));
  await sleep(400);
  d7.querySelector('#scan').click(); await sleep(350);
  ok(w7.__constraints&&w7.__constraints.video.width.ideal===1920,'Kamera: hohe Auflösung angefragt');
  ok(/kein QR-Code einer Zugangskarte/.test(d7.body.textContent),'fremder QR-Code: Hinweis');
  await sleep(500);
  ok(d7.body.textContent.includes('Hallo CAM'),'Karte gescannt: angemeldet');
  ok(stopped===1,'Kamera danach ausgeschaltet');
  ok(errs7.length===0,'keine Skriptfehler Teil 7 '+errs7.join('|'));
}
// ---- Teil 8: Einstufung in der App ----
{
  const [st8]=await as('authenticated',T1,`insert into students(class_id,code,set_id,tap_rate,goal_app) values ($1,'EIN','A1',120,4) returning *`,[cls6.id]);
  const PIN8=(await as('authenticated',T1,`select teacher_new_pin($1) j`,[st8.id]))[0].j.pin;
  const dom8=new JSDOM(html,{runScripts:'dangerously',url:'https://app.test/schueler.html#p='+PIN8,pretendToBeVisual:true,beforeParse(w){
    let clock=0; w.__clock=v=>clock=v; w.__adv=d=>clock+=d; w.performance.now=()=>clock;
    w.requestAnimationFrame=cb=>setTimeout(()=>cb(clock),5); w.cancelAnimationFrame=id=>clearTimeout(id);
    w.fetch=async(url,opts)=>{const fn=url.split('/rpc/')[1];const a=JSON.parse(opts.body);const keys=Object.keys(a);
      const sql=`select public.${fn}(${keys.map((k,i)=>k+'=>$'+(i+1)+(k==='p_attempts'?'::jsonb':'')).join(',')}) j`;
      const vals=keys.map(k=>k==='p_attempts'?JSON.stringify(a[k]):a[k]);
      const rows=await as('anon',null,sql,vals); return {ok:true,status:200,json:async()=>rows[0].j};};
  }});
  const w8=dom8.window,d8=w8.document;const errs8=[];w8.addEventListener('error',e=>errs8.push(e.message));
  const press8=k=>{const b=d8.querySelector(`.pad button[data-k="${k}"]`);if(!b)throw new Error('no key '+k);b.dispatchEvent(new w8.MouseEvent('pointerdown',{bubbles:true}))};
  const prob8=()=>d8.querySelector('#prob').textContent.split(' =')[0];
  await sleep(700);
  ok(d8.body.textContent.includes('Einstufung · Plus und Minus')&&d8.querySelector('#place')&&!d8.querySelector('#go'),'Einstufungskarte statt Sprint-Knöpfen');
  ok(/mindestens 2 richtige/.test(d8.body.textContent),'nötige Anzahl angezeigt (halbes Ziel)');
  w8.__clock(0); d8.querySelector('#place').click(); await sleep(2900);
  ok(d8.querySelector('#secs').textContent==='30','30 Sekunden');
  for(let i=0;i<3;i++){ const t=prob8(); ok(/^\d+ [+−] \d+$/.test(t),'nur Aufgaben aus A1: '+t); w8.__adv(1200); for(const ch of String(solve(t))) press8(ch); press8('ok'); await sleep(450); }
  w8.__adv(30001); await sleep(700);
  ok(d8.body.textContent.includes('A1 übersprungen')&&d8.querySelector('#next'),'A1 übersprungen, weiter mit A2');
  d8.querySelector('#next').click(); await sleep(2900);
  w8.__adv(1200); press8('ok'); await sleep(50); w8.__adv(1200); press8('ok'); await sleep(50);
  w8.__adv(30001); await sleep(700);
  ok(d8.body.textContent.includes('Hier fängst du an: A2'),'A2 nicht bestanden: Start in A2');
  const r8=(await db.query(`select set_id, stage, placed from students where id=$1`,[st8.id])).rows[0];
  ok(r8.set_id==='A2'&&r8.stage===1&&JSON.stringify(r8.placed)==='["A"]','DB: '+JSON.stringify(r8));
  d8.querySelector('#home').click(); await sleep(500);
  ok(d8.querySelector('#go')&&!d8.querySelector('#place'),'danach normales Training, keine Einstufung mehr');
  ok(errs8.length===0,'keine Skriptfehler Teil 8 '+errs8.join('|'));
}
// ---- Teil 9: Startseite nach dem Sprint aktuell (Speichern langsam, Kind tippt sofort „Fertig“) ----
{
  const [st9]=await as('authenticated',T1,`insert into students(class_id,code,set_id,stage,tap_rate) values ($1,'FR9','A1',2,120) returning *`,[cls.id]);
  await db.exec(`insert into sprints(student_id,set_id,correct,errors,kind,medium,mode) values ('${st9.id}','A1',120,0,'T','app','tipp')`);
  const pin9=(await as('authenticated',T1,`select teacher_new_pin($1) j`,[st9.id]))[0].j.pin;
  const dom9=new JSDOM(html,{runScripts:'dangerously',url:'https://app.test/schueler.html#p='+pin9,pretendToBeVisual:true,beforeParse(w){
    let clock=0; w.__clock=v=>clock=v; w.__adv=d=>clock+=d; w.performance.now=()=>clock;
    w.requestAnimationFrame=cb=>setTimeout(()=>cb(clock),5); w.cancelAnimationFrame=id=>clearTimeout(id);
    w.fetch=async(url,opts)=>{const fn=url.split('/rpc/')[1];const a=JSON.parse(opts.body);const keys=Object.keys(a);
      if(fn==='student_save') await new Promise(r=>setTimeout(r,800));   // langsame Verbindung
      const sql=`select public.${fn}(${keys.map((k,i)=>k+'=>$'+(i+1)+(k==='p_attempts'?'::jsonb':'')).join(',')}) j`;
      const vals=keys.map(k=>k==='p_attempts'?JSON.stringify(a[k]):a[k]);
      const rows=await as('anon',null,sql,vals); return {ok:true,status:200,json:async()=>rows[0].j};};
  }});
  const w9=dom9.window,d9=w9.document; const press9=k=>{const b=d9.querySelector(`.pad button[data-k="${k}"]`);if(!b)throw new Error('no key '+k);b.dispatchEvent(new w9.MouseEvent('pointerdown',{bubbles:true}))};
  const fig=()=>[...d9.querySelectorAll('.fig div')].map(x=>x.textContent.replace(/\s+/g,''));
  await sleep(800);
  w9.__clock(0); d9.querySelector('#go').click(); await sleep(2700);
  for(let i=0;i<3;i++){ const t=d9.querySelector('#prob').textContent.split(' =')[0]; w9.__adv(1500); for(const ch of String(solve(t))) press9(ch); }
  const t9=d9.querySelector('#prob').textContent.split(' =')[0]; w9.__adv(1500); for(const ch of String(solve(t9)+1)) press9(ch); press9('ok');   // ein Fehler → Reparatur
  w9.__adv(60001); await sleep(100);
  d9.querySelector('#home').click(); await sleep(100);
  ok(/Wird gespeichert/.test(d9.querySelector('#home').textContent),'„Fertig“ wartet aufs Speichern');
  await sleep(1500);
  ok(fig().some(x=>x==='3letzterSprint')&&fig().some(x=>x==='1Sprintsheute'),'Startseite danach aktuell: letzter Sprint 3, Sprints heute 1 '+JSON.stringify(fig()));
  // Reparatur nach einem zweiten Sprint: zurück zur Startseite ebenfalls mit neuem Stand
  w9.__clock(0); d9.querySelector('#go').click(); await sleep(2700);
  const t2=d9.querySelector('#prob').textContent.split(' =')[0]; w9.__adv(1500); for(const ch of String(solve(t2)+1)) press9(ch); press9('ok');
  w9.__adv(60001); await sleep(100);
  d9.querySelector('#rep').click(); await sleep(100);
  for(let k=0;k<3;k++){ press9('ok'); await sleep(50); const q=d9.querySelector('#prob').textContent.split(' =')[0]; for(const ch of String(solve(q))) press9(ch); await sleep(500); }
  await sleep(1800);
  ok(/Reparatur geschafft/.test(d9.body.textContent)&&fig().some(x=>x==='2Sprintsheute')&&fig().some(x=>x==='0letzterSprint'),'nach der Reparatur: Startseite mit neuem Stand (2 Sprints heute) '+JSON.stringify(fig()));
}
process.exit();
