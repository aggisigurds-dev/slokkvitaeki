'use strict';
/* Vörðurinn audit-textatap: óskilgreint SB í .from() finnst, en SB sem er í gildi gerir ekkert (24.12.2026).
 * Tilefnið: `var SB` á eftir innra falli (175 getBruIndex) var sagt óskilgreint, svo vörðurinn hrópaði á réttan kóða. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { oskilgreindITexta } = require('../tools/audit-textatap.cjs');
const linur = (s) => oskilgreindITexta(s).map((b) => b.lina);

test('SB sem lýst er á eftir innra falli er í gildi (175 getBruIndex)', () => {
  assert.deepEqual(linur(`(function(){
    var p=(async function(){
      function rec(id){ return id; }
      var SB=window.DB.sb;
      for(var w=0; !SB && w<8; w++){ await new Promise(function(r){ setTimeout(r,250); }); SB=window.DB.sb; }
      rows.forEach(function(d){ if(d){ rec(d); } });
      var rs=await SB.from('brunakerfi_skyrslur').select('id');
    })();
  })();`), []);
});

test('SB sem aðeins er til í systkinafalli er óskilgreint (gallinn frá 09.09.2026)', () => {
  assert.deepEqual(linur(`(function(){
    function a(){ var SB=window.DB.sb; return SB.from('x').select('*'); }
    async function b(SB, t){ return SB.from(t).select('*'); }
    async function vista(id){
      await SB.from('fyrirtaeki').update({ plan_note:'x' }).eq('id', id);
    }
  })();`), [5]);
});

test('var inni í try gildir áfram í sama falli, en let gerir það ekki', () => {
  assert.deepEqual(linur(`function f(){
    try{ var sb=SB(); }catch(e){}
    sb.from('a').select('*');
  }
  function g(){
    try{ let sb=SB(); }catch(e){}
    sb.from('b').select('*');
  }`), [7]);
});

test('viðföng gilda: afbyggð, ör-föll og aðferðir, og leka ekki út fyrir fallið', () => {
  assert.deepEqual(linur(`function h({ coId, sb }){ return sb.from('a'); }
  const i = (sb) => sb.from('b');
  const j = async (sb, q) => { return sb.from('c'); };
  const k = { saekja(sb){ return sb.from('d'); } };
  sb.from('e');`), [5]);
});

test('innra ör-fall drepur ekki ytra svið, og window.SB er hnattrænt', () => {
  assert.deepEqual(linur(`function f(){ const x=[1].map(q=>q+1);
    var sb=DB.sb; [1].forEach(q=>{ sb.from('a'); }); return sb.from('b'); }`), []);
  assert.deepEqual(linur(`window.SB = DB.sb;\nfunction f(){ SB.from('a'); }`), []);
});
