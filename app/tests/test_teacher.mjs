import { JSDOM } from 'jsdom'; import fs from 'fs'; import { teacherLoad } from './fake_load.mjs';
const P=new URL('../web/', import.meta.url).pathname;
let html=fs.readFileSync(P+'lehrer.html','utf8');
html=html.replace('<script src="config.js"></script>','<script>window.SPRINT_CONFIG={supabaseUrl:"https://x.test",supabaseAnonKey:"k"}</script>')
 .replace('<script src="vendor/supabase.js"></script>','<script>window.supabase={createClient:()=>window.__fake}</script>')
 .replace('<script src="vendor/qrcode.js"></script>',()=>'<script>'+fs.readFileSync(P+'vendor/qrcode.js','utf8')+'</script>')
 .replace('<script src="shared.js"></script>',()=>'<script>'+fs.readFileSync(P+'shared.js','utf8')+'</script>');
const today=new Date().toISOString().slice(0,10);
const add=(s,n)=>new Date(Date.parse(s)+n*864e5).toISOString().slice(0,10);
const T={classes:[{id:'c1',name:'6b',join_code:'K7M3QX',created_at:'1',paper:true}],
 students:[{id:'s1',class_id:'c1',code:'01',grp:'B',write_rate:90,tap_rate:75,goal_paper:0,goal_app:0,set_id:'M5',stage:2,since:add(today,-20),done:[{set:'M4',d:add(today,-21),checks:[]}],diag:[],has_pin:true},
           {id:'s2',class_id:'c1',code:'02',grp:'A',write_rate:0,tap_rate:0,goal_paper:0,goal_app:0,set_id:'A6',stage:1,since:add(today,-3),done:[],diag:[],has_pin:false}],
 sprints:[], fact_memory:[{student_id:'s1',fact:'7 · 8',set_id:'M7',stability:2,last_review:add(today,-12),due:add(today,-10),reps:3,lapses:2},{student_id:'s1',fact:'3 · 4',set_id:'M5',stability:40,last_review:add(today,-3),due:add(today,37),reps:4,lapses:0},{student_id:'s2',fact:'2 + 2',set_id:'A3',stability:5,last_review:today,due:add(today,5),reps:1,lapses:0}]};
let id=1;for(let i=10;i>=0;i--){T.sprints.push({id:id++,student_id:'s1',d:add(today,-i),set_id:'M5',correct:28+i%3,errors:1,kind:'T',medium:'papier',mode:'sprint',created_at:add(today,-i)});T.sprints.push({id:id++,student_id:'s1',d:add(today,-i),set_id:'M5',correct:24+(10-i),errors:0,kind:'T',medium:'app',mode:'sprint',in_class:true,created_at:add(today,-i)+'z'});}
T.sprints.push({id:id++,student_id:'s1',d:today,set_id:'M5',correct:33,errors:0,kind:'T',medium:'app',mode:'sprint',in_class:true,solo:true,created_at:today+'zz'});
for(let i=0;i<1500;i++) T.sprints.push({id:id++,student_id:'s1',d:add(today,-(i%50)),set_id:'M5',correct:5,errors:0,kind:'T',medium:'app',mode:'ueben',in_class:false,solo:false,created_at:add(today,-(i%50))+'u'});
T.sprints.push({id:id++,student_id:'s1',d:add(today,-30),set_id:'M1',correct:20,errors:0,kind:'T',medium:'app',mode:'einstufung',in_class:false,skipped:true,created_at:add(today,-30)});
T.sprints.push({id:id++,student_id:'s1',d:add(today,-40),set_id:'M4',correct:90,errors:0,kind:'T',medium:'app',mode:'tipp',in_class:false,solo:false,created_at:add(today,-40)+'t'});
const calls=[];
class B{constructor(t){this.t=t;this.f=[];this.op='select';this.p=null;this.one=false;this.rng=null}
 select(c,o){this.cnt=!!(o&&o.count);this.head=!!(o&&o.head);return this} neq(k,v){this.f.push(r=>r[k]!==v);return this} limit(n){this.lim=n;return this} insert(p){this.op='insert';this.p=Array.isArray(p)?p:[p];return this} update(p){this.op='update';this.p=p;return this} delete(){this.op='delete';return this}
 eq(k,v){this.f.push(r=>r[k]===v);return this} in(k,v){this.f.push(r=>v.includes(r[k]));return this} gte(k,v){this.f.push(r=>r[k]>=v);return this}
 order(){return this} range(a,b){this.rng=[a,b];return this} single(){this.one=true;return this}
 exec(){const tb=T[this.t];calls.push(this.op+':'+this.t);
  if(this.op==='insert'){const rows=this.p.map(r=>({id:'n'+(id++),join_code:'NEW123',grp:'B',write_rate:0,tap_rate:0,goal_paper:0,goal_app:0,set_id:'A1',stage:1,since:today,done:[],diag:[],has_pin:false,...r}));tb.push(...rows);return this.one?rows[0]:rows}
  const m=tb.filter(r=>this.f.every(f=>f(r)));
  if(this.op==='update'){m.forEach(r=>Object.assign(r,this.p));return m}
  if(this.op==='delete'){T[this.t]=tb.filter(r=>!m.includes(r));return m}
  this.total=m.length; let out=this.rng?m.slice(this.rng[0],this.rng[1]+1):m; if(this.lim!=null) out=out.slice(0,this.lim); return this.head?null:out}
 then(res,rej){const data=this.exec();return Promise.resolve({data,error:null,count:this.cnt?this.total:null}).then(res,rej)}}
const rpcs={teacher_load:a=>{calls.push('load');return teacherLoad(T,a)},teacher_reminder_info:a=>({secret:'abc123geheim',students:1}),teacher_open_window:a=>{calls.push('open:'+a.p_minutes);return{until:new Date(Date.now()+a.p_minutes*60000).toISOString()}},teacher_close_window:a=>{calls.push('close');return{ok:true}},teacher_paper:a=>{calls.push('paper:'+JSON.stringify(a));return a.p_correct===41?{ok:true,id:9999,student:{advanced:'set',checks:['M4'],set_id:'A7',stage:1,since:today,since_sprint:9999,done:[{set:'A6',d:today,checks:[]}]}}:{ok:true}},teacher_new_pin:a=>{calls.push('pin:'+a.p_student);return{pin:'0'+String(1000000+id++).slice(-7)}},
 teacher_fact_stats:a=>[{fact:'G2|3·7',set_id:'G2',n:10,errors:5,median_ms:4200,e_fakt:3,e_stelle:2,e_vz:0},{fact:'D3|2·4',set_id:'D3',n:8,errors:4,median_ms:5000,e_fakt:1,e_stelle:3,e_vz:0},{fact:'N2|3·4',set_id:'N2',n:6,errors:3,median_ms:3000,e_fakt:0,e_stelle:0,e_vz:2},{fact:'7 · 8',set_id:'M7',n:12,errors:4,median_ms:3800},{fact:'56 : 8',set_id:'M7',n:6,errors:1,median_ms:3100},{fact:'4 · 6',set_id:'M5',n:9,errors:0,median_ms:1200},{fact:'8 + 5',set_id:'A6',n:5,errors:1,median_ms:2400}]};
const dom=new JSDOM(html,{runScripts:'dangerously',url:'https://app.test/lehrer.html#erfassen',pretendToBeVisual:true,beforeParse(w){
 w.__fake={auth:{getSession:async()=>({data:{session:{user:{id:'t'}}}}),signOut:async()=>{}},from:t=>new B(t),rpc:(fn,a)=>Promise.resolve({data:rpcs[fn](a),error:null})};
 w.__blobs=[]; w.URL.createObjectURL=b=>{w.__blobs.push(b);return 'blob:x'};
 w.ResizeObserver=class{constructor(cb){this.cb=cb}observe(){setTimeout(()=>this.cb(),0)}disconnect(){}};
 w.print=()=>calls.push('print'); w.confirm=()=>true; if(!w.crypto||!w.crypto.subtle) Object.defineProperty(w,'crypto',{value:globalThis.crypto});
 Object.defineProperty(w.HTMLElement.prototype,'clientWidth',{get(){return 700}});Object.defineProperty(w.HTMLElement.prototype,'clientHeight',{get(){return 300}});
}});
const w=dom.window,d=w.document;const errs=[];w.addEventListener('error',e=>errs.push(e.message));w.addEventListener('unhandledrejection',e=>errs.push('rej '+e.reason));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const ok=(c,m)=>{console.log(c?'OK  ':'FAIL',m);if(!c)process.exitCode=1};
const go=async h=>{w.location.hash=h;w.dispatchEvent(new w.HashChangeEvent('hashchange'));await sleep(80)};
const click=sel=>d.querySelector(sel).dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
await sleep(300);
ok(d.querySelectorAll('#sheet tbody tr').length===2,'erfassen rows');
ok(/Kriterium erreicht/.test(d.body.textContent),'criterion chip (app) '+d.querySelector('#sheet .hn').textContent);
const inp=d.querySelector('#sheet tr[data-sid=s2] input[data-f=correct]');inp.value='17';inp.dispatchEvent(new w.Event('change',{bubbles:true}));await sleep(50);
ok(calls.some(c=>c.startsWith('paper:')&&c.includes('"p_correct":17')),'paper rpc');
{ const i2=d.querySelector('#sheet tr[data-sid=s2] input[data-f=correct]');i2.value='41';i2.dispatchEvent(new w.Event('change',{bubbles:true}));await sleep(80);
  const t=d.querySelector('#toast').textContent;
  ok(/A6 geschafft → weiter mit A7/.test(t)&&/Kontrolle M4 bestanden/.test(t),'Papiereingabe: automatischer Satzwechsel gemeldet: '+t);
  ok(d.querySelector('#sheet tr[data-sid=s2] .set').textContent==='A7','Zeile zeigt neuen Satz (vom Server)');
  i2.value='';i2.dispatchEvent(new w.Event('change',{bubbles:true}));await sleep(50); }
ok(d.querySelector('#figs').textContent.includes('1 / 2'),'header counts '+d.querySelector('#figs').textContent.slice(0,40));
await go('klasse'); ok(d.querySelector('main table tbody tr')!=null,'klasse table');
await sleep(100);
{ const ap=d.querySelector('#actpanel'); ok(ap&&/heute aktiv/.test(ap.textContent),'Zuletzt aktiv: Übersicht');
  const tiles=[...ap.querySelectorAll('.tile .n')].map(x=>x.textContent); ok(tiles.join(',')==='1,0,0,1','Zuletzt aktiv: 1 heute, 1 noch nie ('+tiles+')');
  const rows=[...ap.querySelectorAll('tbody tr')].map(tr=>tr.textContent); ok(/^02.*noch nie/.test(rows[0])&&/^01.*heute.*Wertungssprint/.test(rows[1]),'Zuletzt aktiv: noch nie zuerst, dann heute mit Art');
  const c1=d.querySelector('main > .scroll td.lastact[data-sid="s1"]'); ok(c1&&/heute/.test(c1.textContent),'Zuletzt aktiv: Spalte in der Klassentabelle'); }
{ const rows=[...d.querySelectorAll('#devpanel .dv')].map(r=>[r.querySelector('.code').textContent,r.querySelector('.num').textContent,r.querySelector('.dv-bar').className]);
  const tiles=[...d.querySelectorAll('.tiles .tile')].map(t=>t.textContent.replace(/\s+/g,' ').trim());
  ok(rows.length===1&&rows[0][0]==='01'&&rows[0][1]==='+10 %'&&/pos/.test(rows[0][2]),'Abweichung vom Ziel: 01 im letzten gezählten Sprint +10 % (33 bei Ziel 30) '+JSON.stringify(rows));
  ok(/Noch kein gezählter Sprint: 02/.test(d.querySelector('#devpanel').textContent)&&tiles.includes('1auf oder über dem Ziel')&&tiles.includes('+10 %Median der Klasse'),'Übersicht: Kacheln und Kinder ohne Sprint '+JSON.stringify(tiles));
  ok(d.querySelector('#devpanel details table tbody tr td:last-child').textContent==='+10 %','Tabellenansicht der Abweichung'); }
await go('schueler'); await sleep(100);
ok(d.querySelector('#chart').innerHTML.includes('polyline'),'chart drawn');
ok(d.querySelector('#chart').innerHTML.includes('Ziel App'),'two goals');
ok(d.querySelector('#chart').innerHTML.includes('Wertungssprint (selbst)')&&d.body.textContent.includes('App · Wertungssprint (selbst)'),'Wertungssprint in Kurve und Einträgen gekennzeichnet');
ok(d.querySelector('#stufacts table')!=null,'student facts table');
ok(/Tipptempo/.test(d.body.textContent)&&/Aktuell 75 Ziffern pro Minute/.test(d.body.textContent)&&/Nächster Tipptest: eine Woche nach dem ersten Test/.test(d.body.textContent),'Tipptempo: aktueller Wert, Verlauf, nächster Nachtest');
ok(/Tipptest fällig/.test(d.body.textContent),'Hinweis: Tipptest fällig');
ok(/Üben ohne Zeit \(App\): 1500-mal/.test(d.querySelector('#stuprac').textContent)&&![...d.querySelectorAll('table td')].some(td=>td.textContent==='5'&&/Üben/.test(td.parentNode.textContent)),'Üben-Einträge: nicht mitgeladen, als Hinweis beim Kind '+d.querySelector('#stuprac').textContent);
ok(/Übersprungen: M1/.test(d.body.textContent)&&d.body.textContent.includes('Einstufung (30 s) · übersprungen'),'Einstufung: übersprungene Sätze und Eintrag');
{ const s1=T.students.find(x=>x.id==='s1'), keep={set_id:s1.set_id,stage:s1.stage,since:s1.since,since_sprint:s1.since_sprint,placed:s1.placed};
  w.confirm=()=>true; click('[data-act=replace]'); await sleep(100);
  ok(s1.set_id==='M1'&&s1.stage===1&&Array.isArray(s1.placed)&&!s1.placed.includes('M')&&/Einstufung offen/.test(d.body.textContent),'Einstufung neu freigegeben: zurück auf M1, Hinweis');
  Object.assign(s1,keep); await go('schueler'); await sleep(100); }
{ const m=d.querySelector('#stumem'); ok(m&&/2 Fakten im Gedächtnis/.test(m.textContent)&&/1<\/b> heute fällig|1 heute fällig/.test(m.innerHTML.replace(/<b>/g,''))&&m.querySelector('tbody tr td').textContent==='7 · 8'&&/seit 10 T\./.test(m.textContent),'FSRS-Bereich: Gedächtnis, fällig, wackeligster Fakt zuerst: '+(m&&m.textContent.slice(0,120))); }
await go('fakten'); await sleep(100);
ok(d.querySelector('.hm')!=null&&d.querySelector('#worst table')!=null,'heatmap + worst');
const cell=[...d.querySelectorAll('.hm td')].find(td=>td.textContent==='3,6');ok(!!cell,'7·8 family cell 3,6 s (weighted)');
click('[data-act=op][data-o=A]');await sleep(100);ok(d.querySelector('.hm')!=null,'addition heatmap');
click('[data-act=op][data-o=X]');await sleep(100);
{ const rows=[...d.querySelectorAll('#hm tbody tr')].map(tr=>[...tr.children].map(td=>td.textContent));
  const g2=rows.find(r=>r[0]==='wie 3 · 7'), d3=rows.find(r=>r[0]==='wie 2 · 4');
  ok(g2&&g2[4]==='3'&&g2[5]==='2'&&d3&&d3[4]==='1'&&d3[5]==='3','Weitere Module: Fakt- und Stellenfehler je Aufgabentyp '+JSON.stringify(g2));
  const mk=[...d.querySelectorAll('#errkinds tbody tr')].map(tr=>[...tr.children].map(td=>td.textContent.trim()).join(' ').replace(/\s+/g,' '));
  ok(mk.length===3&&/^G Große Zahlen 5 3 60 % 2 40 % 0 0 %/.test(mk[1])&&/^N Negative Zahlen 3 0 0 % 0 0 % 2 67 % 1 33 %/.test(mk[2]),'Fehlerarten je Modul '+JSON.stringify(mk));
  ok(/Faktenfehler/.test(d.querySelector('#worst').textContent)&&/Stellenwertfehler/.test(d.querySelector('#worst').textContent),'Erklärung der Fehlerarten'); }
await go('verwalten'); await sleep(150);
{ const p=d.querySelector('#rempanel');
  ok(p&&p.querySelector('[data-act=rem-on]').checked&&p.querySelector('[data-act=rem-time]').value==='16:30'&&/1 von 2 Kindern/.test(p.textContent),'Verwalten: Erinnerung an, 16:30, angemeldete Kinder');
  const tm=p.querySelector('[data-act=rem-time]'); tm.value='17:15'; tm.dispatchEvent(new w.Event('change',{bubbles:true})); await sleep(100);
  const we=p.querySelector('[data-act=rem-weekend]'); we.checked=true; we.dispatchEvent(new w.Event('change',{bubbles:true})); await sleep(100);
  ok(T.classes[0].reminder_time==='17:15'&&T.classes[0].reminder_weekend===true,'Uhrzeit und Wochenende gespeichert');
  await go('einstellungen'); await sleep(100);   // Einrichtung der Erinnerungen: unter „Einstellungen“
  click('[data-act=rem-keys]'); await sleep(300);
  const keys=[...d.querySelectorAll('#remkeys input')].map(i=>i.value);
  ok(keys.length===2&&/^[A-Za-z0-9_-]{87}$/.test(keys[0])&&/^[A-Za-z0-9_-]{43}$/.test(keys[1]),'Schlüsselpaar im Browser erzeugt (öffentlich 87, privat 43 Zeichen)');
  click('[data-act=rem-secret]'); await sleep(100);
  ok([...d.querySelectorAll('#remkeys input')].some(i=>i.value==='abc123geheim'),'Geheimwort für den Absender angezeigt'); }
// Getrennt: „Einstellungen“ (allgemein) und „Klasse verwalten“ (nur die gewählte Klasse)
{ const navs=[...d.querySelectorAll('nav a')].map(x=>x.textContent);
  ok(navs.includes('Klasse verwalten')&&navs.includes('Einstellungen'),'Reiter „Klasse verwalten“ und „Einstellungen“');
  ok(d.querySelector('[data-act=addcls]')&&d.querySelector('[data-act=demo-load]')&&d.querySelector('#remsetup')&&!d.querySelector('#stutab')&&!d.querySelector('#rempanel'),'Einstellungen: Klassen, Demo, Einrichtung der Erinnerungen, keine Kindertabelle');
  T.classes.push({id:'c8',name:'8z',created_at:'3',paper:false});   // zweite Klasse für „für alle Klassen“
  const t=d.querySelector('#ra-time'); t.value='17:00'; click('[data-act=rem-all]'); await sleep(50);
  ok(/^Für deine Klasse: Erinnerung an, 17:00 Uhr, (an Schultagen|auch am Wochenende)\?$/.test(d.querySelector('#modal p').textContent),'Rückfrage: Erinnerung für alle Klassen ('+d.querySelector('#modal p').textContent+')');
  d.querySelector('#modal .ok').click(); await sleep(150);
  ok(T.classes.filter(k=>k.id==='c1').every(k=>k.reminder_time==='17:00'&&k.reminders===true),'Erinnerung für alle Klassen übernommen (17:00)');
  T.classes.pop(); T.classes[0].reminder_time='16:30';
  await go('verwalten'); await sleep(150);
  ok(d.querySelector('#stutab')&&d.querySelector('#rempanel')&&d.querySelector('input[data-act=paper]')&&!d.querySelector('[data-act=addcls]')&&!d.querySelector('[data-act=demo-load]')&&!d.querySelector('[data-act=rem-keys]'),'Klasse verwalten: Kinder, Papier, Stundenplan, Erinnerung der Klasse; nichts Allgemeines'); }
// „Für alle“-Zeile: Wertungssprints für die ganze Klasse auf einmal
{ const sel=()=>d.querySelector('#stutab .allrow [data-all=solo_per_day]');
  ok(sel()&&/Für alle/.test(d.querySelector('#stutab .allrow').textContent),'Verwalten: Zeile „Für alle“ in der Kindertabelle');
  sel().value='2'; sel().dispatchEvent(new w.Event('change',{bubbles:true})); await sleep(50);
  ok(/Für alle 2 Kinder der Klasse setzen: Wertungssprints 2 pro Tag/.test(d.querySelector('#modal p').textContent),'Rückfrage vor dem Ändern');
  d.querySelector('#modal .ok').click(); await sleep(150);
  ok(T.students.filter(x=>x.class_id==='c1').every(x=>x.solo_per_day===2)&&[...d.querySelectorAll('#stutab tr[data-sid] [data-f=solo_per_day]')].every(x=>x.value==='2')&&sel().value==='','Wertungssprints für alle auf 2/Tag gespeichert und angezeigt');
  const g=d.querySelector('#stutab .allrow [data-all=grp]'); g.value='C'; g.dispatchEvent(new w.Event('change',{bubbles:true})); await sleep(50);
  d.querySelector('#modal .no, #modal button:not(.ok)').click(); await sleep(100);
  ok(!T.students.some(x=>x.grp==='C')&&d.querySelector('#stutab .allrow [data-all=grp]').value==='','Abbrechen: nichts geändert');
  const keep=T.students.map(x=>({set_id:x.set_id,stage:x.stage,since:x.since,solo_per_day:0}));   // vorher: Wertungssprints aus
  const st=d.querySelector('#stutab .allrow [data-all=set_id]'); st.value='A3'; st.dispatchEvent(new w.Event('change',{bubbles:true})); await sleep(50); d.querySelector('#modal .ok').click(); await sleep(150);
  ok(T.students.filter(x=>x.class_id==='c1').every(x=>x.set_id==='A3'&&x.stage===1),'Satz für alle: A3, Stufe Akquisition');
  T.students.forEach((x,i)=>Object.assign(x,keep[i])); await go('klasse'); await go('verwalten'); await sleep(100); }

ok(!d.querySelector('main').textContent.includes('K7M3QX'),'kein Klassencode mehr in der Oberfläche');
d.querySelector('#n-stu').value='03\n04\n01';click('[data-act=addstu]');await sleep(100);
ok(d.querySelectorAll('#stutab tbody tr[data-sid]').length===4,'students added (dupe skipped)');
click('[data-act=pins-missing]');await sleep(150);
ok(calls.filter(c=>c.startsWith('pin:')).length===3,'3 pins created');
ok(d.querySelectorAll('#stutab .pinv').length===3&&[...d.querySelectorAll('#stutab .pinv')].every(e=>/^\d{4} \d{4}$/.test(e.textContent)),'3 neue PINs sichtbar, gruppiert');
click('[data-act=cards]');await sleep(1700);
ok(calls.includes('print')&&d.querySelector('#print .card svg')!=null,'cards with QR printed');
ok(d.querySelector('#print').textContent.includes('#')===false,'url text ok');
ok(/PIN:0\d{3} \d{4}/.test(d.querySelector('#print .card').textContent)&&!/Klassencode/.test(d.querySelector('#print').textContent),'Karte: PIN gruppiert, ohne Klassencode');
const sel=d.querySelector('#stutab tr[data-sid=s2] select[data-f=set_id]');sel.value='A7';sel.dispatchEvent(new w.Event('change',{bubbles:true}));await sleep(50);
ok(T.students.find(s=>s.id==='s2').set_id==='A7','student set updated');
{const so=d.querySelector('#stutab tr[data-sid=s2] select[data-f=solo_per_day]');ok(so&&so.value==='0','Wertungssprints: Auswahl, Standard aus');so.value='2';so.dispatchEvent(new w.Event('change',{bubbles:true}));await sleep(50);
ok(T.students.find(s=>s.id==='s2').solo_per_day===2,'Wertungssprints 2/Tag gespeichert');}
// Kontrollen mit Wertungssprints (Schalter pro Klasse) und Begründung bei Stillstand
{ const cb=()=>d.querySelector('input[data-act=solochecks]'); ok(cb()&&!cb().checked,'Schalter Kontrollen: Standard aus');
  const reload=async()=>{d.querySelector('#f-cls').dispatchEvent(new w.Event('change',{bubbles:true}));await sleep(80);};
  const pick=async()=>{await go('schueler');const f=d.querySelector('#f-stu');f.value='s2';f.dispatchEvent(new w.Event('change',{bubbles:true}));await sleep(80);};
  const s2=T.students.find(x=>x.id==='s2'), keep={...s2}, n=T.sprints.length;
  const sp=(c,e)=>T.sprints.push({id:id++,student_id:'s2',d:today,set_id:'A5',correct:c,errors:e,kind:'T',medium:'app',mode:'sprint',in_class:true,solo:true,goal:30,created_at:today+'z'+id});
  Object.assign(s2,{set_id:'A5',stage:1,since:add(today,-15),since_sprint:0,done:[{set:'A4',d:add(today,-15),checks:[]}]});
  sp(40,0); sp(38,2); await go('verwalten'); await reload(); await pick();
  ok(/Stillstand seit 15 Tagen/.test(d.body.textContent)&&/Zuletzt 38 richtig, 2 Fehler; es fehlen noch 2 passende/.test(d.querySelector('#why').textContent),'Stillstand mit Grund: '+d.querySelector('#why').textContent);
  ok(/A4 offen \(blockiert den nächsten Satz nicht\).*Wertungssprints \(selbst\) zählen dafür in dieser Klasse nicht/.test(d.querySelector('#whychk').textContent),'Kontrolle offen mit Grund');
  await go('verwalten'); cb().checked=true; cb().dispatchEvent(new w.Event('change',{bubbles:true})); await sleep(80);
  ok(T.classes[0].solo_checks===true&&cb().checked,'Schalter gespeichert');
  sp(40,0); await reload(); await pick();
  ok(/fehlt noch 1 passender/.test(d.querySelector('#why').textContent)&&/oder ein Wertungssprint/.test(d.querySelector('#whychk').textContent),'noch 1 Sprint; Wertungssprint reicht für die Kontrolle');
  sp(34,1); await reload(); await go('verwalten'); await pick();
  ok(/2× sicher/.test(d.body.textContent)&&!d.querySelector('#why'),'40/0 und 34/1 bei Ziel 30: Akquisition geschafft');
  T.sprints.length=n; Object.assign(s2,keep); T.classes[0].solo_checks=false; await reload();
  const f=d.querySelector('#f-stu');f.value='s1';f.dispatchEvent(new w.Event('change',{bubbles:true}));await sleep(50); }
await go('erfassen');click('[data-act=set][data-sid=s1]');await sleep(100);
ok(T.students[0].set_id==='M6'&&T.students[0].done.length===2,'advance set');
// Freigabe
d.querySelector('#win-open').click(); await sleep(150);
ok(!d.querySelector('#win').hidden&&d.querySelector('#win').textContent.includes('freigegeben'),'Freigabe-Overlay ohne Code');
ok(/^\d+:\d\d$/.test(d.querySelector('#w-left').textContent),'Countdown '+d.querySelector('#w-left').textContent);
d.querySelector('#w-plus').click(); await sleep(100);
ok(calls.filter(c=>c.startsWith('open:')).length===2,'verlängert');
d.querySelector('#w-close').click(); await sleep(150);
ok(d.querySelector('#win').hidden&&calls.includes('close'),'Freigabe beendet');
// Stundenplan
await go('verwalten');
d.querySelector('#s-dow').value='2'; d.querySelector('#s-start').value='08:40'; d.querySelector('#s-min').value='12';
click('[data-act=addsched]'); await sleep(100);
ok(JSON.stringify(T.classes[0].schedule)==='[{"dow":2,"start":"08:40","min":12}]','Stundenplan gespeichert');
ok(d.body.textContent.includes('Dienstag'),'Stundenplan angezeigt');
click('[data-act=delsched]'); await sleep(100);
ok(T.classes[0].schedule.length===0,'Zeit entfernt');
ok(errs.length===0,'no errors '+errs.join(' | '));
// Export: alle Einträge der Klasse inklusive „Üben ohne Zeit“, über mehrere Seiten zu 1000 geladen
await go('verwalten'); await sleep(150);
click('[data-act=csv]'); await sleep(300);
{ const b=w.__blobs[w.__blobs.length-1]; const csv=b?await new Promise(r=>{const fr=new w.FileReader();fr.onload=()=>r(fr.result);fr.readAsText(b);}):'';
  const lines=csv.replace(/^\uFEFF/,'').split('\n').filter(Boolean), want=T.sprints.filter(r=>['s1','s2'].includes(r.student_id)).length;
  ok(lines.length-1===want&&lines.filter(l=>l.includes(';ueben;')).length===1500,'CSV-Export: '+(lines.length-1)+' von '+want+' Einträgen, davon 1500 Üben (mehrere Seiten)'); }
// Neu laden: zuletzt gewählte Klasse und zuletzt angesehenes Kind bleiben
T.classes.push({id:'c9',name:'7a',join_code:'X',created_at:'2',paper:false});
T.students.push({id:'s9',class_id:'c9',code:'91',grp:'B',write_rate:0,tap_rate:75,goal_paper:0,goal_app:0,set_id:'A1',stage:1,since:today,done:[],diag:[],has_pin:false});
await go('klasse'); await sleep(50);
{ const sel=d.querySelector('#f-cls'); sel.innerHTML+='<option value="c9">7a</option>'; sel.value='c9'; sel.dispatchEvent(new w.Event('change',{bubbles:true})); }
await sleep(200); await go('schueler'); await sleep(150);
const saved=w.localStorage.getItem('sattelfest-lehrer');
ok(saved&&JSON.parse(saved).cls==='c9','gewählte Klasse gespeichert: '+saved);
const dom2=new JSDOM(html,{runScripts:'dangerously',url:'https://app.test/lehrer.html#schueler',pretendToBeVisual:true,beforeParse(w2){
 w2.localStorage.setItem('sattelfest-lehrer',saved);
 w2.__fake={auth:{getSession:async()=>({data:{session:{user:{id:'t'}}}}),signOut:async()=>{}},from:t=>new B(t),rpc:(fn,a)=>Promise.resolve({data:rpcs[fn](a),error:null})};
 w2.ResizeObserver=class{constructor(cb){this.cb=cb}observe(){}disconnect(){}};
}});
await sleep(600);
{ const d2=dom2.window.document; ok(d2.querySelector('#f-cls').value==='c9'&&d2.querySelector('#f-stu')&&d2.querySelector('#f-stu').value==='s9','nach dem Neuladen: Klasse 7a statt der ersten Klasse');
  ok(JSON.parse(dom2.window.localStorage.getItem('sattelfest-lehrer')).stu==='s9','angesehenes Kind gespeichert'); }
process.exit();
