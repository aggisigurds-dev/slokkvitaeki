// node tools/_test-gatt-skodanir.cjs — synthetic data only, no network access.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {books,guard} = require('../netlify/functions/_gatt-skodanir.cjs');
const box = {};
vm.runInNewContext(fs.readFileSync(require.resolve('../gatt/skodanir.js'),'utf8'),{module:box});
const {services,status,fmt,book,overview}=box.exports;

const annual = {
  plans:[{k:'brunavidvorunarkerfi',month:7,next:'2027-07-01'},{k:'slokkvitaeki',month:8,next:'2027-08-01'}],
  saga:[{t:'slokk',m:'2026-08'},{t:'bru',m:'2026-07'}]
};
const rows=services(annual,'2026-12');
assert.equal(status(rows),'ok');
assert.equal(fmt(rows[0].next),'ágúst 2027');
assert.equal(fmt(rows[1].next),'júlí 2027');
assert.equal(status(services(annual,'2027-07')),'due');
assert.equal(status(services(annual,'2027-08')),'late');
assert.equal(status(services({...annual,saga:[]},'2026-12')),'unknown');
assert.equal(status(services({...annual,prufa:true},'2026-12')),'unknown');
const sprinkler = (m,...months)=>services({i_thjonustu:false,uda_i_thjonustu:true,saga:months.map(m=>({t:'ud',m}))},m)[0];
assert.equal(sprinkler('2026-12').state,'start');
const q=sprinkler('2027-02','2026-12','2026-12');
assert.equal(q.state,'ok');
assert.equal(q.slots.length,4);
assert.equal(q.slots.filter(x=>x.done).length,1);
assert.equal(fmt(q.next),'mars 2027');
assert.equal(sprinkler('2027-03','2026-12').state,'due');
assert.equal(sprinkler('2027-04','2026-12').state,'late');
assert.equal(sprinkler('2028-01','2026-12','2027-06','2027-09','2027-12').state,'late');
assert.equal(sprinkler('2027-10','2026-12','2027-03','2027-06','2027-09').state,'ok');
assert.equal(status([q,{state:'late'}]),'late');
const ctx={det:true,syn:{},img:u=>u,icon:()=>'',address:()=>'<a>',company:()=>'',open:()=>0};
const html=overview([{services:rows,eign:{mynd:'a.webp'}}],ctx);
assert.match(html,/src="a.webp"/);
assert.ok(!html.includes('<a>'));
assert.ok(!html.includes('data-gs-book'));
assert.ok(!book({brunabok:[{dags:'2026-01-01',lysing:'<script>'}]}).includes('<script>'));
const session={base_id:8},acct={slug:'a',stillingar:{brunabok_eignir:[1,2]}};
assert.equal(guard({queryStringParameters:{c:'b'}},session,acct),false);
assert.equal(guard({queryStringParameters:{felag:'8'}},null,acct),false);
assert.equal(guard({queryStringParameters:{c:'a',felag:'8'}},session,acct),true);
assert.equal(guard({},session,null),false);
const args={session,acct,sites:[{id:1,customer_base_id:8},{id:2,customer_base_id:9}],syn:{skjol:true,kerfi:true},showDetails:true};
const entry={dags:'2026-12-01',lysing:'OK',eytt:false,notes:'private'};
const P={sbGet:async path=>({ok:true,json:async()=>path.startsWith('portal_notendur')?
  [{hlutverk:'skodandi',eignir:[2]}]:
  [{fyrirtaeki_id:1,thjonustubok_faerslur:[entry,{...entry,eytt:true},{...entry,lysing:'  '}]},{fyrirtaeki_id:2,thjonustubok_faerslur:[entry]}]})};
(async()=>{
  for(const a of [{session:null},{session:{base_id:8,uid:'x'}},{leigutaki:true},{sites:[]},{showDetails:false},{syn:{kerfi:true}},{acct:{}}])
    assert.deepEqual(await books(P,{...args,...a}),{});
  assert.deepEqual(await books(P,args),{1:[{dags:entry.dags,lysing:'OK',kvittun:''}]});
  console.log('Portal checks passed');
})();

const calendar={};
vm.runInNewContext(fs.readFileSync(require.resolve('../gatt/dagatal.js'),'utf8'),{module:calendar});
const cal=calendar.exports.schedule([{...annual,services:rows},{services:[q]},{services:[sprinkler('2027-02')]}],box.exports,'2027-02');
assert.equal(cal.unscheduled.length,1);
assert.equal(cal.unscheduled[0].state,'start');
assert.equal(cal.events.filter(e=>e.i===0&&e.state==='done').length,2);
assert.deepEqual(Array.from(cal.events.filter(e=>e.i===0&&e.state==='plan'),e=>fmt(e.id)),['júlí 2027','ágúst 2027']);
assert.equal(cal.events.filter(e=>e.i===1&&e.state==='plan'&&fmt(e.id).includes('2027')).length,4);
assert.equal(new Set(cal.events.map(e=>[e.i,e.id,e.k].join(':'))).size,cal.events.length);
