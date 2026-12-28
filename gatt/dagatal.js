/* Same inspection history as the property cards. Planned months are not bookings. */
(function(root){
'use strict';
const mo='Jan Feb Mar Apr Maí Jún Júl Ágú Sep Okt Nóv Des'.split(' ');
const system={slokk:'slokkvitaeki',bru:'brunavidvorunarkerfi',ud:'vatnsudakerfi',st:'stigleidsla',ne:'neydarlysing'};
const names={done:'Skoðað',late:'Fram yfir tíma',due:'Komið að skoðun',plan:'Áætlað'};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const monthId=x=>/^(\d{4})-(0[1-9]|1[0-2])/.test(x)?Number(x.slice(0,4))*12+Number(x.slice(5,7)):null;
const year=x=>Math.floor((x-1)/12);
function schedule(sites,plan,date=new Date().toISOString()){
  const now=monthId(date),events=[],unscheduled=[];
  sites.forEach((b,i)=>{
    for(const s of b.services||[]){
      const add=(id,state)=>events.push({id,state,i,k:s.k,name:s.name});
      const history=new Set((b.saga||[]).filter(r=>system[r.t]===s.k).map(r=>monthId(r.m)).filter(x=>x&&x<=now));
      if(s.last && s.last<=now)history.add(s.last);
      if(!b.prufa)history.forEach(x=>add(x,'done'));
      if(!s.next)unscheduled.push({i,k:s.k,name:s.name,state:s.state});
      else {
        const ids=new Set(plan.visits({services:[s]}).map(v=>v.n.idx));
        if(s.interval<12 && s.interval>0 && s.next>=now){
          for(let j=s.next;j<=(year(now)+2)*12;j+=s.interval)ids.add(j);
        }
        [...ids].filter(x=>!history.has(x)).forEach(x=>add(x,x<now?'late':x===now?'due':'plan'));
      }
    }
  });
  events.sort((a,b)=>a.id-b.id||a.i-b.i);
  const first=events.find(e=>e.state!=='done');
  return {events,unscheduled,now,focus:first?.id||now};
}
function center(){
  const box=document.querySelector('#dt-root .dt-scroll'), cell=box?.querySelector('th.dt-selected');
  if(cell) box.scrollLeft=cell.offsetLeft-(box.clientWidth+box.querySelector('th').offsetWidth-cell.offsetWidth)/2;
}
function mount(d,plan,svg,photo,address){
  const el=document.getElementById('dt-root'),B=d.buildings;
  if(!el)return;
  const {events,unscheduled,now,focus}=schedule(B,plan);
  const cats=new Map(B.flatMap(b=>b.services.map(s=>[s.k,s.name])));
  let y=year(focus),filter='',query='',selected=focus;
  const years=[...new Set([year(now),year(now)+1,...events.map(x=>year(x.id))])].sort((a,b)=>a-b);
  const pick=(a,b)=>a===b?' selected':'';
  const site=i=>{
    const b=B[i],src=b.eign?.mynd||b.eign?.banner_url;
    const tag=d.account?.details?'button':'div';
    return '<'+tag+' class="dt-site" '+(tag==='button'?'type="button" data-gs-open="'+i+'"':'')+'>'+
      (src?'<img loading="lazy" alt="" src="'+esc(photo(src,140))+'">':svg('Byggingar'))+esc(address(b))+'</'+tag+'>';
  };
  const dot=t=>'<i class="dt-dot dt-'+t+'">'+({done:'✓',due:'!',late:'!',plan:'•'})[t]+'</i>';
  el.innerHTML='<div class="dt-bar"><select aria-label="Ár">'+years.map(a=>'<option'+pick(a,y)+'>'+a+'</option>').join('')+'</select>'+
    '<select aria-label="Þjónusta"><option value="">Öll þjónusta</option>'+[...cats].map(([k,n])=>'<option value="'+esc(k)+'">'+esc(n)+'</option>').join('')+'</select>'+
    '<input type="search" aria-label="Leita að eign" placeholder="Leita að eign…"><div class="dt-key">'+Object.entries(names).map(([k,n])=>'<span>'+dot(k)+n+'</span>').join('')+'</div></div><div id="dt-grid"></div>';
  const [yr,service]=el.querySelectorAll('select'),grid=el.querySelector('#dt-grid');
  function draw(){
    const match=e=>(!filter||e.k===filter)&&address(B[e.i]).toLowerCase().includes(query);
    const list=events.filter(e=>year(e.id)===y&&match(e)),unknown=unscheduled.filter(match);
    const cells=new Map(),counts=Array(12).fill(0);
    for(const e of list){
      counts[e.id-y*12-1]++;
      cells.set(e.i+'-'+e.k+'-'+e.id,e);
    }
    const selectedClass=id=>id===selected?'dt-selected':'';
    const label=id=>esc(plan.fmt(id));
    const month=(id,txt)=>'<button type="button" data-month="'+id+'" aria-pressed="'+(id===selected)+'" title="'+label(id)+'">'+txt+'</button>';
    let table='<div class="dt-scroll"><table><thead><tr><th>Eign og þjónusta</th>'+mo.map((m,j)=>{
      const id=y*12+j+1;
      return '<th class="'+selectedClass(id)+'">'+month(id,m+'<small>'+(counts[j]||'–')+'</small>')+'</th>';
    }).join('')+'</tr></thead><tbody>';
    const services=B.map((b,i)=>b.services.filter(s=>match({...s,i})));
    services.forEach((ss,i)=>{
      if(!ss.length)return;
      table+='<tr class="dt-prop"><th>'+site(i)+'</th><td colspan="12"></td></tr>';
      for(const s of ss){
        table+='<tr><th>'+esc(s.name)+'</th>'+mo.map((m,j)=>{
          const id=y*12+j+1,e=cells.get(i+'-'+s.k+'-'+id);
          return '<td class="'+selectedClass(id)+'">'+(e?month(id,dot(e.state)+'<span class="dt-sr">'+names[e.state]+' · '+label(id)+'</span>'):'')+'</td>';
        }).join('')+'</tr>';
      }
    });
    const entry=e=>'<div class="dt-entry">'+site(e.i)+'<span>'+esc(e.name)+'</span><strong>'+(names[e.state]?dot(e.state)+names[e.state]:e.state==='start'?'Að hefjast':'Vantar gögn')+'</strong></div>';
    grid.innerHTML=(services.some(a=>a.length)?table+'</tbody></table></div>':'')+
      '<section><h3>'+label(selected)+'</h3>'+(list.filter(e=>e.id===selected).map(entry).join('')||'<p>Engin skoðun skráð í þessum mánuði.</p>')+'</section>'+
      (unknown.length?'<section><h3>Án dagsetningar · '+unknown.length+'</h3>'+unknown.map(entry).join('')+'</section>':'');
    center();
  }
  grid.onclick=e=>{
    const btn=e.target.closest('[data-month]');
    if(!btn)return;
    selected=+btn.dataset.month;draw();
    grid.querySelector('th.dt-selected button')?.focus({preventScroll:true});
  };
  function refresh(){
    selected=events.find(e=>year(e.id)===y&&(!filter||e.k===filter)&&address(B[e.i]).toLowerCase().includes(query))?.id||y*12+1;
    draw();
  }
  yr.onchange=()=>{y=+yr.value;refresh()};
  service.onchange=()=>{filter=service.value;refresh()};
  el.querySelector('input').oninput=e=>{query=e.target.value.toLowerCase().trim();refresh()};
  draw();
}
const api={mount,schedule,center};
if(typeof module!=='undefined')module.exports=api;else root.GattCalendar=api;
})(typeof window==='undefined'?null:window);
