#!/usr/bin/env node
'use strict';
/*
 * svara-posti.cjs — svar við pósti með skjali, undirbúið alla leið að sendihnappnum (01.01.2027). SENDIR ALDREI.
 *
 * Agnar 01.01.2027: „sessionið myndi opna thunderbird … downloada yfirlitinu, finna póstinn, attacha yfirlitið, sýna mér svar
 * hugmynd og síðan setja inn það svar með yfirlitinu og senda þaðan“. Verklagið er í .claude/skills/svara-posti/SKILL.md.
 *
 *   lesa <digest_id>                                     pósturinn, flokkur, kúnni og drög sem eru til (úr /api/anastasia)
 *   yfirlit --kt <kt> --fra <d> --til <d> --mappa <m>    hreyfingarlisti sem PDF, sama blað og 🖨 Prenta á hreyfingaryfirlit.html
 *           [--stolpi opid|fyrri_eigandi] [--an-texta]
 *   drog <digest_id> --texti <skrá> --skjal <pdf> [--kt <kt>] [--yfirskrifa]   drög í Afgreiðslu (aðeins eldklar@ og bokhald@eldklar.is)
 *   gluggi <digest_id> --texti <skrá> --skjal <pdf> [--kt <kt>] [--vidtakandi-stadfestur]   opnar Thunderbird á þessari tölvu með svarið
 *          útfyllt. Óstaðfestur viðtakandi stöðvar það nema Agnar hafi sagt já við honum: þar er enginn þjónn sem stoppar sendinguna.
 *
 * Kakan kemur úr umhverfisbreytunni HUB_KAKA (innri.lotu_koku(10, 2)). Hún er aldrei skrifuð í skrá og aldrei prentuð.
 * Yfirlitið er teiknað í Edge eða Chrome sem keyrir ósýnilegur á tímabundnum prófíl; prófílnum er eytt í lokin. Kakan fer í lokað samhengi
 * (browserContext) sem vafrinn geymir aðeins í minni. Skjöl og textar fara aldrei í möppu sem er í git: repóin eru opin.
 */
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');
const A = require('../netlify/functions/_anastasia.cjs');   // svarSnid: ávarpið og undirskriftin sem Agnar kenndi

const GRUNNUR = (process.env.SLOKKVITAEKI_URL || 'https://slokkvitaeki.netlify.app').replace(/\/+$/, '');
const bida = (ms) => new Promise((r) => setTimeout(r, ms));
const tolur = (s) => String(s || '').replace(/\D/g, '');
const kr = (n) => Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
class Stopp extends Error {}
const SKJAL_MEST = 4 * 1024 * 1024;   // sama þak og í anastasia.cjs
const anKoku = () => { const e = Object.assign({}, process.env); delete e.HUB_KAKA; return e; };   // vafrinn og Thunderbird þurfa hana ekki
function iRepo(p) { for (let m = path.resolve(p); ; m = path.dirname(m)) { if (fs.existsSync(path.join(m, '.git'))) return m; if (m === path.dirname(m)) return null; } }
function utanRepo(mappa) { const r = iRepo(mappa); if (r) throw new Stopp('Mappan er í git (' + r + ') og repóin eru opin. Veldu möppu lotunnar. Ekkert vistað.'); return mappa; }

function faerslur(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) { o._.push(argv[i]); continue; }
    const k = argv[i].slice(2);
    if (['an-texta', 'yfirskrifa', 'vidtakandi-stadfestur'].includes(k)) { o[k] = true; continue; }
    if (argv[i + 1] === undefined || argv[i + 1].startsWith('--')) throw new Stopp('Gildi vantar á --' + k);
    o[k] = argv[++i];
  }
  return o;
}
function kaka() {
  const k = String(process.env.HUB_KAKA || '').trim();
  if (!k) throw new Stopp('HUB_KAKA vantar: myntaðu köku með innri.lotu_koku(10, 2) og settu hana í umhverfisbreytuna fyrir þessa einu skipun.');
  return k;
}
async function api(slod, body) {
  const r = await fetch(GRUNNUR + slod, {
    method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(30000), body: body ? JSON.stringify(body) : undefined,
    headers: Object.assign({ cookie: 'hub_user=' + kaka() }, body ? { 'content-type': 'application/json' } : {}),
  });
  const j = await r.json().catch(() => null);
  if (r.status === 401) throw new Stopp('Innskráningin er útrunnin eða röng (401). Myntaðu nýja köku.');
  if (!r.ok || !j) throw new Stopp(slod.split('?')[0] + ' svaraði ' + r.status + (j && j.error ? ': ' + j.error : '') + (j && j.drog ? '\n--- drögin sem eru til ---\n' + j.drog.texti : ''));
  return j;
}
function skra(slod, hvad) {
  if (!slod) throw new Stopp(hvad + ' vantar');
  const p = path.resolve(slod);
  if (!fs.existsSync(p) || !fs.statSync(p).size) throw new Stopp(hvad + ' fannst ekki eða er tómt: ' + p);
  return p;
}

// ── Pósturinn ──────────────────────────────────────────────────────────────────────────────────────────
async function finna(id) {
  if (!/^\d+$/.test(String(id || ''))) throw new Stopp('digest_id vantar');
  const j = await api('/api/anastasia');
  const p = velja(j.postar, id);
  if (!p) throw new Stopp('Pósturinn ' + id + ' er ekki á listanum yfir póst sem bíður: honum var svarað, sleppt, hann er eldri en ' + j.dagar + ' daga eða er ekki frá viðskiptavini. Ekkert gert.');
  return p;
}
// Listinn sýnir aðeins nýjasta skeytið frá sama sendanda um sama efni; eldri númerin standa í `ids`.
function velja(postar, id) {
  const p = (postar || []).find((x) => Number(x.digest_id) === Number(id) || (x.ids || []).includes(Number(id)));
  return p ? Object.assign({}, p, Number(p.digest_id) === Number(id) ? {} : { nyrra_skeyti: 'Nýrra skeyti er komið frá sama sendanda: ' + p.digest_id + '. Það er sýnt hér; notaðu það númer.' }) : null;
}
// Hvaða kennitala er í skjalinu? `yfirlit` skilur eftir fylgiskrá með kt og fingrafari PDF-sins. Önnur skjöl hafa enga.
const fingrafar = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
function skjalKt(skjal) {
  try { const f = JSON.parse(fs.readFileSync(skjal + '.json', 'utf8')); return f.sha256 === fingrafar(fs.readFileSync(skjal)) ? tolur(f.kt) : null; } catch (_) { return null; }
}
// Má skjalið fara til þessa sendanda? Aðeins já þegar kennitalan er lesin úr skjalinu sjálfu OG netfangið (ekki aðeins lénið) er tengt henni.
function vidtakandi(p, kt, lesin) {
  const k = tolur(lesin || kt);
  if (lesin && kt && tolur(kt) !== tolur(lesin)) throw new Stopp('Skjalið er á annarri kennitölu en --kt. Ekkert gert.');
  if (!k) return { skradur: false, texti: 'Kennitala skjalsins var ekki gefin upp: viðtakandinn er óstaðfestur.' };
  if (p.kunni && tolur(p.kunni.kt) === k) {
    if (p.kunni.via !== 'netfang') return { skradur: false, texti: 'Lénið á ' + p.netfang + ' er tengt ' + p.kunni.nafn + ' en netfangið sjálft er ekki á skrá. Staðfestu að viðtakandinn megi fá skjalið.' };
    if (!lesin) return { skradur: false, texti: p.netfang + ' er tengt ' + p.kunni.nafn + ', en kennitalan var ekki lesin úr skjalinu. Opnaðu það og staðfestu að það sé á réttu félagi.' };
    return { skradur: true, texti: p.netfang + ' er tengt ' + p.kunni.nafn + ' í kúnnaskránni.' };
  }
  return { skradur: false, texti: p.netfang + ' er EKKI tengt kennitölu skjalsins í kúnnaskránni' + (p.kunni ? ' (er tengt ' + p.kunni.nafn + ')' : '') + '. Staðfestu að viðtakandinn megi fá skjalið.' };
}
const svarefni = (e) => (/^re:/i.test(String(e || '')) ? String(e) : 'RE: ' + String(e || ''));

// ── Yfirlitið sem PDF ──────────────────────────────────────────────────────────────────────────────────
function vafri() {
  const pf = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
  const v = [process.env.VAFRI].concat(...['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe'].map((s) => pf.map((m) => path.join(m, s)))).find((p) => p && fs.existsSync(p));
  if (!v) throw new Stopp('Hvorki Edge né Chrome fannst á þessari tölvu (settu slóðina í VAFRI).');
  return v;
}
class Cdp {
  constructor(ws) { this.ws = ws; this.n = 0; this.bid = new Map(); this.lokad = false;
    ws.onclose = () => { this.lokad = true; for (const b of this.bid.values()) b.nei(new Error('Vafrinn lokaðist í miðju verki')); this.bid.clear(); };
    ws.onmessage = (m) => { const d = JSON.parse(m.data), b = this.bid.get(d.id); if (!b) return; this.bid.delete(d.id); if (d.error) b.nei(new Error(d.error.message)); else b.ja(d.result); }; }
  static tengja(url) { return new Promise((ja, nei) => { const ws = new WebSocket(url); ws.onopen = () => ja(new Cdp(ws)); ws.onerror = () => nei(new Error('Náði ekki sambandi við vafrann')); }); }
  kalla(method, params, sessionId) { return new Promise((ja, nei) => { if (this.lokad) return nei(new Error('Vafrinn er lokaður')); const id = ++this.n; this.bid.set(id, { ja, nei }); this.ws.send(JSON.stringify({ id, method, params: params || {}, sessionId })); }); }
}
// Prófílar sem urðu eftir ef tölvan eða tólið stöðvaðist í miðju verki. Aðeins okkar eigin, og aðeins eldri en klukkustund (önnur lota gæti verið að).
function hreinsaGamla() {
  for (const m of fs.readdirSync(os.tmpdir()).filter((x) => /^svara-posti-[A-Za-z0-9]{6}$/.test(x))) {
    const p = path.join(os.tmpdir(), m); try { if (Date.now() - fs.statSync(p).mtimeMs > 3600e3) fs.rmSync(p, { recursive: true, force: true }); } catch (_) { /* í notkun */ }
  }
}
async function iVafra(verk, hamark = 90000) {
  hreinsaGamla();
  const profill = fs.mkdtempSync(path.join(os.tmpdir(), 'svara-posti-'));
  const b = spawn(vafri(), ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profill, '--no-first-run', '--no-default-browser-check', '--disable-extensions', 'about:blank'], { stdio: 'ignore', windowsHide: true, env: anKoku() });
  let c = null, klukka = null;
  try {
    const gatt = path.join(profill, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !(fs.existsSync(gatt) && fs.readFileSync(gatt, 'utf8').includes('\n')); i++) await bida(150);
    const [port, slod] = fs.readFileSync(gatt, 'utf8').trim().split(/\r?\n/);
    c = await Cdp.tengja('ws://127.0.0.1:' + port + slod);
    const { browserContextId } = await c.kalla('Target.createBrowserContext', { disposeOnDetach: true });
    const { targetId } = await c.kalla('Target.createTarget', { url: 'about:blank', browserContextId });
    const { sessionId } = await c.kalla('Target.attachToTarget', { targetId, flatten: true });
    const sida = {
      kalla: (m, p) => c.kalla(m, p, sessionId),
      meta: async (js) => { const r = await c.kalla('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true }, sessionId); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text).slice(0, 300)); return r.result.value; },
    };
    return await Promise.race([verk(sida), new Promise((_, nei) => { klukka = setTimeout(() => nei(new Stopp('Yfirlitið kláraðist ekki á ' + hamark / 1000 + ' sekúndum. Ekkert vistað.')), hamark); })]);
  } finally {
    clearTimeout(klukka);
    try { if (c) await Promise.race([c.kalla('Browser.close'), bida(3000)]); } catch (_) { /* lokast þá með kill */ }
    try { b.kill(); } catch (_) { /* þegar farinn */ }
    for (let i = 0; i < 20; i++) { try { fs.rmSync(profill, { recursive: true, force: true }); break; } catch (_) { await bida(300); } }
    if (fs.existsSync(profill)) console.error('ATH: náði ekki að eyða tímabundnum vafraprófíl: ' + profill);
  }
}
// Lokastaðan eins og hún stendur á blaðinu: gildið næst á eftir „Lokastaða dd.mm.áááá“. null ef hún finnst ekki eða stendur á tvo vegu.
function lokaABladi(texti, til) {
  const d = String(til).split('-').reverse().join('.');
  const g = [...String(texti).matchAll(/Lokastaða\s+(\d{1,2}\.\d{1,2}\.\d{4})\s+(-?\d[\d.]*)/g)].filter((m) => m[1].split('.').map((x) => x.padStart(2, '0')).join('.') === d).map((m) => m[2]);
  return g.length && g.every((x) => x === g[0]) ? g[0] : null;
}
async function yfirlit(o) {
  const kt = tolur(o.kt), dags = /^\d{4}-\d\d-\d\d$/;
  if (kt.length !== 10) throw new Stopp('--kt þarf að vera 10 tölustafir');
  if (!dags.test(o.fra || '') || !dags.test(o.til || '')) throw new Stopp('--fra og --til þurfa að vera á sniðinu 2026-01-01');
  const stolpi = o.stolpi === 'fyrri_eigandi' ? 'fyrri_eigandi' : 'opid';
  if (!o.mappa) throw new Stopp('--mappa vantar: mappa lotunnar, aldrei repó');
  const mappa = path.resolve(o.mappa);
  if (!fs.existsSync(mappa)) throw new Stopp('Mappan er ekki til: ' + mappa);
  utanRepo(mappa);
  const q = new URLSearchParams({ kt: kt.slice(0, 6) + '-' + kt.slice(6), fra: o.fra, til: o.til, stolpi });
  const d = await api('/api/hreyfingaryfirlit?' + q);
  const loka = kr(d.samantekt.lokastada);

  const ut = await iVafra(async (s) => {
    const u = new URL(GRUNNUR);
    await s.kalla('Network.enable');
    await s.kalla('Network.setCookie', { name: 'hub_user', value: kaka(), domain: u.hostname, path: '/', secure: u.protocol === 'https:', sameSite: 'Lax' });   // engin expires: lotukaka
    await s.kalla('Page.enable');
    await s.kalla('Page.navigate', { url: GRUNNUR + '/hreyfingaryfirlit.html?' + q });
    let tilbuid = false;
    for (let i = 0; i < 120 && !tilbuid; i++) { await bida(250); tilbuid = await s.meta(`document.readyState==='complete' && !!document.getElementById('blad') && !document.getElementById('blad').hidden && typeof window.SkjalasnidHlada==='function'`).catch(() => false); }
    if (!tilbuid) throw new Stopp('Yfirlitið birtist ekki á síðunni innan 30 sekúndna.');
    if (o['an-texta']) await s.meta(`(()=>{const c=document.getElementById('antexta'); if(!c.checked) c.click();})()`);
    // Sama leið og takkinn 🖨 Prenta: síðan smíðar skjalið sjálf, hér er það aðeins gripið í stað þess að fara í prentgluggann.
    return s.meta(`(async()=>{
      const S=await window.SkjalasnidHlada(); if(!S||!S.virkt||!S.virkt()) throw new Error('Skjalasniðið er ekki virkt');
      const gamla=S.prenta; let html;
      try { html=await new Promise((ja,nei)=>{ S.prenta=async(h)=>{ja(h)}; window.print=()=>nei(new Error('Síðan fór í gömlu prentunina')); setTimeout(()=>nei(new Error('Prentunin skilaði engu skjali')),20000); document.getElementById('prenta').click(); }); }
      finally { S.prenta=gamla; }
      const pdf=await S.pdf(html); return { html, pdf:String(pdf).replace(/^data:[^,]*,/,'') };
    })()`);
  });
  const texti = String(ut.html).replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;| /g, ' ');
  const buf = Buffer.from(ut.pdf, 'base64');
  if (buf.subarray(0, 5).toString() !== '%PDF-') throw new Stopp('Skjalið sem kom til baka er ekki PDF.');
  const aBladi = lokaABladi(texti, o.til);
  if (aBladi !== loka) throw new Stopp('Lokastaðan á blaðinu (' + (aBladi || 'fannst ekki') + ') er ekki sú sama og í kerfinu (' + loka + '). Ekkert vistað.');
  if (!tolur(texti).includes(kt)) throw new Stopp('Kennitalan á blaðinu er ekki sú sem beðið var um. Ekkert vistað.');
  const nafn = ('Hreyfingarlisti ' + (d.haus.nafn || kt) + ' ' + o.fra + ' til ' + o.til + '.pdf').replace(/[\\/:*?"<>|,']/g, '').replace(/\s+/g, ' ');
  const skjal = path.join(mappa, nafn);
  fs.writeFileSync(skjal, buf);
  fs.writeFileSync(skjal + '.json', JSON.stringify({ kt, nafn: d.haus.nafn, sha256: fingrafar(buf) }));   // `drog` og `gluggi` lesa kennitöluna héðan
  return { skjal, staerd: buf.length, nafn: d.haus.nafn, kt: d.haus.kt, fra: o.fra, til: o.til, stolpi, linur: (d.linur || []).length,
    byrjunarstada: d.samantekt.byrjunarstada, lokastada: d.samantekt.lokastada, arslok: d.arslok || [],
    innanhuss_osent: (d.osent || []).length, innanhuss_athugasemdir: d.athugasemdir || [] };
}

// ── Svarið ─────────────────────────────────────────────────────────────────────────────────────────────
async function svarid(id, o) {
  const textaskra = skra(o.texti, '--texti'), skjal = skra(o.skjal, '--skjal'); utanRepo(path.dirname(skjal)); utanRepo(path.dirname(textaskra));
  const p = await finna(id);
  if (p.nyrra_skeyti) throw new Stopp(p.nyrra_skeyti + ' Lestu það áður en svarið er sett inn.');
  const hratt = fs.readFileSync(textaskra, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n').trim();
  if (!/^(Góðan dag|Hi\b|Dear\b|Hello\b|Good (morning|afternoon|evening|day)\b)/i.test(hratt) || hratt.length < 30) throw new Stopp('Svartextinn er of stuttur eða byrjar ekki á „Góðan daginn,“ (enska: Hi, Dear, Hello).');
  // svarSnid skiptir fyrstu línunni út fyrir fasta ávarpið: standi meira í henni tapaðist fyrsta setningin.
  if (/^Góðan dag/i.test(hratt) && !/^Góðan dag(inn)?\s*[,.!]?\s*$/i.test(hratt.split('\n')[0])) throw new Stopp('Hafðu „Góðan daginn,“ eitt í fyrstu línu og svarið fyrir neðan.');
  const texti = /^Góðan dag/i.test(hratt) ? A.svarSnid(hratt) : hratt;   // sama ávarp og undirskrift og drög Anastasiu
  return { p, texti, skjal, v: vidtakandi(p, o.kt, skjalKt(skjal)) };
}
async function drog(id, o) {
  const { p, texti, skjal, v } = await svarid(id, o);
  if (!p.sendist) throw new Stopp(p.holf + ' sendist ekki úr kerfinu. Notaðu „gluggi“ (Thunderbird).');
  const staerd = fs.statSync(skjal).size;
  if (staerd > SKJAL_MEST) throw new Stopp('Skjalið er ' + (staerd / 1048576).toFixed(1) + ' MB og kerfið tekur mest 4 MB. Styttu tímabilið eða notaðu „gluggi“ (Thunderbird).');
  const r = await api('/api/anastasia', { adgerd: 'skjal', digest_id: Number(id), texti, skjal: { filename: path.basename(skjal), content: fs.readFileSync(skjal).toString('base64') },
    skradur: v.skradur === true, vidvorun: v.skradur ? '' : v.texti, yfirskrifa: o.yfirskrifa === true });
  if (!r.ok) throw new Stopp(r.astaeda || 'Drögin urðu ekki til');
  return { hvar: 'Afgreiðsla (Tilbúin verk)', rod: r.id, fra: p.holf, til: r.til, cc: r.cc, vidhengi: path.basename(skjal), texti, vidtakandi: v, sent: false,
    ath: [r.skradur ? '' : 'Agnar þarf að staðfesta netfangið á spjaldinu áður en hægt er að senda.', r.uppfaert ? 'Eldri drögum var skipt út: sé spjaldið opið á skjá þarf að endurhlaða það, annars fer gamli textinn.' : ''].filter(Boolean) };
}
function thunderbird() {
  const t = [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean).map((m) => path.join(m, 'Mozilla Thunderbird', 'thunderbird.exe')).find((x) => fs.existsSync(x));
  if (!t) throw new Stopp('Thunderbird er ekki uppsett á þessari tölvu. Notaðu „drog“ ef hólfið er eldklar@ eða bokhald@eldklar.is.');
  const rot = path.join(process.env.APPDATA || '', 'Thunderbird', 'Profiles');
  const holf = (fs.existsSync(rot) ? fs.readdirSync(rot) : []).map((m) => path.join(rot, m, 'prefs.js')).filter((f) => fs.existsSync(f))
    .flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(/"mail\.identity\.id\d+\.useremail", "([^"]+)"/g)].map((m) => m[1]));
  return { t, holf };
}
const flott = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r?\n/g, '<br>\n');
// Glugginn opnast sem nýr póstur, ekki svar í þræði (þráðarsvar í Thunderbird hendir tilbúna textanum, prófað 01.01.2027). Tilvitnunin
// neðst sýnir viðtakandanum hverju er verið að svara.
function html(s, p) {
  const t = p && p.texti ? '<br><br>\n' + flott((p.barst ? String(p.barst).slice(0, 10).split('-').reverse().join('.') + ', ' : '') + (p.fra || p.netfang) + ' skrifaði:') +
    '<blockquote style="margin:6px 0 0;padding-left:10px;border-left:2px solid #b8b8b8">' + flott(p.texti) + (p.texti.length >= 900 ? ' …' : '') + '</blockquote>' : '';
  return '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>' + flott(s) + t + '</body></html>';
}
// Gildin standa innan einfaldra gæsalappa í -compose; gæsalöpp í gildi slítur þau í sundur og verður því að ’.
// Stýristafir fara út: Thunderbird notar \x01 innanhúss sem skil milli reita, svo efnislína með honum gæti bætt við Bcc eða viðhengi.
const gildi = (s) => "'" + String(s).replace(/'/g, '’').replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]+/g, ' ') + "'";
function samsetning({ holf, til, efni, textaskra, skjal }) {
  if (!/^[^\s,;<>'"@\x00-\x1f]+@[^\s,;<>'"@\x00-\x1f]+$/.test(String(til))) throw new Stopp('Viðtakandinn er ekki eitt gilt netfang. Ekkert opnað.');
  return [['from', holf], ['to', til], ['subject', efni], ['format', 'html'], ['message', textaskra], ['attachment', pathToFileURL(skjal).href]].map(([k, g]) => k + '=' + gildi(g)).join(',');
}
function glugginnMa(v, o) { if (!v.skradur && o['vidtakandi-stadfestur'] !== true) throw new Stopp(v.texti + ' Segi Agnar já við þessum viðtakanda: keyrðu aftur með --vidtakandi-stadfestur. Ekkert opnað.'); }
async function gluggi(id, o) {
  const { p, texti, skjal, v } = await svarid(id, o);
  glugginnMa(v, o);
  const { t, holf } = thunderbird();
  const minn = holf.find((h) => h.toLowerCase() === String(p.holf).toLowerCase());
  if (!minn) throw new Stopp('Hólfið ' + p.holf + ' er ekki í Thunderbird á þessari tölvu. Ekkert opnað.');
  const textaskra = path.join(path.dirname(skjal), 'svar-' + id + '.html');
  fs.writeFileSync(textaskra, html(texti, p), 'utf8');
  spawn(t, ['-compose', samsetning({ holf: minn, til: p.netfang, efni: svarefni(p.efni), textaskra, skjal })], { detached: true, stdio: 'ignore', env: anKoku() }).unref();
  return { hvar: 'Thunderbird, nýr gluggi', fra: minn, til: p.netfang, efni: svarefni(p.efni), vidhengi: path.basename(skjal), texti, textaskra, vidtakandi: v, sent: false };
}

async function main(argv) {
  const [hvad, ...rest] = argv, o = faerslur(rest);
  switch (hvad) {
    case 'lesa': {
      const p = await finna(o._[0]), e = await api('/api/anastasia?digest_id=' + Number(p.digest_id)).catch(() => null);
      return Object.assign(p, { svar: e && e.svar, skjal: e && e.skjal });
    }
    case 'yfirlit': return yfirlit(o);
    case 'drog': return drog(o._[0], o);
    case 'gluggi': return gluggi(o._[0], o);
    default: throw new Stopp('Notkun: svara-posti.cjs lesa|yfirlit|drog|gluggi (sjá haus skrárinnar)');
  }
}
if (require.main === module) {
  main(process.argv.slice(2)).then((r) => { console.log(JSON.stringify(r, null, 2)); process.exit(0); },
    (e) => { console.error(e instanceof Stopp ? 'STOPP: ' + e.message : 'Villa: ' + String((e && e.stack) || e).slice(0, 600)); process.exit(1); });
}
module.exports = { faerslur, velja, vidtakandi, skjalKt, fingrafar, utanRepo, lokaABladi, svarefni, samsetning, html, gildi, kr, anKoku, iVafra, glugginnMa, svarid, yfirlit };
