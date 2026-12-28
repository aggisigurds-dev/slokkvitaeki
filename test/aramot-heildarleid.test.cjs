'use strict';
// Áramót (24.12.2026): öll leiðin í einu — skýrsla vistuð (168/270), reikningur gerður (165/266/270), krafa send (166) og borðið
// opnað (190 sjálflokun). Úttekt sem hófst 2026 á að lokast á 2026 í hverri röð, og staðurinn á að standa í „eftir 2027".
// Hermirinn er frá netverði; raunverulegar skrár eru keyrðar, aðeins geymslan er tilbúin.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', f), 'utf8');

function heimur(iso,rod,opt={}){const map={1:rod},t=Date.parse(iso);
 class D extends Date{constructor(...a){if(a.length)super(...a);else super(t)}static now(){return t}}
 const same=(a,b)=>{for(const k of Object.keys(b))a[k]=b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])?same(a[k]||{},b[k]):b[k];return a};
 const q=()=>{const o={};for(const m of ['select','eq','in','is','not','gte','lt','order','limit','update','insert','upsert','delete'])o[m]=()=>o;o.range=()=>Promise.resolve({data:[],error:null});o.maybeSingle=()=>Promise.resolve({data:null,error:null});o.single=o.maybeSingle;o.then=(f,g)=>Promise.resolve({data:[],error:null}).then(f,g);return o};
 const w={Date:D,console:{log(){},warn(){}},setTimeout(){},clearTimeout(){},addEventListener(){},dispatchEvent(){},CustomEvent:class{},localStorage:{getItem:()=>null,setItem(){}},document:{getElementById:()=>null,querySelector:()=>null,readyState:'complete',addEventListener(){}},
  DB:{sb:{from:q},fetchAll:async()=>[]},CompanyAttachments:{list:()=>opt.vid||[]},Companies:{list:[{id:1}]},
  AppSettings:{path:k=>k==='arsskodun_customers'?map:null,save:async p=>{same(map,JSON.parse(JSON.stringify(p.arsskodun_customers)));return true}}};
 w.window=w;vm.createContext(w);for(const f of ['476-i-vinnslu-kjarni.js','266-arsskodun-workflow-sync.js','270-report-facts-sync.js'])vm.runInContext(les(f),w);
 const S=les('166-krofu-yfirlit.js'),i=S.indexOf('  function markWorkflowSent('),j=S.indexOf('\n  function monthBounds',i);vm.runInContext(S.slice(i,j)+'\n;window.mws=markWorkflowSent;',w);
 // raunveruleg sjalfvirk lokun ur 190 (lykkjan) + markBuid
 const V=les('190-thjonustu-verkstaedi.js');const a=V.indexOf("const map = arsMap();\n      const cos",V.indexOf('async function loadReik2026'));const a2=a>0?a:V.indexOf('const map = arsMap();',V.indexOf('async function loadReik2026'));const b=V.indexOf('} catch (_) {}',a2);
 const mb=/const markBuid\s*=.*?;\r?\n/.exec(V)[0];const va=(/const verkAr = id =>.*?;\r?\n/.exec(V)||[''])[0];
 vm.runInContext(`(()=>{const curYear=new Date().getFullYear();${va}const arsMap=()=>AppSettings.path('arsskodun_customers');const setFlag=(id,p)=>AppSettings.save({arsskodun_customers:{[String(id)]:p}});${mb}const _reikStadir=new Set([1]);window.sjalfLoka=()=>{${V.slice(a2,b)}}})()`,w);
 return {w,rod:map[1]};}
const bid=async()=>{for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r))};
const JAN='2027-01-05T10:00:00Z',DES='2026-12-28T10:00:00Z';
const opin=()=>({last_year_inspected:2025,field_inspected_year:2026,steps_2026:{uttekt:true}}),opinSk=()=>({last_year_inspected:2025,field_inspected_year:2026,steps_2026:{uttekt:true,skyrsla:true,send:true}});
async function skyrsla(h,ar,man,rod){const A=h.w.ArsWorkflow;const mr=async()=>{if(String(ar)===String(A.curYear)||+ar===A.verkAr(1))await A.markReport(1)};const sy=()=>h.w.ReportFactsSync.sync(1,{},{year:ar,month:man});if(rod==='sync'){await sy();await mr()}else{await mr();await sy()}}
async function reikn(h){const y=new h.w.Date().getFullYear();const va=h.w.ArsWorkflow.verkAr(1);await h.w.ArsWorkflow.markInvoice(1);await h.w.ReportFactsSync.maybeComplete(1,va,{invoice:true})}
const senda=async(h,c,r)=>{h.w.mws({source:'uttekt',customer_id:1,created_at:c},r||{});await bid()};

const lokadAFyrra = (h) => { assert.equal(h.rod.last_year_inspected, 2026); assert.equal(h.rod.field_inspected_year, 0); assert.equal(h.w.IVinnslu.er(1), false); };

for (const rod of ['sync', 'merki']) for (const [ar, man] of [[2027, 1], [2026, 12]]) {
  test('janúar: skýrsla ' + man + '/' + ar + ' (' + rod + ' fyrst), reikningur, krafa og borð loka úttekt 2026 á 2026', async () => {
    const h = heimur(JAN, opin());
    await skyrsla(h, ar, man, rod);
    assert.equal(h.w.IVinnslu.er(1), true, 'skýrsla ein lokar ekki: reikningur er eftir');
    await reikn(h); lokadAFyrra(h);
    await senda(h, JAN, { attached_report: true }); lokadAFyrra(h);
    h.w.sjalfLoka(); await bid(); lokadAFyrra(h);
  });
}
test('janúar: skýrsla frá desember, reikningur gerður og sendur í janúar', async () => {
  const h = heimur(JAN, opinSk());
  await reikn(h); await senda(h, JAN, { attached_report: true }); h.w.sjalfLoka(); await bid(); lokadAFyrra(h);
});
test('ný heimsókn 2027 á lokuðu félagi lokast á 2027', async () => {
  const h = heimur(JAN, { last_year_inspected: 2026, field_inspected_year: 0, steps_2026: { uttekt: true, skyrsla: true, send: true, reikningur: true } });
  await h.w.ArsWorkflow.markInVinnsla(1); await skyrsla(h, 2027, 1, 'sync'); await reikn(h); await senda(h, JAN, { attached_report: true });
  assert.equal(h.rod.last_year_inspected, 2027); assert.equal(h.w.IVinnslu.er(1), false);
});
test('desember: óbreytt flæði innan ársins', async () => {
  const h = heimur(DES, opin());
  await skyrsla(h, 2026, 12, 'sync'); await reikn(h); await senda(h, DES, { attached_report: true });
  assert.equal(h.rod.last_year_inspected, 2026); assert.equal(h.w.IVinnslu.er(1), false);
});
test('165 les árið á undan markInvoice', () => {
  const S = les('165-visit-workflow.js');
  assert.ok(S.indexOf('const verkAr = (window.ArsWorkflow') < S.indexOf('await ArsWorkflow.markInvoice(coId)'));
  assert.match(S, /maybeComplete\(coId, verkAr, \{ invoice: true \}\)/);
});
