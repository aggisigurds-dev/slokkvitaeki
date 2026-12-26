const assert = require('node:assert/strict'),fs=require('fs'),vm=require('vm');
// Lightweight mode/DOM contract test (no real browser or customer data).
const source=fs.readFileSync(require('node:path').join(__dirname,'../js/patches/457-ars-spjold.js'),'utf8');
const ids=new Map();
class E {
 constructor(tag='div'){this.tag=tag;this.children=[];this.parentElement=null;this.attrs={};this.listeners={};this.cl=new Set();this.classList={contains:x=>this.cl.has(x),toggle:(x,on)=>{if(on)this.cl.add(x);else this.cl.delete(x)},remove:(...x)=>x.forEach(y=>this.cl.delete(y))};}
 set id(v){this._id=v;ids.set(v,this)}get id(){return this._id}
 appendChild(n){if(n.parentElement)n.remove();this.children.push(n);n.parentElement=this;if(n.id)ids.set(n.id,n);return n}
 remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(x=>x!==this);this.parentElement=null;if(this.id)ids.delete(this.id)}
 get previousElementSibling(){if(!this.parentElement)return null;let c=this.parentElement.children;return c[c.indexOf(this)-1]||null}
 insertAdjacentElement(where,n){assert.equal(where,'afterend');let p=this.parentElement;if(n.parentElement)n.remove();p.children.splice(p.children.indexOf(this)+1,0,n);n.parentElement=p;if(n.id)ids.set(n.id,n)}
 getAttribute(n){return this.attrs[n]??null}hasAttribute(n){return n in this.attrs}setAttribute(n,v){this.attrs[n]=String(v)}removeAttribute(n){delete this.attrs[n]}
 addEventListener(n,fn){this.listeners[n]=fn}
 click(){this.listeners.click({preventDefault(){},stopPropagation(){}})}
}
let html=new E('html'),body=new E('body'),head=new E('head'),toolbar=new E(),events={};html.setAttribute('data-viewmode','mobile');
let ctx={window:{},document:{documentElement:html,body,head,readyState:'loading',createElement:t=>new E(t),getElementById:id=>ids.get(id)||null,querySelector:q=>q.includes('arsm-verkf')?toolbar:null,addEventListener:(n,fn)=>events[n]=fn},AppSettings:{path:()=>({1:{url:'https://example.com/storage/v1/object/public/buildings/a.jpg'}})},setTimeout:()=>{},console,encodeURIComponent};
ctx.window.AppSettings=ctx.AppSettings;vm.runInNewContext(source,ctx);events['ars:render']();
const b=()=>ids.get('_ars-spjold-btn'),m=()=>ids.get('_ars-mini-btn'),l=()=>ids.get('_ars-listi-btn');
assert(m()&&l()&&b());assert.equal(l().getAttribute('aria-pressed'),'true');assert(!html.cl.has('ars-mini'));
m().click();assert(html.cl.has('ars-mini')&&html.cl.has('ars-spjold'));assert.equal(m().getAttribute('aria-pressed'),'true');
assert(ids.get('_ars-spjold-myndir').textContent.includes('width=240'));
b().click();assert(!html.cl.has('ars-mini')&&html.cl.has('ars-spjold'));assert.equal(b().getAttribute('aria-pressed'),'true');
l().click();assert(!html.cl.has('ars-spjold')&&!html.cl.has('ars-mini'));
m().click();html.setAttribute('data-viewmode','desktop');events['slokk-viewmode']();assert(!m()&&!l()&&!html.cl.has('ars-mini')&&!html.cl.has('ars-spjold'));b().click();assert(html.cl.has('ars-spjold'));
html.setAttribute('data-viewmode','mobile');events['slokk-viewmode']();assert(m()&&l());m().click();toolbar=new E();events['ars:render']();assert.equal(m().parentElement,toolbar);assert.equal(m().getAttribute('aria-pressed'),'true');
let css=ids.get('_ars-spjold-css').textContent;assert(css.includes('html.ars-mini.ars-mini-capable'));assert(css.includes('td[data-yrcell]:not(:has(~ td[data-yrcell]))'));assert(css.includes('grid-template-rows:minmax(32px,auto) minmax(40px,auto)!important'));assert(css.includes('._ars-notacell.arsm-ritar ._ars-plannote'));assert(css.includes('._arsak-cell button'));
// 25.12.2026: 394 smíðar hausinn aðeins frá 901 px — mjór sími fær eigin takkaröð; GÓ er hringur og „···" sést ekki undir „Nóta…".
assert(source.includes('window.innerWidth < 901')&&css.includes('#_ars-rofi-simi'));assert(/_ars-plannote[^{]*::placeholder\{color:transparent!important\}/.test(css));assert(/_go-btn[^{]*\{flex:none!important;min-width:32px!important;width:32px!important/.test(css));
console.log('PASS: mobile list/mini/cards, desktop switch resets mini, remount retains mode, mini thumbnail and relevant original controls specified');
