/* Aðskildar þjónustur á hverri eign. Dagsetningar hér eru áætlun, ekki bókun. */
(function(root) {
  'use strict';
  const labels = {slokkvitaeki:'Slökkvitæki',brunavidvorunarkerfi:'Brunakerfi',vatnsudakerfi:'Vatnsúðakerfi',stigleidsla:'Stigleiðsla',neydarlysing:'Neyðarlýsing'};
  const months = 'janúar febrúar mars apríl maí júní júlí ágúst september október nóvember desember'.split(' ');
  const states = {late:'Fram yfir tíma',due:'Komið að skoðun',unknown:'Vantar gögn',ok:'Í skilum',start:'Að hefjast'};
  const index = date => {
    const m = /^(\d{4})-(0[1-9]|1[0-2])(?:-|$)/.exec(date || '');
    return m ? +m[1]*12 + +m[2] : null;
  };
  const year = i => Math.floor((i-1)/12);
  const month = i => (i-1)%12+1;
  const fmt = i => i ? months[month(i)-1]+' '+year(i) : 'Óskráð';
  function status(rows) {
    return Object.keys(states).find(k=>rows.some(r=>r.state===k)) || 'unknown';
  }
  function services(b,today=new Date().toISOString().slice(0,10)) {
    const cur = index(today), plans = new Map((b.plans||[]).map(r=>[r.k,r]));
    const add = (k,active,m) => { if(active && !plans.has(k)) plans.set(k,{k,month:m}); };
    add('slokkvitaeki', b.i_thjonustu !== false,b.skodun_manudur);
    add('brunavidvorunarkerfi', b.br || b.bru_i_thjonustu,b.bru_skodun_manudur);
    add('vatnsudakerfi',b.uda_i_thjonustu);
    add('stigleidsla',b.stigl_i_thjonustu,b.stigl_manudur);
    return Array.from(plans.values()).map(p=>{
      const k = p.k, name = labels[k] || p.name || k;
      const typ = {slokkvitaeki:'slokk',brunavidvorunarkerfi:'bru',vatnsudakerfi:'ud',stigleidsla:'st',neydarlysing:'ne'}[k];
      const actual = [...new Set((b.saga||[]).filter(x=>x.t===typ).map(x=>index(x.m)).filter(x=>x && x<=cur))].sort((a,b)=>b-a);
      const sprinkler = k==='vatnsudakerfi';
      const interval = sprinkler ? 3 : (Number.isInteger(+p.every) && +p.every>0 ? +p.every : 12);
      const last = actual[0] || (p.year && Number(p.year)===year(index(p.last)) && index(p.last)<=cur && index(p.last)) || null;
      const slots = [];
      let next = index(p.next), state = 'unknown';
      // Þjónusta í undirbúningi: engin tilbúin dagsetning út frá samningsdegi.
      if (sprinkler && !last && !next)
        return {k,name,interval,last,next:null,state:'start',slots};
      if (interval<12 && interval>0 && 12%interval===0) {
        // Fyrsta skýrsla festir upphaf lotu. Ein færsla fyllir aðeins sína lotu.
        let anchor = actual[actual.length-1] || last || next;
        if (anchor) {
          if(last && !actual.length) actual.push(last);
          let first = anchor + Math.max(0,Math.floor((cur-anchor)/12))*12;
          const hit = i => actual.some(x=>x>=i && x<i+interval);
          // Eldri ókláruð lota hverfur ekki við áramót.
          for(let i=anchor; i<first; i+=interval) if(!hit(i)){first=anchor+Math.floor((i-anchor)/12)*12;break;}
          for(let i=first;i<first+12;i+=interval)
            slots.push({idx:i,done:hit(i)});
          next = slots.find(x=>!x.done)?.idx || first+12;
        }
      } else if(last && p.month>0 && p.month<=12 && !next) next=(year(last)+1)*12+Number(p.month);
      if (next) {
        if(next<cur) state='late';
        else if(next===cur) state='due';
        else if(last && last<=cur && last<next && (interval<12 || year(last)>=year(next)-1)) state='ok';
        // 28.12.2026: fyrsta skoðun á áætlun fram í tímann er „að hefjast", ekki „vantar gögn" (slökkvitæki án sögu vantar gögn).
        else if(!last && k!=='slokkvitaeki') state='start';
      }
      if(b.prufa) state='unknown';
      return {k,name,interval,last,next,state,slots};
    }).sort((a,b)=>Object.keys(labels).indexOf(a.k)-Object.keys(labels).indexOf(b.k));
  }
  const visits = b => (b.services||[]).flatMap(s=>{
    const dates = s.slots.filter(z=>!z.done).map(z=>z.idx);
    if(s.slots.length && s.state==='ok') {
      const limit=index(new Date().toISOString())+12;
      for(let i=s.slots[0].idx+12;i<=limit;i+=s.interval) dates.push(i);
    }
    if(!dates.length && s.next) dates.push(s.next);
    return dates.map(idx=>({b,k:s.k,heiti:s.name,n:{m:month(idx),y:year(idx),idx,seint:idx<index(new Date().toISOString())}}));
  });
  const esc = v => String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const mark = (s,label=states[s]) => '<span class="gs-mark gs-'+s+'"><i aria-hidden="true">'+({ok:'✓',start:'◷',late:'!',unknown:'?',due:'!'})[s]+'</i>'+esc(label)+'</span>';
  function dueText(s) {
    if(!s.next) return '';
    return '<small>'+(s.state==='late'?'Átti að skoða í ':s.state==='due'||s.state==='start'?'Áætlað í ':'Næst í ')+fmt(s.next)+'</small>';
  }
  function strip(s) {
    if(!s.slots.length) return '';
    return '<div class="gs-dates">'+s.slots.map(x=>'<span class="gs-'+(x.done?'ok':x.idx===s.next?s.state==='ok'?'next':s.state:'future')+'" title="'+esc(fmt(x.idx))+'">'+(x.done?'✓ ':'')+months[month(x.idx)-1].slice(0,3)+'</span>').join('')+'</div>';
  }
  function detail(b) {
    return '<div class="gs-plan">'+b.services.map(s=>'<div class="gs-line"><div><strong>'+esc(s.name)+'</strong><small>'+
      (12%s.interval===0?(12/s.interval)+'× á ári':'Á '+s.interval+' mánaða fresti')+
      (s.last?' · síðast í '+fmt(s.last):'')+'</small></div><div>'+mark(s.state)+
      dueText(s)+'</div>'+strip(s)+'</div>').join('')+'</div>';
  }
  function row(b,i,ctx){
    const address=ctx.address(b), company=ctx.company(b), src=b.eign?.mynd || b.eign?.banner_url;
    const btn=ctx.det?'button':'div';
    const pic=src?'<img loading="lazy" alt="" src="'+esc(ctx.img(src,560))+'">':ctx.icon('Byggingar');
    const lines=b.services.map(s=>{
      const qty=s.k==='slokkvitaeki' ? [b.sl!=null?b.sl+' tæki':'',b.slo!=null?b.slo+(b.slo===1?' slanga':' slöngur'):''].filter(Boolean).join(' · '):
        s.k==='brunavidvorunarkerfi' && b.bru_ein ? b.bru_ein+' einingar' : (12%s.interval===0?(12/s.interval)+'× á ári':'');
      return '<div class="gs-unit"><div><strong>'+esc(s.name)+'</strong><small>'+esc(qty)+'</small></div><div>'+mark(s.state)+
        dueText(s)+'</div>'+strip(s)+'</div>';
    }).join('');
    const op=ctx.open(b);
    return '<article class="gs-row" data-i="'+i+'"><'+btn+' class="gs-address" '+(ctx.det?'type="button" data-gs-open="'+i+'"':'')+'><span class="gs-photo">'+pic+'</span><span><strong>'+
      esc(address)+'</strong><small>'+esc(company)+'</small>'+(ctx.det?'<span class="gs-link">Skoða eign  ›</span>':'')+'</span></'+btn+'>'+
      '<div class="gs-units">'+lines+'</div><div class="gs-actions">'+
      (ctx.det && b.brunabok?'<button type="button" class="gs-bookbtn" data-gs-book="'+i+'">'+ctx.icon('mappa')+'Þjónustubók</button>':'')+
      (ctx.syn.skjol?'<a href="#" data-skjol="'+esc(b.nafn)+'">'+ctx.icon('pdf')+'Skýrslur</a>':'')+
      (ctx.syn.erindi?'<button type="button" data-erindi-b="'+i+'">'+ctx.icon('erindi')+(op?op+(op===1?' opið erindi':' opin erindi'):'Erindi')+'</button>':'')+'</div></article>';
  }
  function overview(buildings,ctx){
    const all=buildings.flatMap(b=>b.services);
    const active=all.filter(s=>s.state!=='start'), good=active.filter(s=>s.state==='ok').length;
    const pending=all.length-active.length;
    const info=active.length?mark(status(active),good+' af '+active.length+' í skilum'):'';
    return '<div class="gs-head"><h3>Eignir í þjónustu <span>'+buildings.length+'</span></h3><div>'+info+(pending?mark('start',pending+' að hefjast'):'')+'</div></div>'+
      buildings.map((b,i)=>row(b,i,ctx)).join('')+'<div class="gs-empty" hidden>Engin eign passar við leitina.</div>';
  }
  function book(b) {
    if(!b.brunabok) return '';
    if(!Array.isArray(b.brunabok)) return '<p class="gs-book">Ekki tókst að sækja þjónustubók. Endurhlaðið síðuna.</p>';
    return '<details class="gs-book"><summary>Þjónustubók · Brunakerfi <span>'+b.brunabok.length+' færslur</span></summary>'+
      '<div class="gs-log"><h3>'+esc(b.heimilisfang)+'</h3><small>Þjónustu- og atvikaskrá · lesaðgangur</small>'+
      b.brunabok.map(r=>'<div><time>'+esc(r.dags.split('-').reverse().join('.'))+'</time><p>'+esc(r.lysing)+(r.kvittun?'<small>'+esc(r.kvittun)+'</small>':'')+'</p></div>').join('')+
      '<button type="button" data-gs-print>Prenta / PDF</button></div></details>';
  }
  // Þjónustubókin í Skjalasniði (30.12.2026): sama efni og book() sýnir á skjánum (heimilisfang, undirfyrirsögn, hver færsla með dagsetningu,
  // lýsingu og kvittun). Færslurnar eru í töflu svo löng bók skiptist á línumörkum milli síðna. Kallað úr portal.js við smell á „Prenta / PDF“.
  // o: { P: sameiginlegi skjalahjálparinn (GattOverview.skjal), nafn: heiti viðskiptavinarins í gáttinni, dags: prentdagur }
  function bokSkjal(S,b,o) {
    if(!b || !Array.isArray(b.brunabok)) throw new Error('þjónustubók vantar');
    const P=o.P;
    S.nytt();
    const log=b.brunabok.length ? P.kortAn('<table class="tf gt-log"><colgroup><col style="width:112px"><col></colgroup><tbody>'+
      b.brunabok.map(r=>'<tr><td class="f">'+esc(r.dags.split('-').reverse().join('.'))+'</td><td>'+esc(r.lysing)+(r.kvittun?'<small>'+esc(r.kvittun)+'</small>':'')+'</td></tr>').join('')+
      '</tbody></table>') : '';
    return S.skjal({titill:'Þjónustubók brunakerfis '+(b.heimilisfang||''),css:P.CSS,sidur:[S.sida({pilla:o.dags,eb:'Brunahólf / Þjónustubók brunakerfis',titill:b.heimilisfang,
      haegri:'<b>Þjónustu- og atvikaskrá</b>lesaðgangur',k:1,
      efni:S.adilar(P.okkar(S),{eb:'Viðskiptavinur',nafn:o.nafn,linur:[b.nafn&&b.nafn!==o.nafn&&b.nafn!==b.heimilisfang?b.nafn:'']})+log})]});
  }
  const api={services,visits,fmt,status,mark,detail,overview,book,bokSkjal};
  if(typeof module!=='undefined') module.exports=api;
  else root.GattPlan=api;
})(typeof window==='undefined'?null:window);
