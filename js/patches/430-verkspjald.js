/* === VERKSPJALDIÐ (430) — eitt verk, einn gluggi · 01.10.2026 ===
 *
 * Agnar 01.10.2026: „rooosalega margir mismunandi gluggar sem tengjast sama Tækinu sem kom inn í
 * söluborð og fer í hleðslu … eins og 4-5 prent takkar á einni síðunni". Kortlagt: 14 gluggar.
 * Plan: .claude/plans/var-svona-svoldi-a-curried-teapot.md · teikning (Design Claude, Miðakerfi —
 * Brunastál): https://claude.ai/artifact/NMphoaSSZykBMQ5PMg3oZp → Verkspjald.dc.html.
 *
 * ÁFANGI 2a (þessi skrá): verkið sem ein heild — allar -Vn verkbeiðnir sömu sölu (R-001055-V1..V3)
 * í einum glugga. Haus · stöðuband · Prenta ▾. Verkstæðishlutinn (C) er fullunninn Á STAÐNUM: nafn og
 * sími, tækin opnast í glugganum (Tilbúið / Ónýtt / varahlutir / raðnr. / eyða), ein athugasemd,
 * „Senda í afgreiðslu". Afhending (A) og greitt (B) SÝNA línur og samtölur en takkarnir opna áfram
 * 121 (afhending/greiðsla), 142 (línur) og 26 (leiðrétting) — reikningsreglurnar (bakaður afsláttur,
 * kröfur, Payday) eiga heima þar þar til netvordur hefur farið yfir áfanga 2b.
 *
 * Kemur í stað: verkbeiðni-gluggans (#counter-detail-modal), tækjagluggans (#bw-unit-ov) og
 * „Breyta tæki", „Breyta verkbeiðni", „Athugasemd á verki", tveggja lengdarvala og fimm prent-takka.
 *
 * Inngangar: Counter.openJobModal (78 kallar hann úr Counter.select OG úr Counter.render við hverja
 * gagnabreytingu — þannig endurnýjast spjaldið), Workshop.openUnitModal, Workshop.select.
 * Skrif: aðeins verkbeidnir (nafn, sími, athugasemd, staða) og verklidur (staða, raðnr., varahlutir)
 * gegnum föll 78 og 134. Eina skrifið í sölur: hleðsla ⇄ yfirferð (skiptaThj, 03.11.2026) — ein lína,
 * aðeins á ósendri sölu (regla 142 isUnsentFinal), skilyrt á gömlu samtöluna.
 *
 * Afturkall: AppSettings `verkspjald.af = true` → gömlu gluggarnir opnast aftur.
 * Shadow DOM: þema hússins málar alla <button> með !important; skuggarótin heldur útlitinu hreinu.
 */
(() => {
  'use strict';
  if (window.__verkspjald430) return;
  window.__verkspjald430 = true;

  const Z = 8500;   // ofan á #counter-detail-modal (8000), undir .bw-ov (9000), miðalengd (9999) og öllu öðru sem héðan opnast
  const TEG = [[/co2|co₂|kolsýr/i, '#dc2626'], [/duft|abc/i, '#2563eb'], [/froð|frod|abf/i, '#14b8a6'], [/léttvatn|lettvatn|vatn/i, '#38bdf8']];
  const LENGDIR = [50, 70, 90, 100];

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const kr = n => (Math.round(+n || 0)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr';
  const krTala = n => (Math.round(+n || 0)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const dags = d => {
    if (!d) return '';
    const x = new Date(String(d).length === 10 ? d + 'T12:00:00' : d);
    return isNaN(x) ? '' : String(x.getDate()).padStart(2, '0') + '/' + String(x.getMonth() + 1).padStart(2, '0') + '/' + x.getFullYear();
  };
  const tegLitur = t => { const s = String(t || ''); const x = TEG.find(p => p[0].test(s)); return x ? x[1] : '#8a93a3'; };
  const virkt = () => { try { return !(window.AppSettings && AppSettings.path && AppSettings.path('verkspjald.af') === true); } catch (_) { return true; } };
  const salaNumAf = job => { const m = /^([RK]-\d+)(?:-V\d+)?$/i.exec(String((job && job.num) || '')); return m ? m[1].toUpperCase() : ''; };   // 30.12.2026: bert R-númer = tæki sótt inn úr fyrirtæki (122), salan heitir það sama
  const lifandi = l => (l || []).filter(u => u && u.status !== 'eytt');
  const toast = (m, villa) => { try { if (window.Toast && Toast.show) Toast.show(m, villa ? 'err' : undefined); } catch (_) {} };

  function verkin(job) {
    const n = salaNumAf(job);
    if (!n) return [job];
    const l = ((window.DB && DB.cache && DB.cache.jobs) || []).filter(j => salaNumAf(j) === n && j.status !== 'eytt' && j.status !== 'cancelled');
    if (!l.some(j => j.id === job.id)) l.push(job);
    return l.sort((a, b) => String(a.num).localeCompare(String(b.num), 'is', { numeric: true }));
  }
  const taekin = jobs => { const o = []; jobs.forEach(j => lifandi(j.units).forEach(u => o.push({ j, u }))); return o; };
  const nVerk = jobs => jobs.filter(j => lifandi(j.units).length).length;   // 05.11.2026: verk án lifandi tækis telst ekki með í „N verk"
  const heitiTaekis = u => [u.type, u.size].filter(Boolean).join(' ') || u.service || 'Tæki';
  // 28.12.2026: magn grammalínu (× 22) sést í haus tækisins, ekki aðeins þegar það er opnað.
  // 29.12.2026: í kílóum, ekki „× 22" sem las eins og 22 tæki.
  const magnAf = u => { const g = window.Kutar && Kutar.gramm(u); return g && g.vigtad ? ' · ' + Kutar.kgTexti(g.kg) : ''; };
  const ovigtad = u => { const g = window.Kutar && Kutar.gramm(u); return !!g && !g.vigtad && u.status !== 'broken'; };
  const kominn = u => u.status === 'done' || u.status === 'broken';

  // 1 = á verkstæði · 2 = afhending og greiðsla · 3 = afhent
  function skref(jobs) {
    if (jobs.some(j => j.status === 'received' || j.status === 'inprogress' || !j.status)) return 1;
    if (jobs.some(j => j.status === 'ready')) return 2;
    return 3;
  }
  function midiLengd() {
    let v = null;
    try { v = +(window.AppSettings && AppSettings.path && AppSettings.path('prentun.midi_lengd_mm')); } catch (_) {}
    return LENGDIR.indexOf(v) >= 0 ? v : 70;
  }

  // ── ástand ──────────────────────────────────────────────────────────────
  const S = {
    id: null,            // verk sem var opnað (job.id)
    opid: null,          // tæki sem er opið (verklidur.id)
    sala: null, salaNum: '', salaSott: 0, salaVilla: '',
    prenta: false, prentaBreyta: false, simi: null,
    meira: null,         // ⋯ opið á tæki
    rnr: null,           // raðnr. í breytingu (verklidur.id)
    thjVinnur: null,     // hleðsla ⇄ yfirferð í vistun (verklidur.id)
    valin: new Set(),    // hökuð tæki (verklidur.id) — hópaðgerðirnar efst í Tækjunum (17.11.2026)
    vinnur: false,       // rofi / hópaðgerð / eyðing í vistun — takkarnir óvirkir á meðan
    bidTeikn: false
  };

  // ── hleðsla ⇄ yfirferð (Agnar 03.11.2026: „of erfitt að breyta milli hleðslu og yfirferðar") ──
  // Áður: ⋯ › Breyta tegund / þjónustu › 30 þjónustur í lista › Vista — og það breytti AÐEINS tækinu;
  // sölulínan (verðið) stóð, svo yfirferð var rukkuð sem hleðsla. Þjónustu-vörurnar eru sóttar einu sinni.
  // 17.11.2026: pörunin tæki ↔ vara ↔ sölulína er í 518 (ThjSkipti) — ein heimild, sú sama og afhendingin (121) notar.
  // Hér var áður parað eftir HEITI („… hleðsla" ⇄ „… yfirferð"). Það fann hvorki „Léttvatnstæki 6L. yfirferð" á móti
  // „Léttvatnstækis 6L. hleðsla" (26 af 56 tækjum á verkstæði þann dag) né „CO₂ 5 kg. yfirferd" (án ð): rofann
  // vantaði eða hann sagði „Fann ekki". Nú parað eftir tegund + stærð + þjónustu.
  const TH = () => window.ThjSkipti || null;
  const pricing = () => window.PickupCheckout?.pricing;
  const partTotal = p => {
    const l = { qty: +p.qty || 1, unit_price_ex_vat: p.verd_an_vsk, vsk_pct: p.vsk_prosenta, discount_pct: p.discount_pct };
    return pricing()?.linuTot(l) ?? l.qty * (+l.unit_price_ex_vat || 0) * (1 + (l.vsk_pct ?? 24) / 100);
  };
  const afslHtml = (key, attrs, d, name) =>
    VoruLina.pct(d, 'type="number" min="0" max="100" step="0.01" data-k="' + key + '" ' + attrs + ' aria-label="Afsláttur á ' + esc(name) + '"');
  const thjLysa = u => { const T = TH(); return T ? T.lysaTaeki(u) : { fl: '', st: '', teg: '' }; };
  const thjAf = u => thjLysa(u).teg;   // 'hleðsla' | 'yfirferð' | ''
  const mVsk = p => (+p.verd_an_vsk || 0) * (1 + (p.vsk_prosenta == null ? 24 : +p.vsk_prosenta) / 100);
  let disposePhone = null;
  let host = null, rot = null, _notaT = null, _framhja = null, _tegundFraVsp = false;   // _framhja: verk sem var beðið um í eldri glugga

  // ── stíll (úr Verkspjald.dc.html, Brunastál) ─────────────────────────────
  const METAL = 'linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)';
  const SILFUR = 'linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)';
  const SVART = 'linear-gradient(180deg,#3d4048 0%,#1c1e23 100%)';
  const GRAENN = 'linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%)';
  const RAUDUR = 'linear-gradient(145deg,#0d0102 0%,#380506 20%,#6c0d10 43%,#971515 53%,#420607 74%,#100102 100%)';
  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  const CSS = `
:host{all:initial}
*{box-sizing:border-box}
.ov{position:fixed;inset:0;z-index:${Z};background:rgba(8,10,14,.62);overflow:auto;padding:24px 16px;font-family:"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif;color:#11141c;font-size:13px;-webkit-font-smoothing:antialiased}
.vsp{max-width:1180px;margin:0 auto;background:#fff;border:1px solid #000;border-radius:14px;box-shadow:0 40px 80px -24px rgba(0,0,0,.75),0 2px 6px rgba(0,0,0,.3);overflow:visible}
button{font-family:inherit;cursor:pointer}
input,textarea{font-family:inherit}
.mono{font-family:${MONO}}
.haus{position:relative;background:${METAL};border-bottom:1px solid #000;border-radius:13px 13px 0 0;padding:16px 22px 14px 24px;display:flex;align-items:center;gap:16px;color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.1)}
.hnod{position:absolute;width:7px;height:7px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#f4f6f8 0%,#aab1bb 40%,#3b3f46 100%);box-shadow:0 1px 1px rgba(0,0,0,.7)}
.merkid{width:52px;height:52px;flex:none;border-radius:10px;border:1px solid rgba(255,255,255,.14);display:flex;align-items:center;justify-content:center;box-shadow:inset 0 1px 0 rgba(255,255,255,.16);background:${SVART}}
.merkid.m2{background:${GRAENN}}.merkid.m3{background:${RAUDUR}}
.kicker{font-family:${MONO};font-size:10.5px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#c9d0db}
.nafn{font-family:"Playfair Display",Georgia,serif;font-size:28px;font-weight:800;letter-spacing:-.01em;line-height:1.05;text-shadow:0 1px 0 rgba(0,0,0,.6);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.undir{font-family:${MONO};font-size:12px;color:#e3e8ef;margin-top:5px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.undir .d{color:#aeb6c3}
.grow{flex:1;min-width:0}
.plata{display:inline-flex;align-items:center;gap:6px;height:22px;padding:0 8px;border-radius:3px;border:1px solid rgba(20,24,34,.12);background:${SILFUR};box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.12);font-family:${MONO};font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#1f2530;white-space:nowrap}
.plata i{width:6px;height:6px;border-radius:50%;display:inline-block;background:#6b7483}
.plata.ok i{background:#1f9d57}.plata.gull i{background:#c98a14}.plata.rautt i{background:#c0392b}
.silfur{height:40px;padding:0 14px;border-radius:9px;border:1px solid rgba(20,24,34,.16);background:${SILFUR};box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14);display:inline-flex;align-items:center;justify-content:center;gap:7px;font-weight:600;font-size:13px;color:#1f2530;white-space:nowrap}
.silfur.lok{width:40px;padding:0}
.silfur:hover,.vbtn:hover,.fljot:hover{filter:brightness(.97)}
.pwrap{position:relative}
.pmenu{position:absolute;right:0;top:48px;width:330px;z-index:5;background:#fff;border:1px solid #000;border-radius:12px;box-shadow:0 22px 44px -12px rgba(0,0,0,.7);overflow:hidden;color:#11141c}
.pm-i{display:flex;align-items:center;gap:11px;width:100%;min-height:54px;padding:8px 14px;border:0;border-bottom:1px solid rgba(20,24,34,.08);background:#fff;text-align:left;color:#11141c}
.pm-i:hover{background:#f3f5f8}
.pm-i:disabled{opacity:.45;cursor:default}
.pm-i .t{font-weight:700;font-size:13.5px}.pm-i .u{font-family:${MONO};font-size:11px;color:#4a5363;margin-top:2px}
.pm-i .tala{margin-left:auto}
.pm-f{display:flex;align-items:center;gap:8px;padding:9px 14px;background:#e2e6ec;font-family:${MONO};font-size:11.5px;color:#2b313c;flex-wrap:wrap}
.pm-f .bt{margin-left:auto;height:28px;padding:0 10px;border-radius:7px;border:1px solid rgba(20,24,34,.16);background:${SILFUR};font-size:12px;font-weight:600;color:#1f2530}
.seg{display:inline-flex;gap:3px}
.seg button{height:32px;min-width:44px;padding:0 9px;border-radius:7px;border:1px solid rgba(20,24,34,.16);background:${SILFUR};font:700 12px ${MONO};color:#2b313c}
.seg button.val{background:${SVART};border-color:#000;color:#fff}
.fb{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));background:${SILFUR};border-bottom:1px solid rgba(20,24,34,.2)}
.fbs{position:relative;display:flex;align-items:center;gap:10px;padding:10px 20px 11px;color:#4a5363;min-width:0}
.fbs+.fbs{border-left:1px solid rgba(20,24,34,.12)}
.fbs .n{width:24px;height:24px;flex:none;border-radius:50%;border:1.5px solid #8f98a6;background:#fff;display:flex;align-items:center;justify-content:center;font:700 11px ${MONO};color:#2b313c}
.fbs .t{font-weight:700;font-size:13px}.fbs .u{font-family:${MONO};font-size:11px;margin-top:1px;color:#4a5363;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fbs.nu{background:#fff;color:#11141c}.fbs.nu .u{color:#2b313c}
.fbs.nu::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:3px;background:#b42318}
.fbs.nu .n{background:${SVART};border-color:#000;color:#fff}
.fbs.lok{color:#1f2530}.fbs.lok .n{background:${GRAENN};border-color:#03200f;color:#fff}
.stal{background:#e2e6ec;background-image:repeating-linear-gradient(108deg,rgba(255,255,255,.34) 0 1px,transparent 1px 4px),linear-gradient(180deg,#e8ebf0 0%,#dce1e8 100%);padding:12px;display:grid;grid-template-columns:minmax(0,1fr) 372px;gap:12px;align-items:start;border-radius:0 0 13px 13px}
.dalkur{display:flex;flex-direction:column;gap:10px;min-width:0}
.hopur{background:#fff;border:1px solid rgba(20,24,34,.14);border-radius:12px;box-shadow:0 1px 2px rgba(0,0,0,.08),0 6px 16px -10px rgba(0,0,0,.25);padding:10px 12px 12px}
.merki{font-family:${MONO};font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#2b313c;display:flex;align-items:center;gap:7px;margin:0 0 8px}
.merki .fj{margin-left:auto;letter-spacing:.04em;text-transform:none;font-weight:500;color:#4a5363}
.lina{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) minmax(0,1fr);gap:8px}
.lbl{font-family:${MONO};font-size:10.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#4a5363;margin:0 0 4px;display:block}
.reitur{height:40px;border-radius:8px;border:1px solid rgba(20,24,34,.16);background:#f6f7f9;box-shadow:inset 0 1px 2px rgba(20,24,34,.08);padding:0 12px;font-size:13.5px;color:#11141c;width:100%;outline:none}
.reitur:focus{border-color:#1f2530;background:#fff}
.reitur[readonly]{background:#eef0f3;color:#2b313c}
.reitur.mono{font-family:${MONO};font-size:13px}
.vk{position:relative;border:1px solid rgba(20,24,34,.14);border-radius:10px;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.08);overflow:hidden;margin-bottom:8px}
.vk::before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--teg,#8a93a3)}
.vk-h{display:flex;align-items:center;gap:10px;width:100%;min-height:46px;padding:6px 12px 6px 16px;border:0;background:transparent;text-align:left;color:#11141c}
.vk-h .nm{font-weight:700;font-size:14px}.vk-h .id{font-family:${MONO};font-size:11.5px;color:#4a5363;margin-top:1px}
.vk-h .sv{font-size:12px;color:#4a5363;margin-top:1px}
.vk-h .chev{color:#4a5363;margin-left:6px}
.vk-r{display:flex;align-items:center;flex-wrap:wrap;gap:4px 8px;padding-left:12px}
.vk-r .vk-h{flex:1 1 190px;width:auto;min-width:0;padding-left:4px}
.vk-r .vk-h.st{flex:none;padding:6px 12px 6px 0}
.val{flex:none;width:24px;height:24px;border-radius:6px;border:1.5px solid rgba(20,24,34,.38);background:#fff;box-shadow:inset 0 1px 2px rgba(0,0,0,.12);display:inline-flex;align-items:center;justify-content:center;color:transparent;padding:0}
.val[aria-checked="true"]{background:${SVART};border-color:#000;color:#fff}
.val[aria-checked="mixed"]{background:#c9d0db;border-color:rgba(20,24,34,.38)}
.val svg{width:14px;height:14px}
.seg{display:inline-flex;flex:none;gap:2px;padding:3px;border-radius:9px;border:1px solid rgba(20,24,34,.16);background:#eef1f5;box-shadow:inset 0 1px 2px rgba(0,0,0,.08)}
.seg button{height:30px;padding:0 11px;border-radius:7px;border:1px solid transparent;background:transparent;font-size:12.5px;font-weight:600;color:#1f2530;white-space:nowrap}
.seg button.on{background:${SVART};border-color:#000;color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 1px 2px rgba(0,0,0,.3)}
.seg button.ony.on{background:#fff0ed;border-color:#fca5a5;color:#c0341d;box-shadow:none}
.seg button:disabled,.hbar .vbtn:disabled{opacity:.38;pointer-events:none}
.hbar{display:flex;align-items:center;flex-wrap:wrap;gap:6px 8px;margin:0 0 8px;padding:6px 8px 6px 12px;border-radius:9px;border:1px solid rgba(20,24,34,.12);background:#f3f5f8}
.hbar .hfj{font-family:${MONO};font-size:11.5px;color:#4a5363;min-width:64px}
.hbar .vbtn.sm{align-self:center}
.hbar .vbtn.eyd{color:#b42318}
/* Þröngur Tækja-dálkur (sími, eða tveggja dálka spjald á 980 px síma): heiti + ör á einni línu, rofinn í fullri breidd undir.
   Gámafyrirspurn, ekki @media — sími Agnars teiknar síðuna í tölvubreidd, svo skjábreiddin segir ekki hvað dálkurinn er breiður. */
.hopur{container-type:inline-size}
@container (max-width:600px){
.vk-r .vk-h.st{order:2;padding-right:10px}.vk-r .vk-h.st .plata{display:none}
.vk-r .seg{order:3;flex:1 1 100%;margin:0 12px 8px 0}.vk-r .seg button{flex:1;height:36px}
.hbar .grow{display:none}.hbar .hfj{flex:1 1 auto}.hbar [data-a="nytt-taeki"]{order:1}.hbar .seg{order:2;flex:1 1 auto}.hbar .seg button{flex:1;height:34px}.hbar .eyd{order:3}
}
.vk-b{padding:0 12px 10px 16px;display:flex;flex-direction:column;gap:6px;border-top:1px solid rgba(20,24,34,.08)}
.vk-act{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 40px;gap:6px;padding-top:8px}
.vbtn{height:36px;border-radius:9px;border:1px solid rgba(20,24,34,.16);background:${SILFUR};box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14);display:inline-flex;align-items:center;justify-content:center;gap:7px;font-size:13px;font-weight:600;color:#1f2530;padding:0 10px}
.vbtn.ok{background:${GRAENN};border-color:#021a0b;color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.18)}
.vbtn.nyt{background:${SVART};border-color:#000;color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.14)}
.vbtn.sm{height:34px;font-size:12.5px;align-self:flex-start}
.vk-nota{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px;align-items:stretch}
.vk-nota.ein{grid-template-columns:minmax(0,1fr)}
.vk-nota .textar{min-height:34px;height:34px;padding:7px 10px;line-height:1.4}
.vk-nota .vbtn.sm{align-self:stretch;white-space:nowrap}
.thj{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px}
.thj .v{font-family:${MONO};font-size:11px;font-weight:600;opacity:.75}
.meira{display:flex;flex-direction:column;border:1px solid rgba(20,24,34,.16);border-radius:9px;overflow:hidden}
.meira button{height:36px;border:0;border-bottom:1px solid rgba(20,24,34,.08);background:#fff;text-align:left;padding:0 12px;font-size:13px;font-weight:600;color:#1f2530}
.meira button:last-child{border-bottom:0}.meira button.eyda{color:#b42318}
.meira button:hover{background:#f3f5f8}
.vk-l{width:100%;border-collapse:collapse}
.vk-l td{padding:7px 0;border-bottom:1px dashed rgba(20,24,34,.15);font-size:13px;vertical-align:middle}
.vk-l .k{text-align:right;font-family:${MONO};font-size:12.5px;font-weight:700;white-space:nowrap;padding-left:8px}
.vk-l .q{font-family:${MONO};font-size:11.5px;color:#4a5363;margin-left:6px}
.fjarl{width:28px;height:28px;border-radius:6px;border:1px solid transparent;background:transparent;color:#4a5363;display:inline-flex;align-items:center;justify-content:center;margin-left:4px}
.fjarl:hover{border-color:rgba(20,24,34,.16);color:#b42318}
.rnr{display:flex;gap:6px;align-items:center}
.tomt{font-size:12.5px;color:#4a5363;padding:2px 0}
.textar{width:100%;min-height:48px;border-radius:8px;border:1px solid rgba(20,24,34,.16);background:#f6f7f9;box-shadow:inset 0 1px 2px rgba(20,24,34,.08);padding:9px 12px;font-size:13px;line-height:1.5;resize:vertical;outline:none;color:#11141c}
.textar:focus{border-color:#1f2530;background:#fff}
.annad{font-size:12.5px;color:#2b313c;margin-top:6px;white-space:pre-wrap}
.annad b{font-family:${MONO};font-size:11px}
.spjald{background:#fff;border:1px solid #000;border-radius:12px;overflow:hidden;box-shadow:0 1px 2px rgba(0,0,0,.12),0 10px 24px -14px rgba(0,0,0,.45)}
.shaus{position:relative;height:46px;padding:5px 16px 5px 20px;background:${METAL};border-bottom:1px solid #000;display:flex;align-items:center;gap:10px;color:#fff;font-weight:600;font-size:15px;text-shadow:0 1px 0 rgba(0,0,0,.6)}
.shaus .hnod{width:6px;height:6px;top:20px}
.sinni{padding:14px;display:flex;flex-direction:column;gap:12px}
.stort{font-family:"Playfair Display",Georgia,serif;font-size:30px;font-weight:800;line-height:1}
.sbar{display:flex;gap:4px}.sbar span{flex:1;height:8px;border-radius:2px;background:#cfd5de}
.sbar span.ok{background:linear-gradient(180deg,#16783f,#0e5a2e)}.sbar span.nyt{background:#4a5363}
.stada-l{display:flex;align-items:center;gap:8px;font-size:13px;padding:6px 0;border-bottom:1px dashed rgba(20,24,34,.15)}
.stada-l:last-child{border-bottom:0}.stada-l .id{font-family:${MONO};font-size:11.5px;color:#4a5363}
.samtals{position:relative;margin:0 -14px;padding:10px 16px 12px 20px;background:${METAL};display:flex;align-items:baseline;justify-content:space-between;color:#fff}
.samtals .l{font-family:${MONO};font-size:11px;font-weight:700;letter-spacing:.16em;color:#c9d0db;text-transform:uppercase}
.samtals .t{font-family:"Playfair Display",Georgia,serif;font-size:34px;font-weight:800;letter-spacing:-.01em}
.samtals .t small{font-family:"IBM Plex Sans",sans-serif;font-size:15px;font-weight:700;margin-left:4px}
.klara{width:100%;min-height:52px;border-radius:10px;border:1px solid #021a0b;background:${GRAENN};box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 3px 10px rgba(6,51,26,.45);color:#fff;font-size:15px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:10px;text-shadow:0 1px 0 rgba(0,0,0,.5)}
.klara.rautt{background:${RAUDUR};border-color:#2a0304;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 3px 10px rgba(80,8,8,.4)}
.klara:disabled{opacity:.42;cursor:default;box-shadow:none}
.skyr{font-size:12px;color:#2b313c;line-height:1.45;text-align:center}
.tvo{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.haetta{height:36px;border:0;background:transparent;color:#2b313c;font-size:13px;font-weight:600;text-decoration:underline;text-underline-offset:3px}
.summa{display:flex;justify-content:space-between;font-family:${MONO};font-size:12px;color:#2b313c;padding:2px 0}
.summa.afsl{color:#b42318;align-items:center;--vl-aw:44px;--vl-vh:24px;--vl-vf:12px}.summa .vl-par span{padding:0}@media (pointer:coarse),(max-width:760px){.summa.afsl{--vl-aw:62px;--vl-vh:44px;--vl-vf:16px}}
.summa span:last-child{white-space:nowrap;padding-left:10px}
.villa{font-size:12.5px;color:#b42318}
@media (max-width:920px){.stal{grid-template-columns:minmax(0,1fr)}.ov{padding:0}.vsp{border-radius:0;min-height:100%}.haus{border-radius:0}.lina{grid-template-columns:1fr}.fbs .u{display:none}.nafn{font-size:22px}}
@media (max-width:600px){.haus{flex-wrap:wrap;gap:10px;padding:14px 14px 12px}.merkid{width:44px;height:44px}.haus .grow{flex:1 1 calc(100% - 60px)}.nafn{white-space:normal}.haus>.plata{margin-left:auto}.fbs{padding:9px 10px;gap:6px}.fbs .t{font-size:12px}.stal{padding:10px}.pmenu{right:-50px;width:min(330px,calc(100vw - 20px))}}
.ov{font-size:14px}.vsp{border-color:#8392a4;background:#f1f4f7}
.haus{background:#172435;border-bottom-color:#172435;box-shadow:none}
.haus .hnod,.haus .merkid{display:none}.haus .kicker{letter-spacing:normal;text-transform:none;font:800 21px system-ui,sans-serif;color:#fff}
.haus .nafn{font:700 15px system-ui,sans-serif;text-shadow:none;color:#e2e8f0}
.haus .silfur{background:#243449;color:white;border-color:#8291a2;box-shadow:none;min-height:44px}
.haus .silfur.lok{width:44px}.haus .undir{gap:5px}
.stal{background:#f1f4f7;grid-template-columns:minmax(0,1fr) minmax(275px,31%);gap:14px;padding:14px}
.hopur,.spjald{box-shadow:none;border-color:#c6d1dd}
.vsp-fold{padding:0}.vsp-fold summary{cursor:pointer;font-weight:750;list-style-position:inside;padding:11px 12px;min-height:44px}
.vsp-fold .inn{padding:0 12px 12px}.vsp-fold .fj{font-weight:400;color:#4c5b6d;font-size:12px;margin-left:8px}
.vk::before{display:none}.vk-r{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:6px;padding:8px}
.vk-r .vk-h{width:100%;padding:0;min-height:48px}.vk-r .vk-h.st{padding:0;gap:4px}
.vk-r .seg{grid-column:1/-1;grid-row:2;justify-self:stretch;display:flex;margin:0;background:#f1f4f7;box-shadow:none}
.vk-r .seg button{flex:1;white-space:normal;min-height:42px;height:auto;color:#182537;background:#fff;border-color:#c1cdd8}
.vk-r .seg button.on{background:#e2f3e6;color:#153d23;border-color:#80a98b;box-shadow:none}
.vk-r .seg button.ony.on{background:#fff0ed;color:#9e3325;border-color:#efa49b}
.vk-h .tmynd{width:41px;height:48px;object-fit:contain;flex:none;border-radius:6px;background:#f4f6f8}
.vk-r .vk-kg{order:4;flex:1 1 100%;grid-column:1/-1;display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px;font-size:13px;color:#4c5b6d}
.vk-kg label{display:flex;align-items:center;gap:8px;font-weight:650;color:#182537}
.vk-kg input{width:96px;height:46px;border:1px solid #7d8896;border-radius:8px;padding:0 10px;text-align:right;font:750 17px system-ui,sans-serif;background:#fff;color:#182233}
.vk-kg.vantar{color:#7a4a08;font-weight:650}.vk-kg.vantar input{border-color:#a66913;background:#fff2d5}.vk-kg input::placeholder{color:#7a4a08;opacity:1;font-size:15px}
.vk-b .vk-act{display:flex;justify-content:flex-end}
.vk-b .vk-nota{display:grid;grid-template-columns:1fr;gap:8px}
.vk-b .vk-nota [data-a=hluti]{min-height:44px;width:100%;justify-content:center;background:#fff;border:1px solid #aa4815;color:#8a350c;box-shadow:none;font-weight:750}
.vk-b .textar{min-height:43px}
.vsp-skipta .klara{background:#a43c08;color:#fff;border-color:#a43c08;min-height:44px;box-shadow:none}
.vsp-skipta .klara:disabled{background:#e3e9ef;color:#4d5c6c;border-color:#c7d2dd;opacity:1;filter:none}
.vsp-skipta .shaus{background:#172435;color:#fff}
.vsp-skipta .skyr{text-align:left;color:#4c5b6d}
@media(max-width:920px){.stal{grid-template-columns:minmax(0,1fr)}}
.ov[data-phone]{padding:0}
.ov[data-phone] .vsp{border:0;border-radius:0;min-height:100%}
.ov[data-phone] .stal{grid-template-columns:minmax(0,1fr);padding:10px;gap:10px}
.ov[data-phone] .haus{padding:10px;gap:6px;flex-wrap:nowrap;border-radius:0}
.ov[data-phone] .haus>.plata{display:none}
.ov[data-phone] .haus .silfur{padding:0 8px}
.ov[data-phone] .fb{display:none}
.ov[data-phone] .lina{grid-template-columns:minmax(0,1fr)}
.ov[data-phone] .pwrap .pmenu{right:-44px;max-width:calc(100vw - 24px)}
.ov[data-phone] .vsp-skipta .stada-l,.ov[data-phone] .vsp-skipta .sbar{display:none}
.ov[data-phone] .val{min-width:34px;height:34px}
.ov[data-phone] .vsp-skipta .sinni{padding-bottom:max(12px,env(safe-area-inset-bottom))}
/* 17.12.2026 (Agnar: einfalda Verkspjald í síma): einn dálkur — haus með verknúmeri og stöðu, tækin strax á eftir, samantekt neðst,
   „Senda í afgreiðslu" í fastri rönd neðst. Gerð með röð (order), ekki með annarri teikningu, svo tölvan er óbreytt. */
.ph,.vsp-bar{display:none}
.ov[data-phone] .vsp{display:flex;flex-direction:column}
.ov[data-phone] .stal{flex:1 1 auto;display:flex;flex-direction:column;align-items:stretch;gap:10px;grid-template-columns:none}
.ov[data-phone] .dalkur{display:contents}
.ov[data-phone] .stal [data-fold=vidsk]{order:1}
.ov[data-phone] .stal .hopur:not(.vsp-fold){order:2}
.ov[data-phone] .stal [data-fold=nota]{order:3}
.ov[data-phone] .stal .spjald{order:4}
.ov[data-phone] .stal .haetta{order:5}
.ov[data-phone] .haus .grow{display:none}
.ov[data-phone] .ph{display:block;flex:1 1 auto;min-width:0}
.ph-r{display:flex;align-items:center;flex-wrap:wrap;gap:4px 8px}
.ph-num{font:800 18px/1.2 ${MONO};color:#fff}
.ph-nafn{font:600 14px/1.25 system-ui,sans-serif;color:#e2e8f0;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ov[data-phone] .vsp-skipta .klara,.ov[data-phone] .vsp-skipta .skyr{display:none}
.ov[data-phone] .vsp-bar{display:flex;align-items:center;gap:10px;position:sticky;bottom:0;z-index:4;background:#fff;border-top:1px solid #8392a4;box-shadow:0 -8px 16px -12px rgba(0,0,0,.55);padding:10px 12px max(10px,env(safe-area-inset-bottom))}
/* snertifletir ≥ 44 px á síma: hakið fær stærra smellsvæði án þess að stækka, takkar og rofar fylla 44 */
.ov[data-phone] .val{position:relative}
.ov[data-phone] .val::after{content:"";position:absolute;inset:-5px}
.ov[data-phone] .hbar .vbtn.sm{min-height:44px}
.ov[data-phone] .vk-r .vk-h.st{min-width:44px;justify-content:center}
.ov[data-phone] .vk-r .seg button{min-height:44px}
.ov[data-phone] .haus .silfur.lok{flex:none}
.ov[data-phone] .haetta{height:44px}
.vsp-bar .bar-t{flex:1 1 auto;min-width:0;line-height:1.25}
.vsp-bar .bar-t b{display:block;font-size:14px;color:#142132}
.vsp-bar .bar-t span{font-size:12px;color:#4c5b6d}
.vsp-bar .klara{flex:0 0 auto;width:auto;min-width:150px;min-height:48px;padding:0 14px;font-size:15px;white-space:nowrap;background:#a43c08;color:#fff;border-color:#a43c08;box-shadow:none;text-shadow:none}
.vsp-bar .klara:disabled{background:#e3e9ef;color:#4d5c6c;border-color:#c7d2dd;opacity:1;filter:none}
/* 18.12.2026 (óháð yfirferð á cd847ed2, mælt í 360–412 px): enginn texti undir 12 px í Verkspjaldi í síma og „Fleiri aðgerðir"
   fær 44 px snertiflöt (var 36×40). Aðeins síminn — tölvan er óbreytt. */
.ov[data-phone] .kicker,.ov[data-phone] .plata,.ov[data-phone] .pm-i .u,.ov[data-phone] .pm-f,.ov[data-phone] .fbs .u,
.ov[data-phone] .merki,.ov[data-phone] .lbl,.ov[data-phone] .vk-h .id,.ov[data-phone] .hbar .hfj,.ov[data-phone] .thj .v,
.ov[data-phone] .vk-l .q,.ov[data-phone] .annad b,.ov[data-phone] .stada-l .id,.ov[data-phone] .samtals .l,
.ov[data-phone] .tafla .vu{font-size:12px}
.ov[data-phone] .vk-act .vbtn{min-width:44px;min-height:44px}
/* seinni mæling sama dag: töfluhausar og Tækjasögu-flögur (460, .tsg-f) voru enn undir 12 px; flagan fær stærra smellsvæði með ::after eins og hakið */
.ov[data-phone] .tafla th{font-size:12px}
.ov[data-phone] .tsg-f{font-size:12px;position:relative}
.ov[data-phone] .tsg-f::after{content:"";position:absolute;inset:-10px -4px}
`;

  // ── tákn (inline stroke-SVG, Miðakerfi) ─────────────────────────────────
  const I = {
    lykill: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/></svg>',
    kassi: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',
    las: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    prent: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V3h12v6"/><rect x="6" y="14" width="12" height="7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/></svg>',
    nidur: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
    upp: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>',
    x: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    xs: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    hak: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
    meira: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    plus: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    mida: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
    kvittun: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 2v20l3-2 3 2 3-2 3 2 3-2 1 1V2l-1 1-3-2-3 2-3-2-3 2-3-2z"/><path d="M8 7h8M8 11h8M8 15h5"/></svg>',
    afram: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
  };
  const hnod2 = '<span class="hnod" style="left:7px"></span><span class="hnod" style="right:7px"></span>';
  const hnod = '<span class="hnod" style="left:7px;top:7px"></span><span class="hnod" style="right:7px;top:7px"></span><span class="hnod" style="left:7px;bottom:7px"></span><span class="hnod" style="right:7px;bottom:7px"></span>';

  // ── gögn: salan (aðeins lesin) ───────────────────────────────────────────
  async function saekjaSolu(num, afl) {
    if (!num || !window.DB || !DB.sb) return;
    if (!afl && S.salaNum === num && S.sala && Date.now() - S.salaSott < 15000) return;
    S.salaNum = num;
    try {
      const r = await DB.sb.from('solur').select('id,num,status,greitt_med,paid_at,afslattur,samtals,upphaed_an_vsk,vsk_upphaed,customer_nafn,customer_kt,customer_id,linur,is_credit,invoiced_at,krafa_sent_at,krafa_sendir_at,dk_invoice_id,updated_at').eq('num', num).maybeSingle();
      if (S.salaNum !== num) return;
      S.sala = (r && r.data) || null;
      S.salaVilla = r && r.error ? (r.error.message || 'villa') : '';
      S.salaSott = Date.now();
    } catch (e) { S.salaVilla = String(e && e.message || e); }
    teiknaSidar();
  }
  // Magn sem er slegið inn en ekki komið á þjóninn: { num, job, id, m: Map(sæti → { q, desc }) }. Teikning á meðan má ekki sýna gamla töluna.
  let _magnBid = null, _spurt = false;
  const _magnRod = [];   // bunkar sem bíða eða eru í vistun, elsti fyrst
  const opin = l => { const P = pricing(); return P ? P.opnaVerðlínu(l) : l; };
  // Heiti línanna í röð. Teikningin ber sporið; hafi línu verið eytt eða bætt við í öðrum glugga má sætið ekki ráða hvaða lína breytist.
  const LEIGA = / · (\d+) tæki × (\d+) dag(?:ur|ar)(?= · −|$)/;
  const spor = linur => JSON.stringify((linur || []).map(l => String(opin(l).desc || '').replace(LEIGA, '')));
  const sporSkjas = () => rot.querySelector('.linur-b')?.dataset.spor;
  function linurMedMagni() {
    const l = (S.sala && Array.isArray(S.sala.linur)) ? S.sala.linur : [];
    return l.map((r, i) => [..._magnRod, _magnBid].reduce((ut, b) => {
      const x = b && b.num === S.salaNum && b.m.get(i);
      return x && x.desc === String(opin(r).desc || '') ? { ...ut, qty: x.q } : ut;
    }, r));
  }
  function linurSolu() {
    const l = linurMedMagni();
    const P = pricing();
    return l.map(row => {
      const x = P ? P.opnaVerðlínu(row) : row;
      const q = +x.qty || 0, v = +x.unit_price_ex_vat || 0, vsk = x.vsk_pct ?? 24;
      const d = P ? P.afslPct(x.discount_pct) : (+x.discount_pct || 0);
      return { desc: String(x.desc || ''), q, d, mVsk: v * (1 + vsk / 100),
        samt: P ? P.linuTot(x) : v * q * (1 + vsk / 100) * (1 - d / 100) };
    });
  }

  // ── teikning ─────────────────────────────────────────────────────────────
  function tryggjaHost() {
    if (host && host.isConnected) return rot;
    if (!document.getElementById('_vsp-font')) {
      const lf = document.createElement('link');
      lf.id = '_vsp-font'; lf.rel = 'stylesheet';
      lf.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&family=Playfair+Display:wght@700;800&display=swap';
      (document.head || document.documentElement).appendChild(lf);
    }
    host = document.createElement('div');
    host.id = 'vsp-host';
    if (!document.getElementById('vsp-app-chrome')) {
      const css = document.createElement('style');
      css.id = 'vsp-app-chrome';
      css.textContent = 'body.vsp-open :is(#_mnav_btn,#_mobnav_btn,#_slokk_hamb,#_app-hdr,#_app-nav){visibility:hidden!important}';
      document.head.append(css);
    }
    document.body.appendChild(host);
    rot = host.attachShadow({ mode: 'open' });
    rot.innerHTML = '<style>' + CSS + VoruLina.css + '</style><div class="ov"><div class="vsp" role="dialog" aria-modal="true" aria-label="Verkspjald"></div></div>';
    rot.addEventListener('click', onClick);
    rot.addEventListener('change', onChange);
    rot.addEventListener('input', onInput);
    rot.addEventListener('focusout', onFocusOut);
    const ov = rot.querySelector('.ov');
    let nidri = false;
    ov.addEventListener('mousedown', e => { nidri = e.target === ov; });
    ov.addEventListener('mouseup', e => { if (nidri && e.target === ov) loka(); nidri = false; });
    return rot;
  }
  const erAdSkrifa = () => { const a = rot && rot.activeElement; return !!(a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && a.type !== 'checkbox'))); };

  function teiknaSidar() {
    if (!S.id || !rot) return;
    if (erAdSkrifa()) { S.bidTeikn = true; return; }   // Stöðugt viðmót: aldrei kippa reit undan þeim sem skrifar
    teikna();
  }

  function teikna() {
    const r = tryggjaHost();
    const job = window.DB && DB.getJob ? DB.getJob(S.id) : null;
    if (!job) { loka(); return; }
    const jobs = verkin(job), t = taekin(jobs), sk = skref(jobs), salaNum = salaNumAf(job);
    if (salaNum) saekjaSolu(salaNum);
    const s = S.sala && S.sala.num === salaNum ? S.sala : null;
    const ov = r.querySelector('.ov'), skrun = ov ? ov.scrollTop : 0;
    const folds = new Set([...r.querySelectorAll('details[data-fold][open]')].map(d => d.dataset.fold));
    // Fókusinn lifir endurteikninguna (skuggaróttin: document.activeElement er hýsillinn, svo Stodugt.vernda sér hann ekki).
    const fa = r.activeElement, fokus = fa && fa.dataset && fa.dataset.a ? { a: fa.dataset.a, u: fa.dataset.u, t: fa.dataset.t } : null;
    r.querySelector('.vsp').innerHTML = hausHtml(job, jobs, t, sk, s) + bandHtml(jobs, t, sk, s) +
      '<div class="stal"><div class="dalkur">' + vidskHtml(job, jobs, s) + taekiHtml(jobs, t, sk) + notaHtml(jobs) + '</div>' +
      '<div class="dalkur">' + (sk === 1 ? stadaHtml(jobs, t, s) : sk === 2 ? afhendingHtml(jobs, t, s) : greittHtml(jobs, s)) + '</div></div>' +
      (sk === 1 ? barHtml(t) : '');
    r.querySelectorAll('details[data-fold]').forEach(d => { d.open = folds.has(d.dataset.fold); });
    if (ov) ov.scrollTop = skrun;
    if (fokus) {
      const el = r.querySelector('[data-a="' + fokus.a + '"]' + (fokus.u ? '[data-u="' + fokus.u + '"]' : '') + (fokus.t ? '[data-t="' + fokus.t + '"]' : ''));
      if (el && !el.disabled && el !== r.activeElement) el.focus({ preventScroll: true });
    }
    host.style.display = '';
  }

  function hausHtml(job, jobs, t, sk, s) {
    const nm = ['Á verkstæði', 'Afhending', 'Afhent'][sk - 1];
    const plata = sk === 1 ? '<span class="plata gull"><i></i>Á verkstæði</span>' : sk === 2 ? '<span class="plata ok"><i></i>Tilbúið</span>' :
      (s && s.paid_at ? '<span class="plata ok"><i></i>Greitt</span>' : '<span class="plata"><i></i>Afhent</span>');
    const num = salaNumAf(job) || job.num || '';
    const numHtml = /^R-0+/.test(num) ? '<span class="d">' + esc(num.match(/^R-0+/)[0]) + '</span>' + esc(num.replace(/^R-0+/, '')) : esc(num);
    const kt = s && s.customer_kt && s.customer_kt !== '999999-9999' ? s.customer_kt : '';
    return '<div class="haus">' + hnod +
      '<div class="merkid' + (sk === 2 ? ' m2' : sk === 3 ? ' m3' : '') + '">' + (sk === 1 ? I.lykill : sk === 2 ? I.kassi : I.las) + '</div>' +
      '<div class="grow"><div class="kicker">Verkspjald · ' + nm + (nVerk(jobs) > 1 ? ' · ' + nVerk(jobs) + ' verk' : '') + '</div>' +
        '<div class="nafn">' + esc(job.customer || 'Viðskiptavinur') + '</div>' +
        '<div class="undir"><span>' + numHtml + '</span>' + (kt ? '<span class="d">·</span><span>kt. ' + esc(kt) + '</span>' : '') +
          (job.dropoff ? '<span class="d">·</span><span>móttekið ' + esc(dags(job.dropoff)) + '</span>' : '') + '</div></div>' +
      // Sími: verknúmer og staða í einni línu, nafn undir. Sama gagn og hér að ofan, aðeins annað snið.
      '<div class="ph"><div class="ph-r"><b class="ph-num">' + esc(jobs.length > 1 ? num + ' · ' + jobs.length + ' verk' : (job.num || num)) + '</b>' + plata + '</div>' +
        '<div class="ph-nafn">' + esc(job.customer || 'Viðskiptavinur') + '</div></div>' +
      plata +
      '<div class="pwrap"><button type="button" class="silfur" data-a="prenta" aria-haspopup="menu" aria-expanded="' + S.prenta + '">' + I.prent + ' Prenta ' + (S.prenta ? I.upp : I.nidur) + '</button>' +
        (S.prenta ? prentaHtml(job, t, s) : '') + '</div>' +
      '<button type="button" class="silfur lok" data-a="loka" aria-label="Loka" title="Loka">' + I.x + '</button></div>';
  }

  function prentaHtml(job, t, s) {
    const lengd = midiLengd(), simi = S.simi != null ? S.simi : (job.phone || '');
    const kvOk = !!(s && s.status === 'final');
    return '<div class="pmenu" role="menu">' +
      '<button type="button" class="pm-i" role="menuitem" data-a="midar"' + (t.length ? '' : ' disabled') + '>' + I.mida +
        '<span><span class="t">Miðar á tækin</span><span class="u" style="display:block">einn á hvert tæki · Brother ' + lengd + ' mm</span></span>' +
        '<span class="plata tala">' + t.length + '</span></button>' +
      '<button type="button" class="pm-i" role="menuitem" data-a="kvittun"' + (kvOk ? '' : ' disabled') + '>' + I.kvittun +
        '<span><span class="t">Kvittun</span><span class="u" style="display:block">' + (kvOk ? 'reikningur ' + esc(s.num) : 'verður til þegar salan er kláruð') + '</span></span></button>' +
      '<div class="pm-f">' + (S.prentaBreyta
        ? '<span>Lengd</span><span class="seg">' + LENGDIR.map(n => '<button type="button" data-a="lengd" data-n="' + n + '" class="' + (n === lengd ? 'val' : '') + '">' + n + '</button>').join('') + '</span>' +
          '<input class="reitur mono" style="height:32px;width:130px" data-k="simi" value="' + esc(simi) + '" placeholder="Sími á miða" aria-label="Sími á miða">' +
          '<button type="button" class="bt" data-a="prenta-breyta">Búið</button>'
        : '<span>Miðar: ' + lengd + ' mm · sími ' + esc(simi || '—') + '</span><button type="button" class="bt" data-a="prenta-breyta">Breyta</button>') +
      '</div></div>';
  }

  function bandHtml(jobs, t, sk, s) {
    const tilb = t.filter(x => kominn(x.u)).length;
    const st = [
      ['Á verkstæði', sk === 1 ? tilb + ' af ' + t.length + ' tilbúin' : 'Lokið · ' + t.length + ' tæki'],
      ['Afhending og greiðsla', sk < 2 ? 'næsta skref' : sk === 2 ? 'línur og greiðsla' : 'Afhent'],
      [s && s.paid_at ? 'Greitt' : 'Afhent', sk === 3 ? (s && s.paid_at ? 'greitt ' + dags(s.paid_at) : (s && s.status === 'final' ? 'krafa · ógreitt' : 'kvittun og miðar')) : 'kvittun og miðar']
    ];
    return '<div class="fb">' + st.map((x, i) => {
      const n = i + 1, kl = n < sk ? 'lok' : n === sk ? 'nu' : '';
      return '<div class="fbs ' + kl + '"><span class="n">' + (n < sk ? I.hak : n) + '</span><span style="min-width:0"><div class="t">' + esc(x[0]) + '</div><div class="u">' + esc(x[1]) + '</div></span></div>';
    }).join('') + '</div>';
  }

  function vidskHtml(job, jobs, s) {
    const kt = s ? (s.customer_kt || '') : '';
    return '<details class="hopur vsp-fold" data-fold="vidsk"><summary>Viðskiptavinur' + (job.phone ? '<span class="fj">' + esc(job.phone) + '</span>' : '') + '</summary>' +
      (nVerk(jobs) > 1 ? '<div class="tomt" style="padding:0 12px 6px">Nafn og sími breytast á öllum ' + nVerk(jobs) + ' verkunum.</div>' : '') +
      '<div class="lina inn">' +
        '<label><span class="lbl">Nafn</span><input class="reitur" data-k="nafn" value="' + esc(job.customer || '') + '" aria-label="Nafn"></label>' +
        '<label><span class="lbl">Kennitala</span><input class="reitur mono" value="' + esc(kt) + '" readonly title="Kennitalan er á sölunni — breytt í línunum (Afhending)" aria-label="Kennitala"></label>' +
        '<label><span class="lbl">Sími</span><input class="reitur mono" data-k="simi-verk" value="' + esc(job.phone || '') + '" placeholder="Sími" aria-label="Sími"></label>' +
      '</div></details>';
  }

  function taekiHtml(jobs, t, sk) {
    const fleiri = jobs.length > 1;
    /* Saga tækjanna (460) er sótt hér og teiknuð úr skyndiminni. Teikningin er
     * samstillt — hún byggir streng — svo sagan verður að vera komin ÁÐUR.
     * saekja() spyr aðeins um þau sem hafa ekki verið sótt og kallar á
     * endurteikningu EINU SINNI þegar svarið lendir; eftir það er hún í minni
     * og þetta kall gerir ekkert. */
    if (window.TaekiSaga) TaekiSaga.saekja(t.map(x => x.u), teikna);
    const kort = t.map(({ j, u }) => {
      const opid = S.opid === u.id, staða = u.status === 'done' ? ['ok', 'Tilbúið'] : u.status === 'broken' ? ['rautt', 'Ónýtt'] : ['', 'Móttekið'];
      const parts = Array.isArray(u.parts) ? u.parts : [];
      let b = '';
      if (opid) {
        b = '<div class="vk-b">' +
          '<div class="vk-act"><button type="button" class="vbtn" data-a="meira" data-u="' + u.id +
            '" aria-expanded="' + (S.meira === u.id) + '" aria-label="Fleiri aðgerðir" title="Fleiri aðgerðir">' + I.meira + '</button></div>' +
          (S.meira === u.id ? '<div class="meira" role="menu">' +
            '<button type="button" role="menuitem" data-a="mida-eitt" data-j="' + j.id + '" data-u="' + u.id + '">Prenta miða</button>' +
            '<button type="button" role="menuitem" data-a="rnr" data-u="' + u.id + '">Breyta raðnúmeri</button>' +
            (sk === 1 ? '<button type="button" role="menuitem" data-a="tegund" data-j="' + j.id + '" data-u="' + u.id + '">Breyta tegund / þjónustu</button>' : '') +
            (sk === 1 ? '<button type="button" role="menuitem" class="eyda" data-a="eyda" data-j="' + j.id + '" data-u="' + u.id + '">Eyða tæki</button>' : '') +
            '</div>' : '') +
          (sk === 1 && S.meira === u.id && thjAf(u) ? thjHtml(j, u) : '') +
          (S.rnr === u.id ? '<div class="rnr"><input class="reitur mono" data-k="rnr" data-u="' + u.id + '" value="' + esc(u.serial || '') + '" aria-label="Raðnúmer"><button type="button" class="vbtn ok" data-a="rnr-vista" data-j="' + j.id + '" data-u="' + u.id + '">Vista</button><button type="button" class="vbtn" data-a="rnr">Hætta við</button></div>' : '') +
          (u.service && u.service !== heitiTaekis(u) ? '<div class="tomt">' + esc(u.service) + '</div>' : '') +
          (parts.length ? '<div class="vk-l">' + parts.map((p, i) => {
            const d = pricing()?.afslPct(p.discount_pct) || 0, nafn = p.nafn || 'Varahlutur';
            const afsl = sk === 1 && pricing() ? afslHtml('hlut-afsl', 'data-j="' + j.id + '" data-u="' + u.id + '" data-i="' + i + '"', d, nafn) : (d ? '<span>' + d + ' %</span>' : '');
            return VoruLina.lina({ klasi: sk === 1 ? 'hluti' : 'les', desc: nafn, magn: +p.qty || 1, tot: kr(partTotal(p)),
              undir: '<span>' + kr((+p.verd_an_vsk || 0) * (1 + (p.vsk_prosenta ?? 24) / 100)) + '/stk' + (afsl ? ' ·' : '') + '</span>' + afsl,
              eyda: sk === 1 ? { attrs: 'data-a="hluti-x" data-j="' + j.id + '" data-u="' + u.id + '" data-i="' + i + '"', nafn } : null });
          }).join('') + '</div>' : (sk === 1 ? '' : '<div class="tomt">Engir varahlutir.</div>')) +
          // 05.11.2026 (Agnar: „þjappa útlitinu"): Varahlutur-takkinn og athugasemdin á EINNI línu; merkimiðinn lifir í placeholder + aria-label.
          // Athugasemd Á TÆKINU (verklidur.notes) — gamli tækjaglugginn hafði hana; hún má ekki hverfa sjónum.
          '<div class="vk-nota' + (sk === 1 ? '' : ' ein') + '">' +
            (sk === 1 ? '<button type="button" class="vbtn sm" data-a="hluti" data-j="' + j.id + '" data-u="' + u.id + '">' + I.plus + ' Bæta við vöru / þjónustu</button>' : '') +
            '<textarea class="textar" data-k="tnota" data-j="' + j.id + '" data-u="' + u.id + '" rows="1" placeholder="Athugasemd á tæki · t.d. skipti um ventil, þrýstiprófað" aria-label="Athugasemd á tæki">' + esc(u.notes || '') + '</textarea></div>' +
        '</div>';
      }
      // 17.11.2026 (Agnar: „mun auðveldara að breyta, bara svipað og í ársskoðun … velja nokkur eyða … og haka við hlaðið,
      // yfirfarið, ónýtt"): hak og rofi Á röðinni, án þess að opna tækið. Röðin er því ekki lengur einn takki: hak · heiti
      // (opnar) · rofi · staða (opnar). Eftir afhendingu (skref 3) er ekkert að breyta og röðin er eins og áður.
      const valid = S.valin.has(u.id);
      const mynd = window.VorurPicker?.imageForDevice(heitiTaekis(u));
      return '<div class="vk" style="--teg:' + tegLitur(u.type || u.service) + '"><div class="vk-r">' +
        (sk < 3 ? '<button type="button" class="val" role="checkbox" aria-checked="' + valid + '" data-a="velja" data-u="' + u.id + '" aria-label="Velja ' + esc(u.serial || 'tæki') + '" title="Velja tækið">' + I.hak + '</button>' : '') +
        '<button type="button" class="vk-h" data-a="opna" data-u="' + u.id + '" aria-expanded="' + opid + '">' +
          (mynd ? '<img class="tmynd" src="' + esc(mynd) + '" alt="">' : '') +
          '<span style="min-width:0"><div class="nm">' + esc(heitiTaekis(u) + magnAf(u)) + '</div><div class="id">' + esc(u.serial || '') + (fleiri ? ' · ' + esc(String(j.num).replace(/^.*-(V\d+)$/i, '$1')) : '') + (thjAf(u) ? ' · ' + thjAf(u) : '') + '</div>' +
            // Saga tækisins (460) — „nýtt 2024 · skoðað 2025 · hlaðið 2026".
            (window.TaekiSaga ? TaekiSaga.linaHtml(u) : '') + '</span>' +
          '<span class="grow"></span>' + (parts.length && !opid ? '<span class="plata">' + parts.length + ' hl.</span>' : '') + '</button>' +
        '<button type="button" class="vk-h st" data-a="opna" data-u="' + u.id + '" aria-label="' + (opid ? 'Loka' : 'Opna') + ' ' + esc(u.serial || 'tæki') + '">' +
          '<span class="plata ' + staða[0] + '"><i></i>' + staða[1] + '</span><span class="chev">' + (opid ? I.upp : I.nidur) + '</span></button>' +
        (sk < 3 ? segHtml(j, u, sk) + kgHtml(j, u) : '') + '</div>' + b + '</div>';
    }).join('');
    // Hausinn: velja öll · hve mörg valin · hópaðgerðir · Eyða · + Tæki. Alltaf í fullri hæð (aðgerðir óvirkar þar til
    // eitthvað er hakað) svo raðirnar hoppi ekki við fyrsta hak.
    const nv = t.filter(x => S.valin.has(x.u.id)).length, laest = S.vinnur || !nv;
    const hbar = sk < 3 ? '<div class="hbar">' +
      '<button type="button" class="val" role="checkbox" aria-checked="' + (nv && nv === t.length ? 'true' : nv ? 'mixed' : 'false') + '" data-a="velja-oll" aria-label="Velja öll tæki" title="Velja öll / ekkert"' + (t.length ? '' : ' disabled') + '>' + I.hak + '</button>' +
      '<span class="hfj">' + (nv ? nv + ' valin' : 'Velja öll') + '</span><span class="grow"></span>' +
      (nv ? '<div class="seg" role="group" aria-label="Merkja valin tæki">' +
        '<button type="button" data-a="hop" data-t="yfirferð"' + (laest ? ' disabled' : '') + '>Yfirferð</button>' +
        '<button type="button" data-a="hop" data-t="hleðsla"' + (laest ? ' disabled' : '') + '>Hleðsla</button>' +
        '<button type="button" class="ony" data-a="hop" data-t="onytt"' + (laest ? ' disabled' : '') + '>Ónýtt</button></div>' +
      '<button type="button" class="vbtn sm eyd" data-a="eyda-valin"' + (laest ? ' disabled' : '') + '>' + I.xs + ' Eyða</button>' : '') +
      '<button type="button" class="vbtn sm" data-a="nytt-taeki" data-j="' + jobs[0].id + '"' + (S.vinnur ? ' disabled' : '') + '>' + I.plus + ' Bæta við tæki</button>' +
      '</div>' : '';
    return '<div class="hopur"><div class="merki">Tækin<span class="fj">' + t.length + ' tæki · ' + (t.some(x => ovigtad(x.u)) ? '<b style="color:#7a4a08">' + t.filter(x => ovigtad(x.u)).length + ' óvigtað</b>' : 'smelltu til að opna') + '</span></div>' + hbar +
      (kort || '<div class="tomt">Engin tæki á verkinu.</div>') + '</div>';
  }

  // Rofinn á röðinni. Valið sést þegar tækið er afgreitt: Tilbúið → þjónustan sem það ber, Ónýtt → Ónýtt; Móttekið → ekkert.
  // Tæki sem á hvorki hleðslu né yfirferð (t.d. CO₂ 100 gr.) fær Tilbúið | Ónýtt.
  function segHtml(j, u, sk) {
    const T = TH(), d = thjLysa(u), listi = T && T.listi();
    if (T && !listi) T.saekja().then(teikna, () => {});
    const gogn = ' data-a="merkja" data-j="' + j.id + '" data-u="' + u.id + '"' + (S.vinnur ? ' disabled' : '');
    const buid = u.status === 'done', onytt = u.status === 'broken';
    const t1 = d.teg ? ['yfirferð', 'hleðsla'].map(t => {
      const a = buid && d.teg === t, til = !listi || d.teg === t || !!T.vara(d, t);
      return '<button type="button" class="' + (a ? 'on' : '') + '" data-t="' + t + '" aria-pressed="' + a + '"' + gogn + (til || S.vinnur ? '' : ' disabled') +
        (til ? '' : ' title="Engin ' + t + ' er til í vörulistanum fyrir þetta tæki"') + '>' + (t === 'hleðsla' ? 'Hleðsla' : 'Yfirferð') + '</button>';
    }).join('') : '<button type="button" class="' + (buid ? 'on' : '') + '" data-t="tilbuid" aria-pressed="' + buid + '"' + gogn + '>Tilbúið</button>';
    return '<div class="seg" role="group" aria-label="Þjónusta á ' + esc(u.serial || 'tæki') + '">' + t1 +
      '<button type="button" class="ony' + (onytt ? ' on' : '') + '" data-t="onytt" aria-pressed="' + onytt + '"' + gogn + '>Ónýtt</button></div>';
  }

  // Þyngdin skráð á röð kútsins, þar sem hann er fylltur: verkliður, sölulína og verð fylgja (597 vistaThyngd).
  const kgGildi = g => g.vigtad ? Kutar.kgTexti(g.kg).replace(' kg', '') : '';
  function kgHtml(j, u) {
    const g = window.Kutar && Kutar.gramm(u);
    if (!g) return '';
    return '<div class="vk-kg' + (g.vigtad ? '' : ' vantar') + '"><label>Þyngd í kút <input data-k="thyngd" data-j="' + j.id + '" data-u="' + u.id + '" inputmode="decimal" autocomplete="off" placeholder="óvigtað" value="' +
      kgGildi(g) + '" aria-label="Þyngd í kút ' + esc(u.serial || '') + ' í kílóum"> kg</label><span>' + (g.vigtad ? g.n + ' × ' + Math.round(g.ein * 1000) + ' g' : 'Vantar þyngd') + '</span></div>';
  }
  async function vistaKg(el) {
    const { j, u } = finna(el.dataset.j, el.dataset.u), g = u && Kutar.gramm(u), t = String(el.value || '').trim(), id = S.id;
    if (!g) return;
    if (!t) { el.value = kgGildi(g); return; }
    const n = Kutar.magnUrKg(t, g.ein);
    if (!n) { alert('„' + t + '“ er ekki gild þyngd. Skráðu kílóin, t.d. 2,2.'); el.value = kgGildi(g); return; }
    if (_spurt) toast('Svaraðu spurningunni fyrst og sláðu þyngdina svo inn aftur.', true);
    if (!(await spyrja(() => Kutar.staerdOk(n, g.ein)))) { el.value = kgGildi(g); return; }
    el.disabled = true;
    try {
      const r = await Kutar.vistaThyngd(j, u, n);
      if (S.id === id && r.sala && S.salaNum === r.sala.num) { S.sala = r.sala; S.salaSott = Date.now(); }
      toast(Kutar.svarTexti(r, Kutar.gramm(u).kg), !!r.vidvorun);
      try { if (window.Workshop && Workshop.render) Workshop.render(); } catch (_) {}
    } catch (e) { alert('Þyngdin vistaðist ekki. ' + (e.message || e)); el.value = kgGildi(g); if (S.id === id && S.salaNum) saekjaSolu(S.salaNum, true); }
    el.disabled = false;
    if (S.id === id) teiknaSidar();
  }

  function thjHtml(j, u) {
    const T = TH(), d = thjLysa(u), nu = d.teg, listi = T && T.listi();
    if (T && !listi) T.saekja().then(teikna, () => {});   // verðin birtast þegar listinn lendir
    return '<div class="thj" role="group" aria-label="Þjónusta">' + ['hleðsla', 'yfirferð'].map(t => {
      const v = T ? T.vara(d, t) : null, a = t === nu;
      // Óvirkur þegar listinn er kominn og engin slík vara er til fyrir tækið (t.d. CO₂ 9 kg. á aðeins áfyllingu).
      return '<button type="button" class="vbtn' + (a ? ' nyt' : '') + '" data-a="thj" data-t="' + t + '" data-j="' + j.id + '" data-u="' + u.id + '" aria-pressed="' + a + '"' +
        (S.thjVinnur || (listi && !v && !a) ? ' disabled' : '') + '>' + (t === 'hleðsla' ? 'Hleðsla' : 'Yfirferð') + (v ? '<span class="v">' + kr(mVsk(v)) + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }

  function notaHtml(jobs) {
    const JN = window.JobNotes;
    const sp = j => (JN && JN.split) ? JN.split(j.notes) : { prefix: '', userNote: String(j.notes || '') };
    const fyrsta = jobs[0], f = sp(fyrsta);
    const adrar = jobs.slice(1).map(j => ({ j, n: sp(j).userNote })).filter(x => x.n);
    return '<details class="hopur vsp-fold" data-fold="nota"><summary>Athugasemd við verk<span class="fj">Innanhúss</span></summary><div class="inn">' +
      '<textarea class="textar" data-k="nota" data-j="' + fyrsta.id + '" rows="3" placeholder="Skrifaðu athugasemd — sést á Verkstæði og í Afgreiðslu" aria-label="Athugasemd">' + esc(f.userNote) + '</textarea>' +
      (f.prefix ? '<div class="annad">Þjónusta: ' + esc(f.prefix) + '</div>' : '') +
      adrar.map(x => '<div class="annad"><b>' + esc(String(x.j.num).replace(/^.*-(V\d+)$/i, '$1')) + ':</b> ' + esc(x.n) + '</div>').join('') +
      '</div></details>' +
      // Neyðarútgangur á meðan áfangi 2 stendur: gamli glugginn hafði sjaldgæfa takka (Aflýsa, Setja inn greitt, undirskrift).
      '<button type="button" class="haetta" style="align-self:flex-start" data-a="eldri">Opna í eldri glugga</button>';
  }

  function samtalaSolu(jobs, s) {
    if (s) return +s.samtals || 0;
    return jobs.reduce((a, j) => a + (+j.verd || 0), 0);
  }
  // Varahlutir/þjónusta á tækjunum (verklidur.parts) fara ekki á söluna fyrr en í afhendingu: 121 hleður
  // þeim inn sem „Ný tæki / aukalega" og leggur sölu-afsláttinn á þá sé hann heil prósenta (121 afslSolu,
  // 03.11.2026 — annars föst kr-tala, engin viðbót við afsláttinn). „Á reikningnum" stóð áður kyrrt þótt
  // tæki væri bætt við á verkstæðinu (78 saveNewUnit). Aðeins fyrir afhendingu og aðeins með sölu — án
  // hennar telur samtalaSolu j.verd sem á þegar verð nýja tækisins.
  // Er afsláttur a af grunni g heil prósenta? ±0,06 stig eða rúnnun að heilli krónu: 10 % af 496 kr er 50 kr (10,08 %) og taldist áður föst krónutala.
  // Orðrétt eins í 121 (próf ber þær saman).
  const heilPrs = (a, g) => { const n = a > 0 && g > 0 ? Math.round(100 * a / g) : 0; return n && (Math.abs(100 * a / g - n) < 0.06 || Math.abs(a - g * n / 100) <= 0.501) ? n : 0; };
  const afslPrs = s => {
    const a0 = Math.max(0, Math.round(+(s && s.afslattur) || 0)), g0 = Math.round(+(s && s.samtals) || 0) + a0;
    return heilPrs(a0, g0);
  };
  const vidbotVerkst = (t, s) => {
    if (!s) return 0;
    const g = Math.round(t.reduce((a, { u }) => a + (Array.isArray(u.parts) ? u.parts : []).reduce((b, p) =>
      b + partTotal(p), 0), 0));
    return g - Math.round(g * afslPrs(s) / 100);
  };
  const vidbotLina = (vb, s) => vb ? '<div class="summa" title="Varahlutir og tæki sem bætt var við á verkstæðinu — fara á reikninginn í afhendingu"><span>Viðbót af verkstæði' +
    (afslPrs(s) ? ' (−' + afslPrs(s) + ' %)' : '') + '</span><span>+' + kr(vb) + '</span></div>' : '';

  const eftirTexti = n => n + ' tæki eftir';
  // Föst rönd neðst á síma: hvað vantar, og „Senda í afgreiðslu" sem aðalaðgerð þegar öll tæki eru afgreidd.
  function barHtml(t) {
    const tilb = t.filter(x => kominn(x.u)).length, eftir = t.length - tilb, allt = t.length > 0 && !eftir;
    return '<div class="vsp-bar"><div class="bar-t"><b>' + (allt ? 'Öll tæki afgreidd' : t.length ? eftirTexti(eftir) : 'Engin tæki á verkinu') + '</b><span>' +
      tilb + ' af ' + t.length + ' tilbúin</span></div>' +
      '<button type="button" class="klara" data-a="senda"' + (allt ? '' : ' disabled') + '>Senda í afgreiðslu ' + I.afram + '</button></div>';
  }

  function stadaHtml(jobs, t, s) {
    const tilb = t.filter(x => kominn(x.u)).length, allt = t.length > 0 && tilb === t.length, vb = vidbotVerkst(t, s);
    return '<div class="spjald vsp-skipta"><div class="shaus">Staða verksins</div><div class="sinni">' +
      '<div style="display:flex;align-items:baseline;gap:8px"><span class="stort">' + tilb + '</span><span>af ' + t.length + ' tækjum tilbúin</span></div>' +
      '<div class="sbar">' + t.map(x => '<span class="' + (x.u.status === 'done' ? 'ok' : x.u.status === 'broken' ? 'nyt' : '') + '"></span>').join('') + '</div>' +
      '<div>' + t.map(({ u }) => '<div class="stada-l"><b>' + esc(heitiTaekis(u) + magnAf(u)) + '</b><span class="id">' + esc(u.serial || '') + '</span><span class="grow"></span>' +
        (u.status === 'done' ? '<span class="plata ok"><i></i>Tilbúið</span>' : u.status === 'broken' ? '<span class="plata rautt"><i></i>Ónýtt</span>' : '<span class="plata"><i></i>Móttekið</span>') + '</div>').join('') + '</div>' +
      (s ? linuTafla(s, true) + afslLina(s, true) : '') + vidbotLina(vb, s) +
      '<div class="samtals"><span class="l">Á reikningnum</span><span class="t" data-s="tot">' + krTala(samtalaSolu(jobs, s) + vb) + '<small>kr</small></span></div>' +
      (linuBreytanleg(s) ? '<button type="button" class="vbtn" data-a="linur">Breyta línum</button>' : '') +
      '<button type="button" class="klara" data-a="senda"' + (allt ? '' : ' disabled') + '>Senda í afgreiðslu ' + I.afram + '</button>' +
      '<div class="skyr">' + (allt ? 'Verkið fer í Afgreiðslu og bíður þess að vera sótt.' : (t.length ? eftirTexti(t.length - tilb) + '. Merktu ' + (t.length - tilb === 1 ? 'það Tilbúið eða Ónýtt' : 'þau Tilbúin eða Ónýt') + '.' : 'Bættu við tæki til að halda áfram.')) + '</div>' +
      '</div></div>';
  }

  const linuBreytanleg = s => !!(s && pricing() && !salaLaest(s) && window.SaleEditor?.erIPayday?.(s) === false);
  // Afsláttur á alla söluna. Án hans gerðu línurnar 1.612 kr en „Á reikningnum" 1.370 kr og ekkert sagði hvers vegna (30.12.2026).
  // Prósentunni er breytt hér á staðnum meðan salan er ósend (30.12.2026).
  const afslLina = (s, breyta = false) => { const a = Math.round(+(s && s.afslattur) || 0), pr = afslPrs(s);
    if (breyta && linuBreytanleg(s)) return '<div class="summa afsl"><span>Afsláttur á allt ' +
      afslHtml('sala-allt', '', pr || (a ? Math.round(1e4 * a / (a + (+s.samtals || 0))) / 100 : 0), 'alla söluna') + '</span><span data-s="afsl">' + (a ? '−' : '') + kr(a) + '</span></div>';
    return a > 0 ? '<div class="summa afsl"><span>Afsláttur á allt' + (pr ? ' (' + pr + ' %)' : '') + '</span><span>−' + kr(a) + '</span></div>' : ''; };
  function linuTafla(s, breyta = false) {
    const l = linurSolu();
    if (!s) return '<div class="tomt">' + (S.salaVilla ? '<span class="villa">Náði ekki í söluna: ' + esc(S.salaVilla) + '</span>' : 'Engin sala tengd verkinu.') + '</div>';
    if (!l.length) return '<div class="tomt">Engar línur á sölunni.</div>';
    // 30.12.2026 (Agnar: söluborðið er fyrirmyndin, og „ég þarf að geta breytt magninu líka"): sama lína og í körfunni (603). Magn, verð og
    // afsláttur breytast hér; „Breyta línum" er fyrir nýjar línur, heiti og að taka línu út.
    const virkur = breyta && linuBreytanleg(s);
    if (virkur) return '<div class="linur-b" data-spor="' + esc(spor(s.linur)) + '">' + l.map((x, i) => VoruLina.lina({ klasi: 'tvo', attrs: 'data-lina="' + i + '"', desc: x.desc, magn: x.q, tot: kr(x.samt),
      undir: VoruLina.reitur('verd', +x.mVsk.toFixed(2), 'type="number" min="0" step="any" data-k="sala-verd" data-i="' + i + '" aria-label="Einingarverð m. vsk á ' + esc(x.desc) + '"') + '<span>kr/stk ·</span>' +
        afslHtml('sala-afsl', 'data-i="' + i + '"', x.d, x.desc),
      stillir: VoruLina.stillir(x.q, 'type="number" min="1" step="any" data-k="sala-magn" data-i="' + i + '" aria-label="Magn af ' + esc(x.desc) + '"') })).join('') + '</div>';
    return '<div>' + VoruLina.haus('les') + l.map((x, i) => VoruLina.lina({ klasi: 'les', desc: x.desc, magn: x.q, tot: kr(x.samt),
      undir: '<span>' + kr(x.mVsk) + '/stk ·</span>' + '<span>' + x.d + ' %</span>' })).join('') + '</div>';
  }
  function summaHtml(s, breyta) {
    if (!s) return '';
    return (s.upphaed_an_vsk != null ? '<div class="summa"><span>Án vsk</span><span>' + kr(s.upphaed_an_vsk) + '</span></div>' : '') +
      (s.vsk_upphaed != null ? '<div class="summa"><span>Vsk</span><span>' + kr(s.vsk_upphaed) + '</span></div>' : '') +
      afslLina(s, breyta);
  }

  function afhendingHtml(jobs, t, s) {
    const vb = vidbotVerkst(t, s);
    return '<div class="spjald"><div class="shaus">' + hnod2 + 'Afhending og greiðsla</div><div class="sinni">' +
      linuTafla(s, true) + summaHtml(s, true) + vidbotLina(vb, s) +
      '<div class="samtals"><span class="l">Samtals</span><span class="t" data-s="tot">' + krTala(samtalaSolu(jobs, s) + vb) + '<small>kr</small></span></div>' +
      '<button type="button" class="klara" data-a="afhenda">' + I.hak + ' Áfram í greiðslu</button>' +
      '<div class="tvo"><button type="button" class="vbtn" data-a="linur"' + (s ? '' : ' disabled') + '>Breyta línum</button>' +
        '<button type="button" class="vbtn" data-a="aftur">Til baka á verkstæði</button></div>' +
      '<div class="skyr">Greiðslumáti og afsláttur eru valdir í næsta skrefi.</div>' +
      '</div></div>';
  }

  function greittHtml(jobs, s) {
    const gr = s && s.paid_at, aMap = { kort: 'Kort', reidufe: 'Reiðufé', peningar: 'Reiðufé', reikningur: 'Reikningur', greitt_sidar: 'Greitt síðar' };
    return '<div class="spjald"><div class="shaus">' + hnod2 + (gr ? 'Greitt og læst' : 'Afhent') + '</div><div class="sinni">' +
      (s ? '<div class="stada-l"><b>' + esc(s.num) + '</b><span class="grow"></span><span class="plata' + (gr ? ' ok' : ' gull') + '"><i></i>' +
        (gr ? 'Greitt ' + esc(dags(s.paid_at)) : (s.status === 'final' ? 'Krafa · ógreitt' : 'Drög')) + '</span></div>' +
        (s.greitt_med ? '<div class="stada-l"><span>Greiðslumáti</span><span class="grow"></span><b>' + esc(aMap[s.greitt_med] || s.greitt_med) + '</b></div>' : '') : '') +
      linuTafla(s) + summaHtml(s) +
      '<div class="samtals"><span class="l">' + (gr ? 'Greitt' : 'Samtals') + '</span><span class="t">' + krTala(samtalaSolu(jobs, s)) + '<small>kr</small></span></div>' +
      (s && s.status === 'final' && !s.is_credit ? '<button type="button" class="klara rautt" data-a="leidretta">Leiðrétta sölu</button>' : '') +
      '<div class="tvo"><button type="button" class="vbtn nyt" data-a="kvittun"' + (s && s.status === 'final' ? '' : ' disabled') + '>' + I.kvittun + ' Kvittun</button>' +
        '<button type="button" class="vbtn" data-a="midar">' + I.mida + ' Prenta miða</button></div>' +
      '<div class="skyr">Leiðrétting er alltaf kreditreikningur og nýr reikningur.</div>' +
      '</div></div>';
  }

  // ── aðgerðir ─────────────────────────────────────────────────────────────
  const finna = (jid, uid) => { const j = DB.getJob(+jid); const u = j && (j.units || []).find(x => x.id === +uid); return { j, u }; };

  async function prentaMida(listi, simiYfir) {
    const QLC = window.QrLabelCustomer;
    if (!QLC || !QLC.buildPrintLabel || !QLC.openPrintWindow || !QLC.qrPNG) { alert('QR-miðakerfið er ekki hlaðið — get ekki prentað.'); return; }
    if (!listi.length) { toast('Engin tæki til að prenta'); return; }
    const lengd = midiLengd();
    try { await QLC.ensureQRLib(); } catch (e) { alert('Gat ekki hlaðið QR-safnið.'); return; }
    // Sama sniðmát og Sala (08) — miðinn sem Agnar segir virka. QR = bert raðnr.
    const oll = taekin(verkin(listi[0].j));   // „1 af 2" telur öll tæki sölunnar, líka þegar einn miði er prentaður
    const parts = await Promise.all(listi.map(async ({ j, u }) => {
      const qr = u.serial ? await QLC.qrPNG(u.serial, 320) : '';
      return QLC.buildPrintLabel({ qrDataUrl: qr, name: j.customer || '—', phone: simiYfir != null ? simiYfir : (j.phone || ''), serial: u.serial || '', extra: window.Kutar ? Kutar.midaLina(u, Math.max(0, oll.findIndex(x => x.u.id === u.id)), oll.length) : ([u.type, u.size].filter(Boolean).join(' ') || u.service || '') });
    }));
    QLC.openPrintWindow(parts.join(''), lengd);
  }

  async function vistaVidsk(svid, gildi) {
    const job = DB.getJob(S.id); if (!job) return;
    if ((svid === 'nafn' ? job.customer || '' : job.phone || '') === gildi) return;
    if (!(await vistaKaupanda(verkin(job), svid === 'nafn' ? { customer: gildi } : { phone: gildi }))) return;
    try { if (window.Workshop && Workshop.render) Workshop.render(); } catch (_) {}
  }
  /* Nafn/sími á verkum (einnig 78 „Breyta verki"). Nafnið fylgir á ósendan reikning staðgreiðslukúnna; sé hann á kennitölu eða
   * skráðu fyrirtæki stendur greiðandinn og það er sagt (nafn og kennitala mega ekki stangast á). Skilar true ef verkin vistuðust. */
  async function vistaKaupanda(jobs, patch) {
    let villa = null;
    const buin = [];
    for (const j of jobs) {
      try { const r = await DB.sb.from('verkbeidnir').update(patch).eq('id', j.id); if (r.error) villa = r.error; else buin.push(j); } catch (e) { villa = e; }
    }
    const nyttNafn = patch.customer != null && buin.some(j => (j.customer || '') !== patch.customer);
    buin.forEach(j => Object.assign(j, patch));
    if (villa) { alert('Vistaðist ekki' + (buin.length ? ' á öllum verkunum' : '') + ': ' + (villa.message || villa)); return false; }
    const nota = [];
    if (nyttNafn && patch.customer) {
      for (const num of new Set(jobs.map(salaNumAf).filter(Boolean))) {
        try {
          const sr = await saekjaFerskaSolu(num), s = sr.data;
          if (sr.error) throw sr.error;
          if (!s || (s.customer_nafn || '') === patch.customer) continue;
          const kt = String(s.customer_kt || '').replace(/\D/g, '');
          if (salaLaest(s)) nota.push('reikningurinn ' + num + ' er greiddur/sendur og stendur á ' + (s.customer_nafn || 'fyrra nafni'));
          else if (s.customer_id || s.customer_base_id || (kt && !/^9{10}$/.test(kt))) nota.push('greiðandi reikningsins ' + num + ' er áfram ' + (s.customer_nafn || kt));
          else {
            const r = await DB.sb.from('solur').update({ customer_nafn: patch.customer }).eq('id', s.id).is('paid_at', null).is('krafa_sent_at', null).is('invoiced_at', null);
            if (r.error) throw r.error;
            salaVistud(s, { customer_nafn: patch.customer });
          }
        } catch (e) { nota.push('nafnið á reikningnum ' + num + ' vistaðist EKKI (' + String((e && e.message) || e) + ')'); }
      }
    }
    toast((patch.customer != null ? (patch.phone != null ? 'Verk uppfært' : 'Nafn uppfært') : 'Sími uppfærður') + (nota.length ? ' · ' + nota.join(' · ') : ''));
    return true;
  }

  async function vistaNotu(jid, texti) {
    const j = DB.getJob(+jid); if (!j) return;
    const JN = window.JobNotes;
    const f = JN && JN.split ? JN.split(j.notes) : { prefix: '', userNote: j.notes || '' };
    if ((f.userNote || '') === String(texti || '').trim()) return;
    const nyr = JN && JN.join ? JN.join(f.prefix, texti) : String(texti || '').trim();
    const ok = JN && JN.save ? await JN.save(j.id, nyr) : !(await DB.sb.from('verkbeidnir').update({ notes: nyr }).eq('id', j.id)).error;
    if (!ok) { toast('Athugasemdin vistaðist ekki', true); return; }
    j.notes = nyr;
    toast('Athugasemd vistuð');
  }

  async function vistaRnr(jid, uid) {
    const inp = rot.querySelector('[data-k="rnr"][data-u="' + uid + '"]');
    const ny = inp ? String(inp.value || '').trim() : '';
    const { u } = finna(jid, uid); if (!u) return;
    if (!ny) { alert('Raðnúmer má ekki vera autt.'); return; }
    if (ny === (u.serial || '')) { S.rnr = null; teikna(); return; }
    const r = await DB.sb.from('verklidur').update({ serial: ny }).eq('id', u.id);
    if (r.error) { alert('Vistaðist ekki: ' + r.error.message); return; }
    u.serial = ny; S.rnr = null; S.meira = null;
    toast('Raðnúmer uppfært');
    try { if (window.Workshop && Workshop.render) Workshop.render(); } catch (_) {}
    teikna();
  }

  // Hleðsla ⇄ yfirferð: tækið (verklidur.service) og það sem rukkar fyrir það breytast SAMAN.
  //  · Tæki sem bætt var við á verkstæðinu (78 saveNewUnit) ber verðið í verklidur.parts → skipt þar.
  //  · Annars ein lína á sölunni (sama vara) → ný vara og verð. Línuafsláttur heldur sér; sölu-afslátturinn
  //    fylgir nýja verðinu sé hann heil prósenta (sami lestur og 121, ±0,06 — afsláttur er á félaginu),
  //    annars sama kr-talan. Samtölur eins og 142 recomputeTotals. AÐEINS meðan salan er ósend (regla 142
  //    isUnsentFinal); farin sala → Leiðrétta sölu. Tækin vistast fyrst og er skilað ef salan vistast ekki.
  // 17.11.2026: eitt fall fyrir eitt tæki og mörg (hópaðgerðin) — ein sókn á söluna, allar línur færðar í minni, ein vistun.
  // prNy: ný prósenta á alla söluna; annars heldur sú sem er á henni sér.
  function samtolurSolu(s, linur, prNy) {
    let ex = 0, vs = 0;
    linur.forEach(l => { const e = (+l.qty || 0) * (+l.unit_price_ex_vat || 0) * (1 - (+l.discount_pct || 0) / 100); ex += e; vs += e * ((l.vsk_pct ?? 24) / 100); });
    const t0 = ex + vs, a0 = Math.max(0, Math.round(+s.afslattur || 0)), g0 = Math.round(+s.samtals || 0) + a0;
    const prH = heilPrs(a0, g0);
    const afsl = Math.max(0, Math.min(Math.round(t0), prNy != null ? Math.round(Math.round(t0) * prNy / 100) : prH ? Math.round(Math.round(t0) * prH / 100) : a0));
    const samtals = Math.round(t0) - afsl, exR = Math.round(ex * (t0 > 0 ? samtals / t0 : 1));
    return { linur, upphaed_an_vsk: exR, vsk_upphaed: samtals - exR, samtals, afslattur: afsl };
  }
  const iSendingu = s => !!s.krafa_sendir_at && Date.now() - Date.parse(s.krafa_sendir_at) < 180000;   // payday-push er að senda núna
  const salaLaest = s => !!(s.is_credit || iSendingu(s) || s.paid_at || s.invoiced_at || s.krafa_sent_at || s.dk_invoice_id || !(s.status === 'final' || s.status === 'drog' || !s.status));
  // Skrifar breyttar línur á ÓSENDA sölu, skilyrt á gömlu samtöluna (hafi einhver breytt henni á meðan uppfærist engin röð),
  // og les til baka. Skilar '' eða ástæðu.
  async function vistaSolu(s, upd) {
    let q = DB.sb.from('solur').update(upd).eq('id', s.id).eq('samtals', s.samtals).is('paid_at', null).is('krafa_sent_at', null).is('invoiced_at', null).is('dk_invoice_id', null)
      .or('krafa_sendir_at.is.null,krafa_sendir_at.lt.' + new Date(Date.now() - 180000).toISOString());
    q = s.updated_at == null ? q.is('updated_at', null) : q.eq('updated_at', s.updated_at);
    const rs = await q.select('id,samtals,updated_at').maybeSingle();
    if (rs.error) return rs.error.message || 'villa';
    if (!rs.data) return 'henni var breytt eða hún send á sama tíma — opnaðu verkið aftur';
    s.updated_at = rs.data.updated_at;
    return '';
  }
  let afslVistun;
  // Ein leið fyrir allar breytingar á línum héðan: les söluna ferska, hafnar greiddri/sendri/breyttri, skrifar skilyrt á útgáfuna.
  async function breytaSolu(num, breyta) {
    const r = await saekjaFerskaSolu(num), fersk = r.data, synileg = S.salaNum === num ? S.sala : null;
    if (r.error || !fersk || (synileg && fersk.updated_at !== synileg.updated_at)) throw new Error('Salan hefur breyst. Opnaðu verkið aftur.');
    if (salaLaest(fersk) || window.SaleEditor?.erIPayday?.(fersk) !== false) throw new Error('Salan er greidd, send eða í sendingu.');
    const upd = breyta(fersk);
    if (!upd) return;
    let q = DB.sb.from('solur').update(upd).eq('id', fersk.id)
      .is('paid_at', null).is('krafa_sent_at', null).is('invoiced_at', null).is('dk_invoice_id', null);
    q = fersk.updated_at == null ? q.is('updated_at', null) : q.eq('updated_at', fersk.updated_at);
    const v = await q.select('*').maybeSingle();
    if (v.error || !v.data) throw new Error(v.error?.message || 'Sölunni var breytt annars staðar.');
    if (S.salaNum === num) { S.sala = v.data; S.salaSott = Date.now(); }
    document.dispatchEvent(new CustomEvent('sale-edited'));
  }
  // ── magn á línu ──
  function magnSlegid(el) {
    const i = +el.dataset.i, q = Math.round(parseFloat(String(el.value).replace(',', '.')) * 100) / 100, l = S.sala?.linur?.[i];
    if (!l) return;
    if (spor(S.sala.linur) !== sporSkjas()) { toast('Línunum var breytt annars staðar. Sláðu magnið inn aftur.', true); teikna(); return; }
    if (q > 0 && q <= 9999) {
      if (!_magnBid || _magnBid.num !== S.salaNum) _magnBid = { num: S.salaNum, id: S.id, sp: sporSkjas(), m: new Map() };
      const k = kuturLinu(S.id, S.sala.linur, i);
      _magnBid.m.set(i, { q, desc: String(opin(l).desc || ''), n: Math.max(1, Math.round(q)), ein: k ? grammLina(k.u).ein : 0 });
    } else if (_magnBid) { _magnBid.m.delete(i); }   // tæmdur reitur: „15" → „1" → „" má ekki vista 1
    // Tölurnar á skjánum strax; reiturinn sjálfur er ósnertur.
    const x = linurSolu()[i], u = samtolurSolu(S.sala, linurMedMagni()), rod = rot.querySelector('[data-lina="' + i + '"]'), setja = (n, t) => { if (n) n.textContent = t; };
    if (rod) { setja(rod.querySelector('.vl-tot'), kr(x.samt)); setja(rod.querySelector('.vl-nafn'), VoruLina.heiti(x.desc, x.q)); }
    setja(rot.querySelector('[data-s="afsl"]'), (u.afslattur ? '−' : '') + kr(u.afslattur));
    const tot = rot.querySelector('[data-s="tot"]'), job = DB.getJob(S.id);
    if (tot && job) tot.innerHTML = krTala(u.samtals + vidbotVerkst(taekin(verkin(job)), S.sala)) + '<small>kr</small>';
    if (!_magnBid) return;
    clearTimeout(_magnBid.t);
    _magnBid.t = setTimeout(taemaMagn, rot.activeElement === el ? 2500 : 700);   // í miðjum innslætti er beðið lengur en eftir − / +
  }
  // Kúturinn sem línan rukkar fyrir: magnið er þyngdin hans og stendur líka á miðanum (597).
  const taekiVerks = id => { const job = DB.getJob(id); return job ? taekin(verkin(job)) : []; };
  function kuturLinu(id, linur, i) {
    const t = taekiVerks(id);
    return t.find(({ u }) => grammLina(u) && Kutar.finnaLinu(t.map(x => x.u), linur, u.id) === i) || null;
  }
  async function vistaMagn(b, i, x) {
    const r = await saekjaFerskaSolu(b.num), l = r.data?.linur?.[i];
    if (r.error || !l || spor(r.data.linur) !== b.sp) throw new Error('Salan hefur breyst. Opnaðu verkið aftur.');
    if (+l.qty === x.q) return false;
    const k = kuturLinu(b.id, r.data.linur, i);
    if (k) {
      const ut = await Kutar.vistaThyngd(k.j, k.u, x.n);
      if (ut.sala && S.salaNum === ut.sala.num) { S.sala = ut.sala; S.salaSott = Date.now(); }
      if (ut.astaeda || ut.vidvorun) alert(Kutar.svarTexti(ut, Kutar.gramm(k.u).kg));
      try { if (window.Workshop && Workshop.render) Workshop.render(); } catch (_) {}
      return !ut.astaeda;
    }
    await breytaSolu(b.num, fersk => {
      if (spor(fersk.linur) !== b.sp) throw new Error('Línunum á sölunni var breytt annars staðar.');
      const linur = fersk.linur.slice(), lina = { ...linur[i], qty: x.q };
      // Leiga: „2 tæki × 3 dagar" í heitinu á aðeins við magnið sem það var skrifað fyrir (sama og 142).
      const lg = LEIGA.exec(lina.desc || '');
      if (lg && lg[1] * lg[2] !== x.q) lina.desc = lina.desc.replace(lg[0], '');
      linur[i] = lina;
      return samtolurSolu(fersk, linur);
    });
    if (window.Kutar && Kutar.grammVara(x.desc) && taekiVerks(b.id).some(({ u }) => grammLina(u))) alert('Magnið er komið á reikninginn, en ekki er ljóst hvaða kút línan á við. Skráðu þyngdina á kútinn.');
    return true;
  }
  // Vistar það magn sem bíður (og bíður eftir því sem er í vinnslu). false = vistaðist ekki.
  // Ein spurning í einu. Confirm.show svarar ENGU sé henni rutt burt af annarri (utils.js); hér telst það neitun, svo vistun festist aldrei.
  async function spyrja(spurning) {
    if (_spurt) return false;
    _spurt = true;
    let vakt, gluggi = null;
    const vikid = new Promise(r => { vakt = setInterval(() => {
      const d = document.getElementById('_cfm-dialog');
      if (!gluggi) gluggi = d; else if (d !== gluggi) r(false);
    }, 150); });
    try { return !!(await Promise.race([spurning(), vikid])); } finally { clearInterval(vakt); _spurt = false; }
  }
  // 22 kg í einum kút: spurt áður en magnið fer í vistun. „Laga" tekur töluna út og stöðvar það sem beið eftir vistuninni.
  async function spyrjaUmThyngd(b, storir) {
    let ok = true;
    _magnRod.push(b);
    try {
      for (const [i, x] of storir) {
        if (await spyrja(() => Kutar.staerdOk(x.n, x.ein))) x.ein = 0;
        else { b.m.delete(i); ok = false; }
      }
    } finally { _magnRod.splice(_magnRod.indexOf(b), 1); }
    if (!ok) teiknaOpid();
    return (b.m.size ? await vistaBunka(b) : true) && ok;
  }
  function taemaMagn() {
    const b = _magnBid;
    if (!b || !b.m.size) { _magnBid = null; if (b) clearTimeout(b.t); return afslVistun ? afslVistun.then(() => true, () => false) : Promise.resolve(true); }
    clearTimeout(b.t);
    const storir = [...b.m].filter(([, x]) => x.ein && x.n * x.ein > 10);
    if (storir.length && _spurt) { b.t = setTimeout(taemaMagn, 700); return Promise.resolve(false); }
    _magnBid = null;
    return storir.length ? spyrjaUmThyngd(b, storir) : vistaBunka(b);
  }
  function vistaBunka(b) {
    _magnRod.push(b);
    const fyrri = afslVistun;
    const vistun = afslVistun = (async () => {
      if (fyrri) await fyrri.catch(() => {});
      let n = 0;
      try { for (const [i, x] of b.m) if (await vistaMagn(b, i, x)) n++; if (n) toast('Magn vistað'); }
      finally { _magnRod.splice(_magnRod.indexOf(b), 1); }
    })();
    return vistun.then(() => true, error => {
      alert('Magnið vistaðist ekki. ' + (error.message || error));
      if (S.salaNum === b.num) saekjaSolu(b.num, true);
      return false;
    }).then(ok => {
      if (afslVistun === vistun) { afslVistun = null; if (S.id === b.id && !_magnBid) teiknaSidar(); }
      return ok;
    });
  }
  async function vistaAfslatt(el, key) {
    const P = pricing();
    if (!P) return;
    const d = P.afslPct(el.value), i = +el.dataset.i, verd = parseFloat(String(el.value).replace(',', '.'));
    if (key === 'sala-verd' && !(verd >= 0)) { teikna(); return; }
    const id = S.id, num = S.salaNum, sp = sporSkjas(), hl = key === 'hlut-afsl' ? finna(el.dataset.j, el.dataset.u).u : null;
    // Agnar 28.12.2026: „mikil hætta að tvöfalda afsláttinn". Beri línur þegar sinn eigin er spurt áður en annar leggst ofan á.
    if (key === 'sala-allt' && d > 0 && linurSolu().some(x => x.d > 0)) {
      const t = 'Línur á sölunni bera þegar eigin afslátt. ' + String(d).replace('.', ',') + ' % leggst ofan á hann. Setja samt?';
      if (_spurt) toast('Svaraðu spurningunni fyrst og sláðu afsláttinn svo inn aftur.', true);
      if (!(await spyrja(() => window.Confirm && Confirm.show ? Confirm.show(t, { okText: 'Setja afslátt' }) : window.confirm(t)))) { teiknaOpid(); return; }
    }
    taemaMagn();
    const fyrriVistun = afslVistun;
    el.disabled = true;
    const vistun = afslVistun = (async () => {
      if (fyrriVistun) await fyrriVistun.catch(() => {});
      if (key === 'hlut-afsl') {   // spjaldinu kann að hafa verið lokað á meðan; breytingin vistast samt
        const u = hl;
        if (!u || !u.parts?.[i] || P.afslPct(u.parts[i].discount_pct) === d) return;
        const parts = u.parts.map((p, j) => j === i ? { ...p, discount_pct: d } : p);
        const r = await DB.sb.from('verklidur').update({ parts }).eq('id', u.id)
          .eq('parts', JSON.stringify(u.parts)).select('id').maybeSingle();
        if (r.error || !r.data) throw new Error(r.error?.message || 'Varahlutunum var breytt annars staðar.');
        u.parts = parts;
      } else {
        await breytaSolu(num, fersk => {
          if (key !== 'sala-allt' && spor(fersk.linur) !== sp) throw new Error('Línunum á sölunni var breytt annars staðar.');
          if (key === 'sala-allt') return P.afslPct(100 * (+fersk.afslattur || 0) / ((+fersk.afslattur || 0) + (+fersk.samtals || 0) || 1)) === d ? null : samtolurSolu(fersk, fersk.linur || [], d);
          const lina = fersk.linur?.[i] && P.opnaVerðlínu(fersk.linur[i]);
          if (!lina) throw new Error('Línan fannst ekki á sölunni.');
          if (key === 'sala-verd') {
            const an = verd / (1 + (lina.vsk_pct ?? 24) / 100);
            if (Math.abs((+lina.unit_price_ex_vat || 0) - an) < 0.005) return null;
            lina.unit_price_ex_vat = an;
          } else {
            if (P.afslPct(lina.discount_pct) === d) return null;
            lina.discount_pct = d;
          }
          const linur = fersk.linur.slice();
          linur[i] = P.vistaVerðlínu(lina);
          return samtolurSolu(fersk, linur);
        });
      }
      toast(key === 'sala-verd' ? 'Verð vistað' : key === 'sala-allt' ? 'Afsláttur á allt vistaður' : 'Línuafsláttur vistaður');
    })();
    try { await afslVistun; }
    catch (error) {
      alert((key === 'sala-verd' ? 'Verðið' : 'Afslátturinn') + ' vistaðist ekki. ' + error.message);
      if (S.id === id && S.salaNum) saekjaSolu(S.salaNum, true);
    } finally {
      if (afslVistun === vistun) {
        afslVistun = null;
        if (S.id === id) teiknaSidar();
      }
    }
  }
  const saekjaFerskaSolu = sn => DB.sb.from('solur').select('*').eq('num', sn).maybeSingle();
  // Ber tækið verð sitt sjálft (þjónustan í verklidur.parts)? Skilar sæti hlutarins eða −1.
  const thjHlutur = (T, u, d) => (Array.isArray(u.parts) ? u.parts : []).findIndex(p =>
    T.lykill(p.nafn) === T.lykill(u.service) || (!!T.lysa(p.nafn).teg && T.sama(T.lysa(p.nafn), d)));

  /* 30.12.2026 (Agnar: „fara inn í alla breyti features, hvort það sé í samræmi"): hver breyting á tæki fylgir reikningnum.
   * Tæki úr fyrirtæki (122) ber „Hleðsla + Skoðun" og á TVÆR línur; CO₂ eftir þyngd á heila línu (magn = þyngd). */
  const tvofold = u => !!TH() && TH().tvofold(u.service);
  // Tilboðsverð félagsins (113) á nýju vörunni, annars verðlistinn.
  const medTilbodi = (T, ny, s) => {
    let o = null; try { o = (s.customer_id && CompanyPricing.list(s.customer_id) || []).find(x => T.lykill(x.name) === T.lykill(ny.nafn)); } catch (_) {}
    return o ? Object.assign({}, ny, { verd_an_vsk: +o.price_ex_vat || 0, vsk_prosenta: o.vsk_pct == null ? ny.vsk_prosenta : +o.vsk_pct, tilbod: true }) : ny;
  };
  const grammLina = u => { const g = window.Kutar && Kutar.gramm(u); return g && g.hluti < 0 ? g : null; };
  const afritLinur = s => (Array.isArray(s.linur) ? s.linur : []).map(l => Object.assign({}, l));
  const takaEina = (linur, i) => { if ((+linur[i].qty || 1) > 1) linur[i].qty = +linur[i].qty - 1; else linur.splice(i, 1); };
  const semHlutur = (T, L, qty) => ({ vara_id: L.product_id != null ? L.product_id : null, nafn: String(L.desc || '').replace(T.BAKAD, '').trim(),
    verd_an_vsk: Math.round((+L.unit_price_ex_vat || 0) * (1 - (+L.discount_pct || 0) / 100) * 100) / 100, vsk_prosenta: L.vsk_pct == null ? 24 : +L.vsk_pct, qty });
  // Hvað fer af ósendri sölu s ef tækin í par fara: { upd, flutt: Map(tæki → línur þess), linufj, anLinu }.
  function brottAfSolu(s, par) {
    const T = TH(), linur = afritLinur(s), flutt = new Map(), gramm = new Map();   // gramm: kúturinn ber þyngdina í hlutnum eftir þetta (597 gramm().hluti)
    let kutar = taekin(verkin(par[0].j)).map(x => x.u), anLinu = 0, linufj = 0;
    par.forEach(({ u }) => {
      const d = thjLysa(u), tekid = [];
      if (thjHlutur(T, u, d) >= 0) return;   // verðið býr á tækinu og fer með því
      if (grammLina(u)) {
        const i = Kutar.finnaLinu(kutar, linur, u.id);
        if (i >= 0) { tekid.push(semHlutur(T, linur[i], +linur[i].qty || 1)); linur.splice(i, 1); }
        kutar = kutar.filter(k => k !== u);
      } else {
        const leit = [[u.service, d]];
        if (tvofold(u)) leit.push(['', Object.assign({}, d, { teg: 'yfirferð' })]);
        leit.forEach(([nafn, dd]) => { const i = T.finnaLinu(linur, nafn, dd); if (i >= 0) { tekid.push(semHlutur(T, linur[i], 1)); takaEina(linur, i); } });
      }
      if (tekid.length) { flutt.set(u.id, tekid); if (grammLina(u)) gramm.set(u.id, grammLina(u).heiti); linufj += tekid.length; } else anLinu++;
    });
    return { flutt, gramm, linufj, anLinu, upd: flutt.size ? samtolurSolu(s, linur) : null };
  }
  const teiknaOpid = () => { if (S.id) teikna(); };   // föllin hér eru líka kölluð af borðinu (78, 234) þegar spjaldið er lokað
  function salaVistud(s, upd) {
    Object.assign(s, upd);
    if (S.salaNum === s.num) { S.sala = s; S.salaSott = Date.now(); }
    try { document.dispatchEvent(new CustomEvent('sale-edited', { detail: { id: s.id } })); } catch (_) {}
  }

  // t: 'hleðsla' | 'yfirferð', eða vara úr vörulistanum (78 „Breyta tæki": önnur tegund eða stærð).
  // Skilar { breytt, vantar: [tæki án slíkrar vöru], olina: [tæki án línu], laest: [tæki á greiddri/sendri sölu], villa }.
  async function skiptaMorgum(par, t) {
    const T = TH(), ut = { breytt: [], vantar: [], olina: [], laest: [], villa: '', laestSala: '' };
    if (!T) { ut.villa = 'Pörun þjónustu (518) er ekki hlaðin — endurhladdu síðuna.'; return ut; }
    await T.saekja();
    const plan = [];
    const ein = !!t && typeof t === 'object';
    par.forEach(({ j, u }) => {
      const d = thjLysa(u);
      const gn = window.Kutar && Kutar.gramm(u);
      if (ein ? T.lykill(gn ? gn.heiti : u.service) === T.lykill(t.nafn) : (!d.teg || d.teg === t)) return;
      const ny = ein ? t : T.vara(d, t);
      if (!ny) { ut.vantar.push(u); return; }
      const pi = thjHlutur(T, u, d);
      plan.push({ j, u, d, ny, gamla: String(u.service || ''), parts: Array.isArray(u.parts) ? u.parts : [], pi, nyNafn: String(ny.nafn).trim(), gv: T.varaNu(u.service, d), g: ein ? grammLina(u) : null, tvo: tvofold(u), adur: { type: u.type, size: u.size }, aLinu: pi < 0 && !!salaNumAf(j) });
    });
    if (!plan.length) return ut;
    const aLinu = plan.filter(p => p.aLinu);
    let s = null, upd = null;
    if (aLinu.length) {
      const sn = salaNumAf(aLinu[0].j);
      const sr = await saekjaFerskaSolu(sn);
      if (sr.error) throw sr.error;
      s = sr.data;
      if (!s) { ut.villa = 'Salan ' + sn + ' fannst ekki — ekkert breyttist.'; return ut; }
      if (salaLaest(s)) {
        // 17.11.2026 (Agnar: „ég get ekki ýtt á yfirferð" — R-001313 var greidd með korti): greidd eða send sala
        // STÖÐVAR EKKI skráninguna á tækinu. Reikningurinn er aldrei leiðréttur sjálfkrafa (sama regla og 121 á
        // Payday-sölu), en tækið á að bera það sem raunverulega var gert. Áður neitaði rofinn alfarið, og þar sem
        // flestar Sótt-sölur eru greiddar með korti virkaði hann nánast hvergi á verkstæðinu.
        aLinu.forEach(p => { p.laest = true; ut.laest.push(p.u); });
        ut.laestSala = s.num || '';
      } else {
        const linur = afritLinur(s), kutar = taekin(verkin(aLinu[0].j)).map(x => x.u);
        aLinu.forEach(p => {
          const li = p.g ? Kutar.finnaLinu(kutar, linur, p.u.id) : T.finnaLinu(linur, p.gamla, p.d);
          // Engin lína: rofinn sleppir tækinu; „Breyta tæki" breytir tækinu og segir að reikningurinn standi.
          const yf = p.tvo ? T.finnaLinu(linur, '', Object.assign({}, p.d, { teg: 'yfirferð' })) : -1;
          if (li < 0 && !ein && t === 'yfirferð' && yf >= 0) { p.adeinsUt = true; p.gv = null; return; }   // slanga: yfirferðin er þegar á reikningnum
          if (li < 0) { if (ein) p.anLinu = true; else p.sleppa = true; ut.olina.push(p.u); return; }
          if (p.g) linur[li].qty = 1;   // þyngdin var öll einn kútur
          p.adeinsUt = !ein && t === 'yfirferð' && yf >= 0;   // „Hleðsla + Skoðun" → yfirferð: hún er þegar á reikningnum
          if (p.adeinsUt) { takaEina(linur, li); return; }
          p.ny = medTilbodi(T, p.ny, s);
          linur[T.skiptaLinu(linur, li, p.ny)].isOverride = !!p.ny.tilbod;   // ein eining færð; lína með magn > 1 klofnar
          if (ein && yf >= 0) takaEina(linur, T.finnaLinu(linur, '', Object.assign({}, p.d, { teg: 'yfirferð' })));
        });
        if (aLinu.some(p => !p.sleppa && !p.anLinu)) { upd = samtolurSolu(s, linur); ut.sala = { num: s.num, fyrir: Math.round(+s.samtals || 0), eftir: upd.samtals }; }
      }
    }
    const skrifad = [];
    for (const p of plan) {
      if (p.sleppa) continue;
      const patch = { service: p.nyNafn };
      if (ein) {
        const x = window.parseSvcName ? parseSvcName(p.nyNafn) : {};
        if (x.type) { patch.type = x.type; patch.size = x.size || ''; }
        if (window.Kutar && Kutar.grammVara(p.nyNafn) && p.pi < 0) patch.service = p.nyNafn + ' × 1 (samtals)';
      }
      if (p.pi >= 0) {
        patch.parts = p.parts.slice();
        patch.parts[p.pi] = Object.assign({}, p.parts[p.pi], { vara_id: p.ny.id, nafn: p.nyNafn, verd_an_vsk: +p.ny.verd_an_vsk || 0, vsk_prosenta: p.ny.vsk_prosenta == null ? 24 : +p.ny.vsk_prosenta }, ein ? { qty: 1 } : {});
        if (p.tvo) {   // endurheimt tæki með „Hleðsla + Skoðun" ber tvo hluti: yfirferðin má ekki standa tvisvar
          const yd = Object.assign({}, p.d, { teg: 'yfirferð' });
          patch.parts = patch.parts.filter((x, i) => i === p.pi || !T.sama(T.lysa(x.nafn), yd));
          if (!ein && patch.parts.length < p.parts.length) p.adeinsUt = true;   // yfirferðin er þegar í verði verksins
        }
      }
      const r = await DB.sb.from('verklidur').update(patch).eq('id', p.u.id);
      if (r.error) { ut.villa = 'Vistaðist ekki: ' + r.error.message + '.'; break; }
      p.patch = patch; skrifad.push(p);
    }
    const soluVilla = (!ut.villa && upd) ? await vistaSolu(s, upd) : '';
    if (ut.villa || soluVilla) {
      let oskilad = 0;
      for (const p of skrifad) {
        const back = ein ? Object.assign({ service: p.gamla }, p.adur) : { service: p.gamla }; if (p.pi >= 0) back.parts = p.parts;
        const a = await DB.sb.from('verklidur').update(back).eq('id', p.u.id);
        if (a.error) oskilad++;
      }
      if (soluVilla) ut.villa = 'Salan ' + s.num + ' vistaðist ekki (' + soluVilla + ').';
      ut.villa += oskilad ? '\n\nATH: ' + oskilad + ' tæki standa á nýju þjónustunni — breyttu þeim til baka.' : ' Ekkert breyttist.';
      return ut;
    }
    skrifad.forEach(p => Object.assign(p.u, p.patch));
    if (upd) salaVistud(s, upd);
    // verkbeidni.verd (pos.js: verð m. vsk á verkið) — sjá samtalaSolu án sölu og 121 þegar engin lína er.
    for (const p of skrifad) {
      if (p.laest || p.anLinu || !(p.gv && (+p.j.verd || 0) > 0)) continue;   // læst sala: verðið á verkinu fylgir reikningnum, sem stendur
      const verd = Math.max(0, Math.round((+p.j.verd || 0) - mVsk(p.gv) * (p.g ? p.g.n : 1) + (p.adeinsUt ? 0 : mVsk(p.ny))));
      const rj = await DB.sb.from('verkbeidnir').update({ verd }).eq('id', p.j.id);
      if (!rj.error) p.j.verd = verd;
    }
    ut.breytt = skrifad.map(p => p.u);
    return ut;
  }
  // Reikningurinn stóð — segjum frá því í stað þess að þegja (tækin breyttust samt).
  const laestNota = r => r.laest.length ? ' · reikningurinn ' + (r.laestSala || '') + ' er greiddur/sendur og breytist ekki' : '';
  const hvadSleppt = (r, t) => (r.vantar.length ? '\n· ' + r.vantar.length + ' tæki eiga enga ' + t + ' í vörulistanum (' + r.vantar.slice(0, 3).map(heitiTaekis).join(', ') + ')' : '') +
    (r.olina.length ? '\n· ' + r.olina.length + ' tæki fundu enga línu á sölunni (' + r.olina.slice(0, 3).map(u => u.serial || heitiTaekis(u)).join(', ') + ') — breyttu í Afhendingu › Breyta línum' : '');

  // Rofinn í opna tækinu (Hleðsla | Yfirferð með verði): skiptir aðeins um þjónustu, staðan stendur.
  async function skiptaThj(jid, uid, t) {
    const { j, u } = finna(jid, uid);
    if (!u || S.thjVinnur || S.vinnur || !thjAf(u) || thjAf(u) === t) return;
    S.thjVinnur = u.id; teikna();
    try {
      const r = await skiptaMorgum([{ j, u }], t);
      if (r.villa) alert(r.villa);
      else if (r.vantar.length) alert('Engin ' + t + ' er til í vörulistanum fyrir þetta tæki (' + heitiTaekis(u) + ') — ekkert breyttist. Notaðu ⋯ › Breyta tegund / þjónustu.');
      else if (r.olina.length) alert('Fann ekki línuna „' + (u.service || '') + '" á sölunni — ekkert breyttist. Breyttu í Afhendingu › Breyta línum.');
      else toast(heitiTaekis(u) + ' → ' + t + laestNota(r));
    } catch (e) {
      alert('Villa — ' + String((e && e.message) || e));
    } finally {
      S.thjVinnur = null;
      try { if (window.Workshop && Workshop.render) Workshop.render(); } catch (_) {}
      teikna();
    }
  }

  // Staða margra tækja í einu skrifi (78 setUnitStatus skrifar eitt í einu og teiknar borðið í hvert sinn).
  // Fyrsta afgreidda tækið færir verkið úr Móttekið í Í vinnslu, eins og þar — aldrei sjálfkrafa í Afgreiðslu.
  async function setjaStodu(par, status) {
    if (!par.length) return true;
    const r = await DB.sb.from('verklidur').update({ status }).in('id', par.map(x => x.u.id));
    if (r.error) { alert('Staðan vistaðist ekki: ' + r.error.message); return false; }
    par.forEach(x => { x.u.status = status; });
    if (status === 'done' || status === 'broken') {
      for (const j of new Set(par.map(x => x.j))) {
        if (j.status === 'received') { try { await DB.updateJobStatus(j.id, 'inprogress'); } catch (_) {} }
      }
    }
    return true;
  }

  // Rofinn á röðinni (einn = true) og hópaðgerðin efst: val = 'yfirferð' | 'hleðsla' | 'tilbuid' | 'onytt'.
  //  · Yfirferð / Hleðsla: tækið fær þá þjónustu (og verð hennar, sjá skiptaMorgum) og verður Tilbúið.
  //  · Ónýtt: tækið verður Ónýtt. · Smellur á valið á einu tæki tekur merkinguna af (á verkstæðinu; í afhendingu stendur hún).
  async function merkja(par, val, einn) {
    if (S.vinnur || S.thjVinnur || !par.length) return;
    const job = DB.getJob(S.id), sk = job ? skref(verkin(job)) : 1;
    const u0 = par[0].u;
    const virkt = einn && (val === 'onytt' ? u0.status === 'broken' : (u0.status === 'done' && (val === 'tilbuid' || thjAf(u0) === val)));
    if (virkt && sk !== 1) return;
    S.vinnur = true; teikna();
    try {
      let ny = virkt ? 'received' : (val === 'onytt' ? 'broken' : 'done'), sleppt = '', laest = '';
      if (!virkt && (val === 'yfirferð' || val === 'hleðsla')) {
        const r = await skiptaMorgum(par, val);
        if (r.villa) { alert(r.villa); return; }
        const ut = r.vantar.concat(r.olina);
        if (ut.length) { par = par.filter(x => ut.indexOf(x.u) < 0); sleppt = hvadSleppt(r, val); }
        laest = laestNota(r);
      }
      const breyta = par.filter(x => x.u.status !== ny);
      if (!(await setjaStodu(breyta, ny))) return;
      if (!einn) S.valin = new Set();
      if (sleppt) alert((par.length ? par.length + ' tæki merkt. ' : '') + 'Óbreytt:' + sleppt);
      else toast((einn ? heitiTaekis(u0) + ' → ' + (virkt ? 'móttekið' : val === 'onytt' ? 'ónýtt' : val === 'tilbuid' ? 'tilbúið' : val) : par.length + ' tæki → ' + (val === 'onytt' ? 'ónýtt' : val)) + laest);
    } catch (e) {
      alert('Villa — ' + String((e && e.message) || e));
    } finally {
      S.vinnur = false;
      try { if (window.Workshop && Workshop.render) Workshop.render(); } catch (_) {}
      teikna();
    }
  }

  // Eyða tækjum (eitt úr ⋯ eða mörg hökuð). Tækin fara í „Eydd tæki" (status 'eytt', endurheimtanleg — 78 restoreUnit).
  // Á ÓSENDRI sölu fer lína tækisins með því: hún er tekin af reikningnum og geymd á tækinu (verklidur.parts), svo
  // endurheimt tæki ber verðið sitt aftur inn í afhendinguna (121 rukkar parts). Áður stóð línan eftir og kúnninn var
  // rukkaður fyrir tæki sem var ekki til. Sala sem er farin út breytist aldrei hér. Spurt er einu sinni, með upphæðinni.
  async function eydaTaekjum(par) {
    if (S.vinnur || S.thjVinnur || !par.length) return false;
    let minn = false;
    // S.vinnur er EKKI sett fyrr en svarið er komið: spurning sem víkur fyrir annarri svarar engu og læsti eyðingu þar til endurhlaðið var.
    try {
      const T = TH(), sn = salaNumAf(par[0].j);
      let s = null, upd = null, anLinu = 0, linufj = 0, flutt = new Map(), gramm = new Map();
      if (sn && T) {
        const sr = await saekjaFerskaSolu(sn);
        if (sr.error) throw sr.error;
        s = sr.data;
      }
      if (s && !salaLaest(s)) {
        ({ upd, flutt, gramm, linufj, anLinu } = brottAfSolu(s, par));
      }
      const n = par.length;
      const msg = (n === 1 ? 'Eyða þessu tæki af verkinu?' : 'Eyða ' + n + ' tækjum af verkinu?') +
        '\n' + (n === 1 ? 'Það fer' : 'Þau fara') + ' í „Eydd tæki" — hægt að endurheimta síðar.' +
        (upd ? '\n\n' + (linufj === 1 ? 'Línan fer' : linufj + ' línur fara') + ' af reikningnum ' + s.num + ': ' + kr(s.samtals) + ' → ' + kr(upd.samtals) + '.' : '') +
        (s && salaLaest(s) ? '\n\nReikningurinn ' + s.num + ' (' + kr(s.samtals) + ') er greiddur eða farinn út og breytist ekki.' : '') +
        (anLinu ? '\n' + (anLinu === 1 ? 'Eitt tæki fann' : anLinu + ' tæki fundu') + ' enga línu á reikningnum ' + s.num + ' — hann breytist ekki fyrir ' + (anLinu === 1 ? 'það' : 'þau') + '.' : '');
      const ok = (window.Confirm && Confirm.show) ? await Confirm.show(msg, { danger: true, okText: 'Eyða' }) : window.confirm(msg);
      if (!ok || S.vinnur) return false;
      S.vinnur = minn = true; teiknaOpid();
      const eyttAt = new Date().toISOString(), skrifad = [];
      let villa = '';
      for (const { u } of par) {
        const patch = { status: 'eytt', eytt_at: eyttAt };
        if (gramm.has(u.id)) patch.service = gramm.get(u.id);
        if (flutt.has(u.id)) patch.parts = (Array.isArray(u.parts) ? u.parts : []).concat(flutt.get(u.id));
        const r = await DB.sb.from('verklidur').update(patch).eq('id', u.id);
        if (r.error) { villa = 'Eyðingin vistaðist ekki: ' + r.error.message + '.'; break; }
        skrifad.push({ u, patch, fyrri: { service: u.service, status: u.status, eytt_at: u.eytt_at || null, parts: Array.isArray(u.parts) ? u.parts : [] } });
      }
      const soluVilla = (!villa && upd) ? await vistaSolu(s, upd) : '';
      if (villa || soluVilla) {
        let oskilad = 0;
        for (const x of skrifad) { const a = await DB.sb.from('verklidur').update(x.fyrri).eq('id', x.u.id); if (a.error) oskilad++; }
        alert((soluVilla ? 'Salan ' + s.num + ' vistaðist ekki (' + soluVilla + ').' : villa) +
          (oskilad ? '\n\nATH: ' + oskilad + ' tæki standa í „Eydd tæki" — endurheimtu þau þar.' : ' Engu var eytt.'));
        return false;
      }
      skrifad.forEach(x => Object.assign(x.u, x.patch));
      if (upd) salaVistud(s, upd);
      skrifad.forEach(x => { S.valin.delete(x.u.id); if (S.opid === x.u.id) S.opid = null; });
      S.meira = null;
      toast(n === 1 ? 'Tæki sett í „Eydd tæki"' : n + ' tæki sett í „Eydd tæki"');
      return true;
    } catch (e) {
      alert('Villa — ' + String((e && e.message) || e));
      return false;
    } finally {
      if (minn) S.vinnur = false;
      try { if (window.Workshop && Workshop.render) Workshop.render(); } catch (_) {}
      teiknaOpid();
    }
  }

  /* Heil verk í „Eydd verk" (234). Salan lifði þegjandi á fullri upphæð (mælt 30.12.2026: 12 ógreiddar og ósendar sölur þar sem
   * öll verk voru eydd). Verk er líka eytt af því það var ÞEGAR SÓTT, svo reikningurinn er spurning en ekki sjálfgefinn.
   * Skilar true hafi verkunum verið eytt. */
  async function eydaVerkum(jobs) {
    if (S.vinnur || S.thjVinnur || !jobs.length) return false;
    let minn = false;
    try {
      const T = TH(), hopar = new Map(), solur = [];
      jobs.forEach(j => { const n = salaNumAf(j); if (n) hopar.set(n, (hopar.get(n) || []).concat(j)); });
      for (const [num, js] of hopar) {
        const sr = await saekjaFerskaSolu(num);
        if (sr.error) throw sr.error;
        if (!sr.data) continue;
        const par = taekin(js), x = { s: sr.data, laest: salaLaest(sr.data), flutt: new Map(), gramm: new Map(), upd: null, anLinu: 0 };
        if (T && !x.laest && par.length) Object.assign(x, brottAfSolu(sr.data, par));
        solur.push(x);
      }
      const n = jobs.length, hver = jobs[0].customer || jobs[0].num || 'verk';
      const stendur = solur.filter(x => !x.upd), velja = solur.filter(x => x.upd);
      const msg = (n > 1 ? 'Eyða ' + n + ' verkum fyrir „' : 'Eyða verki „') + hver + '"?\n\nFer í „Eydd verk" neðst, hægt að endurheimta.' +
        stendur.map(x => '\nReikningurinn ' + x.s.num + ' (' + kr(x.s.samtals) + ') ' + (x.laest ? 'er greiddur eða farinn út og breytist ekki.' : 'stendur óbreyttur.')).join('');
      // Ein spurning (30.12.2026): áður voru „Láta standa" og „Hætta við" sama svarið og Escape eyddi verkinu samt.
      let auka = null;
      const o = { danger: true, okText: 'Eyða' };
      if (velja.length) {
        const val = (i, v, t) => '<label style="display:flex;align-items:center;gap:10px;min-height:44px;cursor:pointer"><input type="radio" name="_ev' + i + '" value="' + v + '" data-i="' + i + '" style="width:20px;height:20px;flex:none"><span>' + t + '</span></label>';
        o.auka = el => {
          auka = el;
          el.innerHTML = velja.map((x, i) => '<div role="radiogroup" aria-label="Reikningur ' + esc(x.s.num) + '" style="border-top:1px solid #cbd5e1;padding-top:10px"><b>Reikningurinn ' + esc(x.s.num) + ' er ósendur: ' + kr(x.s.samtals) + '</b>' +
            val(i, 'stendur', 'Láta hann standa (verkið var unnið og á að rukkast)') + val(i, 'taka', 'Taka tækin af honum: ' + kr(x.s.samtals) + ' → ' + kr(x.upd.samtals)) +
            (x.anLinu ? '<div>' + (x.anLinu === 1 ? 'Eitt tæki fann' : x.anLinu + ' tæki fundu') + ' enga línu á reikningnum og lækka hann ekki.</div>' : '') + '</div>').join('') + '<div data-villa role="alert" style="color:#b42318;font-weight:600"></div>';
          el.onchange = e => { velja[+e.target.dataset.i].val = e.target.value; };
        };
        o.athuga = () => { const ok = velja.every(x => x.val), v = auka && auka.querySelector('[data-villa]'); if (!ok && v) v.textContent = 'Veldu hvað verður um reikninginn.'; return ok; };
      }
      if (!(window.Confirm && Confirm.show)) { if (velja.length || !window.confirm(msg)) return false; }
      else if (!(await Confirm.show(msg, o))) return false;
      if (S.vinnur) return false;
      S.vinnur = minn = true;
      velja.forEach(x => { x.taka = x.val === 'taka'; });
      const eyttAt = new Date().toISOString(), bakka = [];
      let villa = '';
      const skrifa = async (tafla, rod, patch) => {
        if (villa) return;
        const fyrri = {}; Object.keys(patch).forEach(k => { fyrri[k] = rod[k] == null ? null : rod[k]; });
        const r = await DB.sb.from(tafla).update(patch).eq('id', rod.id);
        if (r.error) villa = r.error.message || 'villa'; else bakka.push({ tafla, rod, patch, fyrri });
      };
      for (const j of jobs) await skrifa('verkbeidnir', j, { status: 'eytt', eytt_at: eyttAt });
      const breyttar = solur.filter(x => x.upd && x.taka);
      for (const x of breyttar) {
        for (const { u } of taekin(jobs)) if (x.flutt.has(u.id)) await skrifa('verklidur', u, Object.assign({ parts: (Array.isArray(u.parts) ? u.parts : []).concat(x.flutt.get(u.id)) }, x.gramm.has(u.id) ? { service: x.gramm.get(u.id) } : {}));
      }
      const vistadar = [];
      for (const x of breyttar) {
        if (villa) break;
        villa = await vistaSolu(x.s, x.upd);
        if (villa) villa = 'salan ' + x.s.num + ' vistaðist ekki (' + villa + ')'; else vistadar.push(x);
      }
      if (villa) {
        let oskilad = 0;
        // Sala sem þegar vistaðist (tvær sölur í sama hópi) heldur sínu: aðeins það sem á við hinar er bakkað.
        const heldur = new Set(vistadar.flatMap(x => jobs.filter(j => salaNumAf(j) === x.s.num).flatMap(j => [j, ...(j.units || [])])));
        for (const b of bakka) {
          if (heldur.has(b.rod)) { Object.assign(b.rod, b.patch); continue; }
          const a = await DB.sb.from(b.tafla).update(b.fyrri).eq('id', b.rod.id); if (a.error) oskilad++;
        }
        vistadar.forEach(x => salaVistud(x.s, x.upd));
        alert('Vistaðist ekki: ' + villa + '.' + (oskilad ? '\n\nATH: hluti verkanna stendur í „Eydd verk" — endurheimtu þau þar.' : vistadar.length ? ' Hluta verkanna var eytt.' : ' Engu var eytt.'));
        return vistadar.length > 0;
      }
      bakka.forEach(b => Object.assign(b.rod, b.patch));
      breyttar.forEach(x => salaVistud(x.s, x.upd));
      toast('Sett í „Eydd verk"' + (breyttar.length ? ' · ' + breyttar.map(x => x.s.num + ' er nú ' + kr(x.upd.samtals)).join(', ') : ''));
      return true;
    } catch (e) {
      alert('Villa — ' + String((e && e.message) || e) + '\nAthugaðu stöðuna áður en þú reynir aftur.');
      return false;
    } finally { if (minn) S.vinnur = false; }
  }

  async function onClick(e) {
    const el = e.target.closest('[data-a]');
    if (!el || el.disabled) {
      if (S.prenta && !e.target.closest('.pwrap')) { S.prenta = false; S.prentaBreyta = false; teikna(); }
      return;
    }
    const a = el.dataset.a, job = DB.getJob(S.id);
    if (!job) return;
    // Allt sem var verið að slá inn (magn, verð, afsláttur) fer á söluna áður en næsta skref les hana.
    if (_spurt) return;
    if ((_magnBid || afslVistun) && !/^(loka|opna|meira|velja|velja-oll|prenta|prenta-breyta|lengd)$/.test(a) && !(await taemaMagn())) return;
    if (a !== 'prenta' && a !== 'prenta-breyta' && a !== 'lengd' && S.prenta && !el.closest('.pmenu')) { S.prenta = false; S.prentaBreyta = false; }
    switch (a) {
      case 'loka': loka(); return;
      case 'prenta': S.prenta = !S.prenta; S.prentaBreyta = false; teikna(); return;
      case 'prenta-breyta': {
        if (S.prentaBreyta) { const i = rot.querySelector('[data-k="simi"]'); if (i) S.simi = String(i.value || '').trim(); }
        S.prentaBreyta = !S.prentaBreyta; teikna(); return;
      }
      case 'lengd': {
        const n = +el.dataset.n; if (LENGDIR.indexOf(n) < 0) return;
        const i = rot.querySelector('[data-k="simi"]'); if (i) S.simi = String(i.value || '').trim();
        try { if (window.AppSettings && AppSettings.save) await AppSettings.save({ prentun: { midi_lengd_mm: n } }); } catch (_) {}
        teikna(); return;
      }
      case 'midar': S.prenta = false; teikna(); prentaMida(taekin(verkin(job)), S.simi); return;
      case 'mida-eitt': { const f = finna(el.dataset.j, el.dataset.u); S.meira = null; teikna(); if (f.u) prentaMida([f], S.simi); return; }
      case 'kvittun': S.prenta = false; teikna(); if (window.Counter && Counter.prentaKvittun) Counter.prentaKvittun(job.id); return;
      case 'opna': { const uid = +el.dataset.u; S.opid = S.opid === uid ? null : uid; S.meira = null; S.rnr = null; teikna(); return; }
      case 'meira': { const uid = +el.dataset.u; S.meira = S.meira === uid ? null : uid; teikna(); return; }
      case 'hluti': Workshop.addPartToUnit(+el.dataset.j, +el.dataset.u); return;   // vöruvalið (117) — Workshop.render teiknar okkur
      case 'hluti-x': await Workshop.removePartFromUnit(+el.dataset.j, +el.dataset.u, +el.dataset.i); teikna(); return;
      case 'rnr': { const uid = el.dataset.u ? +el.dataset.u : null; S.rnr = uid && S.rnr !== uid ? uid : null; S.meira = null; teikna(); if (S.rnr) { const i = rot.querySelector('[data-k="rnr"]'); if (i) { i.focus(); i.select(); } } return; }
      case 'rnr-vista': vistaRnr(el.dataset.j, el.dataset.u); return;
      case 'thj': skiptaThj(el.dataset.j, el.dataset.u, el.dataset.t); return;
      // 17.11.2026: hak, rofi á röð og hópaðgerðir
      case 'velja': { const uid = +el.dataset.u; if (S.valin.has(uid)) S.valin.delete(uid); else S.valin.add(uid); teikna(); return; }
      case 'velja-oll': { const t = taekin(verkin(job)); S.valin = t.every(x => S.valin.has(x.u.id)) ? new Set() : new Set(t.map(x => x.u.id)); teikna(); return; }
      case 'merkja': { const f = finna(el.dataset.j, el.dataset.u); if (f.u) merkja([f], el.dataset.t, true); return; }
      case 'hop': merkja(taekin(verkin(job)).filter(x => S.valin.has(x.u.id)), el.dataset.t, false); return;
      case 'eyda-valin': eydaTaekjum(taekin(verkin(job)).filter(x => S.valin.has(x.u.id))); return;
      case 'tegund': {
        // Sjaldgæft: þjónustuval 78 (ensureSvcProducts/svcOptionsHtml) er lokað inni í 78 — gamla breyta-formið opnast
        // OFAN Á spjaldinu (.bw-ov z 9000); þegar því er lokað teiknar Workshop.render okkur aftur.
        S.meira = null; teikna();
        if (window.Workshop && Workshop._renderUnitModal && Workshop.editUnit) {
          _tegundFraVsp = true;
          Workshop._unitCtx = { jobId: +el.dataset.j, unitId: +el.dataset.u };
          Workshop._renderUnitModal();
          Workshop.editUnit();
        }
        return;
      }
      case 'eyda': { const f = finna(el.dataset.j, el.dataset.u); if (f.u) eydaTaekjum([f]); return; }   // sama leið og hópeyðingin (línan fer með tækinu)
      case 'nytt-taeki': Workshop.addUnit(+el.dataset.j); return;   // lítill gluggi (78, z 9000) — Workshop.render teiknar okkur
      case 'senda': {
        if (afslVistun) {
          try { await afslVistun; } catch (_) { return; }
          if (DB.getJob(S.id) !== job || !taekin(verkin(job)).every(x => kominn(x.u))) return;
        }
        // Takkinn er aðeins virkur þegar ÖLL tæki eru Tilbúin eða Ónýt (teikningin). 78 sendGroupToAfgreidsla telur
        // Ónýtt sem ótilbúið og spurði „1/2 tilbúin. Senda samt?" — óþörf spurning hér, svo staðan er sett beint.
        const verk = verkin(job).filter(j => j.status !== 'collected' && j.status !== 'ready');
        el.disabled = true;
        let fellu = 0;
        for (const j of verk) { try { if (await DB.updateJobStatus(j.id, 'ready') === false) fellu++; } catch (e) { fellu++; console.warn('[430 senda]', e); } }
        toast(fellu ? '⚠ Fór EKKI í afgreiðslu — reyndu aftur' : 'Sent í afgreiðslu');
        try { if (window.Workshop && Workshop.render) Workshop.render(); } catch (_) {}
        teikna(); return;
      }
      case 'afhenda': {
        // Áfangi 2a: afhending og greiðsla í gegnum 121 (greiðslumáti, kröfur, kvittun) — reikningsreglurnar þar.
        const fyrst = verkin(job).find(j => j.status === 'ready') || job;
        if (window.PickupCheckout && PickupCheckout.open) PickupCheckout.open(fyrst.id);
        else if (window.Counter && Counter.markCollected) Counter.markCollected(fyrst.id);
        return;
      }
      case 'linur': if (window.SaleEditor && SaleEditor.openFromJob) SaleEditor.openFromJob(job.num); return;
      case 'eldri': {
        const id = job.id;
        loka(true);
        _framhja = id;                       // openJobModal hleypir þessu eina verki í gamla gluggann
        if (window.Counter && Counter.select) Counter.select(id);
        return;
      }
      case 'aftur': {
        const tilb = verkin(job).filter(j => j.status === 'ready');
        if (!window.Counter || !Counter.sendBackToWorkshop) return;
        let astaeda;   // spurt einu sinni, ekki einu sinni á hvert -Vn
        for (const j of tilb) { try { astaeda = await Counter.sendBackToWorkshop(j.id, astaeda); } catch (_) { astaeda = null; } if (astaeda == null) break; }
        teikna(); return;
      }
      case 'leidretta': {
        if (!S.sala) return;
        if (window.CreditInvoice && CreditInvoice.openEdit) CreditInvoice.openEdit(S.sala);
        else if (window.CreditInvoice && CreditInvoice.open) CreditInvoice.open(S.sala);
        return;
      }
    }
  }
  function onChange(e) {
    const k = e.target && e.target.dataset ? e.target.dataset.k : null;
    if (k === 'sala-afsl' || k === 'hlut-afsl' || k === 'sala-allt' || k === 'sala-verd') vistaAfslatt(e.target, k);
    else if (k === 'sala-magn') { const x = linurSolu()[+e.target.dataset.i]; if (x && !(+e.target.value > 0 && +e.target.value <= 9999)) e.target.value = x.q; taemaMagn(); }
    else if (k === 'thyngd') vistaKg(e.target);
    else if (k === 'nafn') vistaVidsk('nafn', String(e.target.value || '').trim());
    else if (k === 'simi-verk') vistaVidsk('simi', String(e.target.value || '').trim());
  }
  function onInput(e) {
    const t = e.target, k = t && t.dataset ? t.dataset.k : null;
    if (k === 'sala-magn') magnSlegid(t);
    if (k === 'nota') { clearTimeout(_notaT); const jid = t.dataset.j, v = t.value; _notaT = setTimeout(() => vistaNotu(jid, v), 900); }
  }
  function onFocusOut(e) {
    const t = e.target, k = t && t.dataset ? t.dataset.k : null;
    if (k === 'nota') { clearTimeout(_notaT); vistaNotu(t.dataset.j, t.value); }
    if (k === 'tnota' && window.Workshop && Workshop.saveUnitNote) {
      Workshop.saveUnitNote(+t.dataset.j, +t.dataset.u, String(t.value || '')).then(() => toast('Athugasemd á tæki vistuð')).catch(() => toast('Vistaðist ekki', true));
    }
    setTimeout(() => { if (S.bidTeikn && !erAdSkrifa()) { S.bidTeikn = false; teikna(); } }, 0);
  }
  function onKeyDoc(e) {
    if (!S.id || e.key !== 'Escape') return;
    if (document.querySelector('#_vp-dialog, #bw-add-ov, #_pbl-picker, #ci-modal, #_se-dlg')) return;   // gluggi ofan á okkur fær Esc
    if (S.prenta) { S.prenta = false; S.prentaBreyta = false; teikna(); return; }
    if (S.meira || S.rnr) { S.meira = null; S.rnr = null; teikna(); return; }
    loka();
  }

  // ── opna / loka ──────────────────────────────────────────────────────────
  function visa(id, unitId) {
    const job = window.DB && DB.getJob ? DB.getJob(id) : null;
    if (!job) return false;
    const nytt = S.id !== id;
    if (nytt) { S.opid = null; S.meira = null; S.rnr = null; S.prenta = false; S.prentaBreyta = false; S.simi = null; S.sala = null; S.salaNum = ''; S.salaVilla = ''; S.valin = new Set(); S.vinnur = false; }
    S.id = id;
    if (unitId != null) S.opid = +unitId;
    else if (nytt) { const t = taekin(verkin(job)); if (t.length === 1) S.opid = t[0].u.id; }
    if (nytt) {
      const overlay = tryggjaHost().querySelector('.ov');
      disposePhone?.();
      disposePhone = window.VorurPicker?.fitPhone(overlay) || null;
      document.body.classList.add('vsp-open');
      document.addEventListener('keydown', onKeyDoc);
    }
    if (nytt || !erAdSkrifa()) teikna(); else S.bidTeikn = true;
    return true;
  }
  function loka(fraCounter) {
    if (!S.id) return;
    taemaMagn();
    clearTimeout(_notaT);
    const ta = rot && rot.querySelector('[data-k="nota"]');
    if (ta) vistaNotu(ta.dataset.j, ta.value);
    S.id = null; S.opid = null; S.prenta = false; S.meira = null; S.rnr = null;
    document.removeEventListener('keydown', onKeyDoc);
    disposePhone?.();
    disposePhone = null;
    document.body.classList.remove('vsp-open');
    if (host) host.style.display = 'none';
    if (!fraCounter && window.Counter) {
      Counter.sel = null;
      try { if (Counter.render) Counter.render(); } catch (_) {}
    }
  }

  // ── tenging við inngangana ───────────────────────────────────────────────
  function tengja() {
    const C = window.Counter, W = window.Workshop;
    if (!C || !W || typeof C.openJobModal !== 'function' || typeof W.openUnitModal !== 'function' || typeof W.render !== 'function') return false;
    if (!C.openJobModal.__vsp) {
      const orig = C.openJobModal;
      C.openJobModal = function () {
        if (virkt() && C.sel && C.sel !== _framhja) {
          const m = document.getElementById('counter-detail-modal'); if (m) m.style.display = 'none';
          if (visa(C.sel)) return;
        }
        return orig.apply(this, arguments);
      };
      C.openJobModal.__vsp = true;
    }
    if (!C.closeJobModal.__vsp) {
      const orig = C.closeJobModal;
      C.closeJobModal = function () { _framhja = null; loka(true); return orig.apply(this, arguments); };
      C.closeJobModal.__vsp = true;
    }
    if (!W.openUnitModal.__vsp) {
      const orig = W.openUnitModal;
      W.openUnitModal = function (jobId, unitId) {
        if (virkt() && DB.getJob(jobId)) { C.sel = jobId; visa(jobId, unitId); return; }
        return orig.apply(this, arguments);
      };
      W.openUnitModal.__vsp = true;
    }
    if (typeof W.select === 'function' && !W.select.__vsp) {
      const orig = W.select;
      W.select = function (id) {
        if (virkt() && DB.getJob(id)) { C.sel = id; visa(id); return; }
        return orig.apply(this, arguments);
      };
      W.select.__vsp = true;
    }
    // Breyta tegund / þjónustu úr spjaldinu: gamla formið lokast sjálft eftir Vista / Hætta við (annars stóð gamli
    // tækjaglugginn eftir ofan á spjaldinu).
    ['saveUnitEdit', 'editUnitCancel'].forEach(nm => {
      if (typeof W[nm] !== 'function' || W[nm].__vsp) return;
      const orig = W[nm];
      W[nm] = async function () {
        const r = await orig.apply(this, arguments);
        if (_tegundFraVsp) { _tegundFraVsp = false; try { W.closeUnitModal(); } catch (_) {} }
        return r;
      };
      W[nm].__vsp = true;
    });
    // Aðgerðir 78 enda á Workshop.render() — þá teiknast spjaldið líka (vöruval, nýtt tæki, eyða).
    if (!W.render.__vsp) {
      const orig = W.render;
      W.render = function () { const r = orig.apply(this, arguments); if (S.id) teiknaSidar(); return r; };
      W.render.__vsp = true;
    }
    return true;
  }
  // 78 skilgreinir föllin í eigin ræsingu og yfirskrifar Workshop.render — tengt aftur ef það gerist.
  let _tilr = 0;
  (function bida() { tengja(); if (++_tilr < 240) setTimeout(bida, _tilr < 40 ? 250 : 2000); })();
  document.addEventListener('sale-edited', () => { if (S.id && S.salaNum) saekjaSolu(S.salaNum, true); });
  window.addEventListener('focus', () => { if (S.id && S.salaNum) saekjaSolu(S.salaNum, true); });

  window.Verkspjald = { opna: id => { if (window.Counter) Counter.sel = id; return visa(id); }, loka: () => loka(), virkt, _S: S, sala: { samtolur: samtolurSolu, laest: salaLaest },
    eydaTaekjum, eydaVerkum, vistaKaupanda, skiptaVoru: skiptaMorgum, brottAfSolu };   // sömu leiðir fyrir borðið (78, 234)
  console.log('[430] Verkspjaldið — eitt verk, einn gluggi');
})();
/* === END VERKSPJALDIÐ === */
