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
 *   drog <digest_id> --texti <skrá> --skjal <pdf> [--kt <kt>]      drög í Afgreiðslu (aðeins eldklar@ og bokhald@eldklar.is)
 *   gluggi <digest_id> --texti <skrá> --skjal <pdf> [--kt <kt>]    opnar Thunderbird á þessari tölvu með svarið útfyllt
 *
 * Kakan kemur úr umhverfisbreytunni HUB_KAKA (innri.lotu_koku(10, 2)). Hún er aldrei skrifuð í skrá og aldrei prentuð.
 * Yfirlitið er teiknað í Edge eða Chrome sem keyrir ósýnilegur á tímabundnum prófíl; prófílnum er eytt í lokin.
 */
const fs = require('fs'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');

const GRUNNUR = (process.env.SLOKKVITAEKI_URL || 'https://slokkvitaeki.netlify.app').replace(/\/+$/, '');
const bida = (ms) => new Promise((r) => setTimeout(r, ms));
const tolur = (s) => String(s || '').replace(/\D/g, '');
const kr = (n) => Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
class Stopp extends Error {}

function faerslur(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) { o._.push(argv[i]); continue; }
    const k = argv[i].slice(2);
    if (k === 'an-texta') { o[k] = true; continue; }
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
  if (!r.ok || !j) throw new Stopp(slod.split('?')[0] + ' svaraði ' + r.status + (j && j.error ? ': ' + j.error : ''));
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
  const p = (j.postar || []).find((x) => Number(x.digest_id) === Number(id));
  if (!p) throw new Stopp('Pósturinn ' + id + ' bíður ekki lengur: honum var svarað, sleppt eða hann er eldri en ' + j.dagar + ' daga. Ekkert gert.');
  return p;
}
// Má skjal um þessa kennitölu fara til þessa sendanda? Aðeins ef netfangið (eða lénið) er tengt henni einni í kúnnaskránni.
function vidtakandi(p, kt) {
  if (!kt) return { skradur: null, texti: 'Kennitala skjalsins var ekki gefin upp: viðtakandinn er óstaðfestur.' };
  if (p.kunni && tolur(p.kunni.kt) === tolur(kt)) return { skradur: true, texti: p.netfang + ' er tengt ' + p.kunni.nafn + ' í kúnnaskránni.' };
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
  constructor(ws) { this.ws = ws; this.n = 0; this.bid = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data), b = this.bid.get(d.id); if (!b) return; this.bid.delete(d.id); if (d.error) b.nei(new Error(d.error.message)); else b.ja(d.result); }; }
  static tengja(url) { return new Promise((ja, nei) => { const ws = new WebSocket(url); ws.onopen = () => ja(new Cdp(ws)); ws.onerror = () => nei(new Error('Náði ekki sambandi við vafrann')); }); }
  kalla(method, params, sessionId) { return new Promise((ja, nei) => { const id = ++this.n; this.bid.set(id, { ja, nei }); this.ws.send(JSON.stringify({ id, method, params: params || {}, sessionId })); }); }
}
async function iVafra(verk) {
  const profill = fs.mkdtempSync(path.join(os.tmpdir(), 'svara-posti-'));
  const b = spawn(vafri(), ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profill, '--no-first-run', '--no-default-browser-check', '--disable-extensions', 'about:blank'], { stdio: 'ignore', windowsHide: true });
  let c = null;
  try {
    const gatt = path.join(profill, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !(fs.existsSync(gatt) && fs.readFileSync(gatt, 'utf8').includes('\n')); i++) await bida(150);
    const [port, slod] = fs.readFileSync(gatt, 'utf8').trim().split(/\r?\n/);
    c = await Cdp.tengja('ws://127.0.0.1:' + port + slod);
    const { targetId } = await c.kalla('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await c.kalla('Target.attachToTarget', { targetId, flatten: true });
    const sida = {
      kalla: (m, p) => c.kalla(m, p, sessionId),
      meta: async (js) => { const r = await c.kalla('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true }, sessionId); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text).slice(0, 300)); return r.result.value; },
    };
    return await verk(sida);
  } finally {
    try { if (c) await Promise.race([c.kalla('Browser.close'), bida(3000)]); } catch (_) { /* lokast þá með kill */ }
    try { b.kill(); } catch (_) { /* þegar farinn */ }
    for (let i = 0; i < 20; i++) { try { fs.rmSync(profill, { recursive: true, force: true }); break; } catch (_) { await bida(300); } }
    if (fs.existsSync(profill)) console.error('ATH: náði ekki að eyða tímabundnum vafraprófíl: ' + profill);
  }
}
async function yfirlit(o) {
  const kt = tolur(o.kt), dags = /^\d{4}-\d\d-\d\d$/;
  if (kt.length !== 10) throw new Stopp('--kt þarf að vera 10 tölustafir');
  if (!dags.test(o.fra || '') || !dags.test(o.til || '')) throw new Stopp('--fra og --til þurfa að vera á sniðinu 2026-01-01');
  const stolpi = o.stolpi === 'fyrri_eigandi' ? 'fyrri_eigandi' : 'opid';
  const mappa = path.resolve(o.mappa || '.');
  if (!fs.existsSync(mappa)) throw new Stopp('Mappan er ekki til: ' + mappa);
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
  if (!texti.includes(loka)) throw new Stopp('Lokastaðan á blaðinu er ekki sú sama og í kerfinu (' + loka + '). Ekkert vistað.');
  if (!tolur(texti).includes(kt)) throw new Stopp('Kennitalan á blaðinu er ekki sú sem beðið var um. Ekkert vistað.');
  const nafn = ('Hreyfingarlisti ' + (d.haus.nafn || kt) + ' ' + o.fra + ' til ' + o.til + '.pdf').replace(/[\\/:*?"<>|,']/g, '').replace(/\s+/g, ' ');
  const skjal = path.join(mappa, nafn);
  fs.writeFileSync(skjal, buf);
  return { skjal, staerd: buf.length, nafn: d.haus.nafn, kt: d.haus.kt, fra: o.fra, til: o.til, stolpi, linur: (d.linur || []).length,
    byrjunarstada: d.samantekt.byrjunarstada, lokastada: d.samantekt.lokastada, arslok: d.arslok || [],
    innanhuss_osent: (d.osent || []).length, innanhuss_athugasemdir: d.athugasemdir || [] };
}

// ── Svarið ─────────────────────────────────────────────────────────────────────────────────────────────
async function svarid(id, o) {
  const p = await finna(id), textaskra = skra(o.texti, '--texti'), skjal = skra(o.skjal, '--skjal');
  const texti = fs.readFileSync(textaskra, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n').trim();
  if (!/^Góðan dag|^Sæl|^Hi|^Dear|^Hello|^Good/i.test(texti) || texti.length < 30) throw new Stopp('Svartextinn er of stuttur eða byrjar ekki á kveðju.');
  return { p, texti, skjal, v: vidtakandi(p, o.kt) };
}
async function drog(id, o) {
  const { p, texti, skjal, v } = await svarid(id, o);
  if (!p.sendist) throw new Stopp(p.holf + ' sendist ekki úr kerfinu. Notaðu „gluggi“ (Thunderbird).');
  const r = await api('/api/anastasia', { adgerd: 'skjal', digest_id: Number(id), texti, skjal: { filename: path.basename(skjal), content: fs.readFileSync(skjal).toString('base64') }, vidvorun: v.skradur ? '' : v.texti });
  if (!r.ok) throw new Stopp(r.astaeda || 'Drögin urðu ekki til');
  return { hvar: 'Afgreiðsla (Tilbúin verk)', rod: r.id, fra: p.holf, til: p.netfang, vidhengi: path.basename(skjal), vidtakandi: v, sent: false };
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
const gildi = (s) => "'" + String(s).replace(/'/g, '’').replace(/[\r\n]+/g, ' ') + "'";
function samsetning({ holf, til, efni, textaskra, skjal }) {
  return [['from', holf], ['to', til], ['subject', efni], ['format', 'html'], ['message', textaskra], ['attachment', pathToFileURL(skjal).href]].map(([k, g]) => k + '=' + gildi(g)).join(',');
}
async function gluggi(id, o) {
  const { p, texti, skjal, v } = await svarid(id, o), { t, holf } = thunderbird();
  const minn = holf.find((h) => h.toLowerCase() === String(p.holf).toLowerCase());
  if (!minn) throw new Stopp('Hólfið ' + p.holf + ' er ekki í Thunderbird á þessari tölvu. Ekkert opnað.');
  const textaskra = path.join(path.dirname(skjal), 'svar-' + id + '.html');
  fs.writeFileSync(textaskra, html(texti, p), 'utf8');
  spawn(t, ['-compose', samsetning({ holf: minn, til: p.netfang, efni: svarefni(p.efni), textaskra, skjal })], { detached: true, stdio: 'ignore' }).unref();
  return { hvar: 'Thunderbird, nýr gluggi', fra: minn, til: p.netfang, efni: svarefni(p.efni), vidhengi: path.basename(skjal), textaskra, vidtakandi: v, sent: false };
}

async function main(argv) {
  const [hvad, ...rest] = argv, o = faerslur(rest);
  switch (hvad) {
    case 'lesa': {
      const p = await finna(o._[0]), e = await api('/api/anastasia?digest_id=' + Number(o._[0])).catch(() => null);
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
module.exports = { faerslur, vidtakandi, svarefni, samsetning, html, gildi, kr, yfirlit };
