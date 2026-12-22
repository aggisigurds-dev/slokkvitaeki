/* Static, hermetic tests for 584. No requests or production data. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(process.argv[2]||path.join(__dirname,'../js/patches/584-thjonustubok.js'),'utf8');
const fakeDoc={getElementById:()=>true,addEventListener:()=>{}};
const sandbox={window:{location:{origin:'https://example.invalid'}},document:fakeDoc,URL,Date,console:{log(){},error(){}}};
const inject=' window.__test584={makePages,impose,printHtml,makeState,saveBook,loadBook,loadGuides,saveGuide,realRows,format,guideSelection,bookPanel,guidePages,guideWrap,layout,builtinTemplates,layoutPanel,applyTemplate,loadTemplates,saveTemplate};';
vm.createContext(sandbox);vm.runInContext(source.replace(' entryStyle();',inject+' entryStyle();'),sandbox);
const T=sandbox.window.__test584;assert(T,'test hooks');
const company={id:19,nafn:'Prófun <script>alert(1)</script>',heimilisfang:'Prófunargata 1',kennitala:'000000-0000'};
const existing={id:'bok',fyrirtaeki_id:19,kerfi:'brunavidvorunarkerfi',updated_at:'old',kerfisupplysingar:{unrelated:{keep:true},_leidbeining:{stodvargerd:'Gamalt model',heimild:'Staðfest prófunarheimild',virkja_hnappa:'Prófunartexti'}},athugasemdir:'Varðveita'};
const g={company,bok:structuredClone(existing),rows:[]};let s=T.makeState(g,'brunakerfi');
assert.equal(s.selected.length,1,'old snapshot must migrate');
assert.equal(s.tab,'log','open on event register by default');
const emptyDate={id:24,dags:'2049-02-18',lysing:'',kvittun:''};
const emptyState=T.makeState({company,bok:structuredClone(existing),rows:[emptyDate]},'brunakerfi');
assert(!T.makePages(emptyState).filter(p=>p.kind==='log').map(p=>p.html).join('').includes('18.02.2049'),'date-only rows must not print');
assert.equal(s.fmt.size,'a5');assert.equal(s.fmt.flip,'long');s.selected=[];
let p=T.makePages(s),sheets=T.impose(p,s.fmt);assert.equal(p.length,4);assert.deepEqual(JSON.parse(JSON.stringify(sheets.map(x=>x.items.map(y=>y.n)))),[[4,1],[2,3]]);assert.equal(sheets[1].rot,true);assert.equal(sheets[0].rot,false);
const h=T.printHtml(s,p,sheets);assert(h.includes('A4 landscape'));assert(h.includes('565 4080'));assert(h.includes('850 5083'));assert(!h.includes('<script>'));assert(h.includes('paper rot'));assert.equal((h.match(/class="paper/g)||[]).length,2);

// Official contact by system, including books saved under the former default.
for(const [teg,expected,other] of [['brunakerfi','850 5083','850 1780'],['slokkvikerfi','850 1780','850 5083'],['udakerfi','850 1780','850 5083']]){
  for(const saved of [undefined,'860 8087','8608087','777 1234']){
    const bok=structuredClone(existing);
    if(saved!==undefined)bok.kerfisupplysingar.simi2=saved;
    const state=T.makeState({company,bok,rows:[]},teg);
    state.fmt.info=true;
    const pages=T.makePages(state),html=T.printHtml(state,pages,T.impose(pages,state.fmt));
    assert.equal(state.ku.simi2,saved==='777 1234'?saved:expected);
    assert(html.includes(expected),teg+' printed emergency');
    assert(pages[0].html.includes(expected),teg+' cover');
    assert(pages.at(-1).html.includes(expected),teg+' back cover');
    assert(pages.find(x=>x.kind==='info').html.includes(expected),teg+' system details');
    assert(T.bookPanel(state).includes(expected),teg+' workspace');
    assert(!html.includes(other));assert(!html.includes('860 8087'));
    if(saved==='777 1234')assert(html.includes('777 1234'));
  }
}

// Typography preserves source text, explicit emphasis, bullets and untrusted strings.
const styled=T.guidePages({stodvargerd:'Prófun',virkja_hnappa:'**Áhersla** og Enter',vidbrogd_eld:'• Prófun <script>texti</script> ESC',vidbrogd_bilun:'• Annað atriði',heimild:'Prófunarheimild'},true).join('');
assert(styled.includes('guide-section fire'));assert(styled.includes('guide-section fault'));assert(styled.includes('guide-bullet'));assert(styled.includes('guide-key">Áhersla</strong>'));assert(styled.includes('guide-key">Enter</strong>'));assert(styled.includes('guide-key">ESC</strong>'));assert(styled.includes('&lt;script&gt;'));assert(!styled.includes('<script>'));
const longStyled=T.guidePages({virkja_hnappa:('**Áhersla** prófun '.repeat(400))+'LOK-LEIÐBEINING',heimild:'Heimild prófunar'},true);assert(longStyled.length>2);assert(longStyled.join('').includes('LOK-LEIÐBEINING'));assert(longStyled.slice(1).some(x=>x.includes('framhald')));
const grouped=T.guidePages({virkja_hnappa:Array(18).fill('Prófunarlína sem fyllir pláss').join('\n'),vidbrogd_eld:'• BYRJUN-PUNKTS '+('prófun með samfellt innihald '.repeat(7))+' ENDIR-PUNKTS'},true);
assert(grouped.some(x=>x.includes('BYRJUN-PUNKTS')&&x.includes('ENDIR-PUNKTS')),'ordinary multi-line bullet must stay together');
s.fmt.flip='short';assert.equal(T.impose(p,s.fmt)[1].rot,false);s.fmt.size='a4';assert(T.printHtml(s,T.makePages(s),T.impose(T.makePages(s),s.fmt)).includes('A3 landscape'));s.fmt.size='a4flat';assert.equal(T.impose(T.makePages(s),s.fmt)[0].items.length,1);
s.fmt.size='a5';s.fmt.info=true;s.ku.stodvar=[{model:'Model A',nr:'1',stadsetning:'Inngangur'}];s.selected=[{stodvargerd:'Model A',framleidandi:'Prófun A',heimild:'Prófunarheimild A',virkja_hnappa:'X '.repeat(300),vidbrogd_eld:'Lokaorð G1'},{stodvargerd:'Model B',framleidandi:'Prófun B',heimild:'Prófunarheimild B',vidbrogd_bilun:'Lokaorð G2'}];s.rows=[{id:1,dags:'2026-12-21',lysing:'Langur texti '.repeat(100)+'END-ATVIK',kvittun:'Prófun'}];
p=T.makePages(s);sheets=T.impose(p,s.fmt);assert.equal(p.length%4,0);assert(sheets.flatMap(x=>x.items).length===p.length);assert.equal(new Set(sheets.flatMap(x=>x.items.map(y=>y.n))).size,p.length);
const big=T.printHtml(s,p,sheets);for(const phrase of ['Model A','Model B','Lokaorð G1','Lokaorð G2','END-ATVIK','Prófunarheimild A','Prófunarheimild B','Kerfisupplýsingar'])assert(big.includes(phrase),phrase);
assert.equal(T.realRows([{id:'ny-x',dags:'',lysing:'',kvittun:''}]).length,0);
assert.equal(T.format({_prent:{size:'bad',flip:'bad',blank:999}}).size,'a5');
// Customisation is a print snapshot, with a visible base and two optional handwriting fields.
const original=T.makeState({company,bok:structuredClone(existing),rows:[]},'brunakerfi');
const ideas=T.builtinTemplates('brunakerfi');assert.equal(ideas.length,3);
for(const [i,num] of [3,4,5].entries()){
 const state=T.makeState({company,bok:structuredClone(existing),rows:[]},'brunakerfi');
 T.applyTemplate(state,ideas[i]);const log=T.makePages(state).find(x=>x.kind==='log').html;
 assert.equal((log.match(/<th>/g)||[]).length,num);
 assert.equal((log.match(/Númer skynjara/g)||[]).length,i>0?1:0);
 assert(log.includes('Kvittun'));assert(log.includes('Dags.'));
}
const custom=structuredClone(ideas[1]);custom.layout.titles.cover='Mín bók';custom.layout.titles.service='Breytt þjónusta <svg>';
custom.layout.titles.log='Skráningar';custom.layout.columns.find(c=>c.key==='skynjari').label='Staður / tæki';
custom.layout.sections=[{title:'Kerfislýsing <img>',text:'**Prófun** '+('löng lýsing '.repeat(600))+'END-KAFLI'}];
T.applyTemplate(original,custom);const pagesCustom=T.makePages(original),hc=pagesCustom.map(p=>p.html).join('');
assert(hc.includes('Mín bók'));assert(hc.includes('Breytt þjónusta &lt;svg&gt;'));assert(hc.includes('Skráningar'));assert(hc.includes('Staður / tæki'));assert(hc.includes('END-KAFLI'));assert(hc.includes('Kerfislýsing &lt;img&gt;'));assert(!hc.includes('<svg>'));assert(pagesCustom.filter(p=>p.kind==='custom').length>1);assert(pagesCustom[0].html.includes('850 5083'));assert(original.selected.length===1);
assert(T.layoutPanel(original).includes('Vista snið'));assert(T.layoutPanel(original).includes('data-column-visible="skynjari"'));
assert.equal(T.layout({columns:[{key:'dags',visible:false}]},'brunakerfi').columns.find(c=>c.key==='dags').visible,true);
const records={thjonustubok:[structuredClone(existing)],thjonustubok_faerslur:[{id:1,bok_id:'bok',dags:'2026-12-21',lysing:'Óbreytt',eytt:false}],thjonustubok_leidbeiningar:[],app_settings:[{id:1,snid:{},unrelated:'keep'}]};const writes=[];
class Q{constructor(t){this.t=t;this.f=[];this.op='select'}select(){return this}eq(k,v){this.f.push(x=>x[k]===v);return this}order(){return this}range(a,b){this.a=a;this.b=b;return this}maybeSingle(){this.one=true;return this}single(){this.one=true;return this}update(v){this.op='update';this.payload=v;return this}insert(v){this.op='insert';this.payload=v;return this}then(resolve){let a=records[this.t],r=a.filter(x=>this.f.every(f=>f(x)));if(this.op==='update'){writes.push([this.t,this.op]);r.forEach(x=>Object.assign(x,this.payload))}if(this.op==='insert'){writes.push([this.t,this.op]);let x={id:'id-'+a.length,...this.payload};a.push(x);r=[x]}if(this.a!==undefined)r=r.slice(this.a,this.b+1);return Promise.resolve({error:null,data:structuredClone(this.one?r[0]||null:r)}).then(resolve)}}
sandbox.window.DB={sb:{from:t=>new Q(t)}};
sandbox.window.AppSettings={save:async patch=>{assert.deepEqual(Object.keys(patch),['thjonustubok_snid']);Object.assign(records.app_settings[0].snid,structuredClone(patch.thjonustubok_snid));return true}};
(async()=>{s=T.makeState({company,bok:structuredClone(existing),rows:structuredClone(records.thjonustubok_faerslur)},'brunakerfi');s.selected=[{stodvargerd:'A',heimild:'S',virkja_hnappa:'Test'},{stodvargerd:'B',heimild:'S',virkja_hnappa:'Test'}];s.fmt.size='a4';s.layout=structuredClone(custom.layout);await T.saveBook(s);assert.equal(records.thjonustubok[0].kerfisupplysingar._snid.titles.cover,'Mín bók');assert.equal(T.makeState({company,bok:structuredClone(records.thjonustubok[0]),rows:[]},'brunakerfi').layout.sections[0].title,'Kerfislýsing <img>');assert.equal(records.thjonustubok[0].kerfisupplysingar._leidbeiningar.length,2);assert.equal(records.thjonustubok[0].kerfisupplysingar.unrelated.keep,true);assert.equal(records.thjonustubok[0].athugasemdir,'Varðveita');assert.equal(records.thjonustubok[0].kerfisupplysingar._prent.size,'a4');assert.equal(writes.filter(w=>w[0]==='thjonustubok_faerslur').length,0);
s.rows.push({id:'ny-1',dags:'2026-12-21',lysing:'Ný færsla',kvittun:'A',_changed:true});await T.saveBook(s);assert.equal(records.thjonustubok_faerslur.length,2);await T.saveBook(s);assert.equal(records.thjonustubok_faerslur.length,2);assert.equal(s.dirty,false);
await assert.rejects(()=>T.saveBook(T.makeState({company,bok:structuredClone(existing),rows:[]},'brunakerfi')),/uppfærð annars staðar/);
await assert.rejects(()=>T.saveGuide({stodvargerd:'A',virkja_hnappa:'Texti'},null),/heimild/);
const one=await T.saveTemplate(s,'Mitt snið');const two=await T.saveTemplate(s,'Annað snið');assert.notEqual(one.id,two.id);assert.equal((await T.loadTemplates('brunakerfi')).length,2);assert.equal((await T.loadTemplates('slokkvikerfi')).length,0);assert.equal(records.app_settings[0].unrelated,'keep');const stored=records.app_settings[0].snid[one.id];assert(!Object.hasOwn(stored,'company'));assert(!Object.hasOwn(stored,'rows'));assert(!Object.hasOwn(stored,'selected'));assert(!Object.hasOwn(stored,'ku'));assert.equal(stored.layout.titles.cover,'Mín bók');assert.equal(stored.fmt.size,'a4');
const guide=await T.saveGuide({stodvargerd:'A',heimild:'Skjal',virkja_hnappa:'Prófun'},null);assert(guide.id);assert.equal((await T.loadGuides()).length,1);
console.log('PASS: bókarbrot, A4/A5, leiðbeiningar, flæði langra texta, birt gögn escaped, eldri gögn varðveitt, tvítekningar og samtímis vistanir.');
})().catch(e=>{console.error(e);process.exitCode=1});


