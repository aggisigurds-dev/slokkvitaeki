/* === KÚTAR OG MIÐAR (597) — einn miði á hvern raunverulegan kút, og þyngdin fylgir réttri sölulínu · 29.12.2026 ===
 *
 * Agnar 29.12.2026: „hanna betur skipuleggja þegar vara er sótt úr verkstæði … stundum erfitt að breyta einhverju …
 * kemur bara 1 miði úr 2 kútum til áfyllingar 100gr x ZZ".
 *
 * MÆLT SAMA DAG
 *   · „CO₂ 100 gr." × N er ÞYNGDIN í EINN kút (22 = 2,2 kg). Sala með magn 2 gaf því 1 tæki og 1 miða, þótt tveir kútar
 *     stæðu á borðinu. Það sást hvergi í körfunni.
 *   · Miðinn úr Sölu fékk S-númer úr eigin talningu, prentaðist ÁÐUR en salan vistaðist, og 0 af 1.477 verkliðum báru
 *     slíkt númer: skönnun á miðann fann aldrei kútinn.
 *   · 37 af 132 CO₂-sölum voru mótteknar án þyngdar. Hún var svo leiðrétt á reikningnum en ekki á tækinu.
 *
 * NÚ: miðarnir koma EFTIR vistun, úr verklidunum sjálfum (pos.js → Kutar.eftirSolu). Hver ber raðnúmer tækisins,
 * þyngd (eða auða línu) og „1 af 2". Þyngdin er skráð í kg hér eða á röð kútsins í Verkspjaldinu (430 vistaThyngd).
 * Efri helmingurinn eru hrein föll (test/kutar-midar.test.cjs); neðri er miðaglugginn.
 */
(() => {
  'use strict';
  if (window.Kutar) return;

  // ── hrein föll ───────────────────────────────────────────────────────────
  const RX = /^(.*) × (\d+) \(samtals\)$/;
  const HAMARK_KG = 60;
  const grunnheiti = d => String(d || '').replace(/\s*·\s*[−-]\s*\d+(?:[.,]\d+)?\s*%\s*afsl\.?\s*$/i, '').trim();
  const erEytt = u => !!(u && (u.eytt_at || u.status === 'eytt'));
  // Vara sem er seld eftir þyngd („CO₂ 100 gr."): kg í hverri einingu, annars 0.
  const grammVara = heiti => { const m = /(?:^|\s)(\d+)\s*(?:gr|gramm)\b\.?/i.exec(String(heiti || '')); return m ? +m[1] / 1000 : 0; };
  // Þyngd grammakúts, eða null sé tækið ekki grammakútur. × 1 er sjálfgildið úr móttökunni og þýðir „óvigtað".
  // hluti: sæti í parts hafi kúturinn bæst við á verkstæðinu (78 saveNewUnitOnSale); þar býr verðið og magnið.
  function gramm(u) {
    const s = String((u && u.service) || ''), m = RX.exec(s), heiti = m ? m[1] : s.trim(), ein = grammVara(heiti);
    if (!ein) return null;
    const parts = Array.isArray(u.parts) ? u.parts : [];
    const hluti = m ? -1 : parts.findIndex(p => p && String(p.nafn || '').trim() === heiti);
    if (!m && hluti < 0) return null;
    const n = Math.max(1, m ? +m[2] : (parseInt(parts[hluti].qty, 10) || 1));
    return { heiti, n, ein, hluti, kg: Math.round(n * ein * 1000) / 1000, vigtad: n > 1 };
  }
  const kgTexti = kg => String(Math.round(kg * 100) / 100).replace('.', ',') + ' kg';
  // Innslegin kg → magn á línu. 0 = ógilt.
  function magnUrKg(texti, ein) {
    const t = String(texti == null ? '' : texti).trim().replace(',', '.');
    if (!/^\d+(\.\d+)?$/.test(t) || !(ein > 0) || +t > HAMARK_KG) return 0;
    return Math.max(0, Math.round(+(+t / ein).toFixed(6)));
  }
  // Sölulínan sem rukkar fyrir kút `id`. Fyrst sama magn, svo EINN kútur á móti EINNI línu. −1 = tvírætt eða engin
  // lína: þá er ekkert giskað (netvörður 28.12: kútur tók línu annars kúts).
  function finnaLinu(kutar, linur, id) {
    const k0 = (kutar || []).find(k => k.id === id), g0 = gramm(k0);
    if (!g0 || g0.hluti >= 0) return -1;
    const K = kutar.filter(k => !erEytt(k)).map(k => ({ id: k.id, g: gramm(k) })).filter(k => k.g && k.g.hluti < 0 && k.g.heiti === g0.heiti);
    const L = (linur || []).map((l, i) => ({ i, q: parseInt(l && l.qty, 10) || 0, d: grunnheiti(l && l.desc) })).filter(l => l.q > 0 && l.d === g0.heiti);
    const lausir = [], notadar = new Set(), svar = new Map();
    for (const q of new Set(K.map(k => k.g.n))) {
      const kn = K.filter(k => k.g.n === q), ln = L.filter(l => l.q === q);
      if (!ln.length) { lausir.push(...kn); continue; }
      if (kn.length > ln.length) { kn.forEach(k => svar.set(k.id, -1)); ln.forEach(l => notadar.add(l.i)); continue; }
      // Færri kútar en línur með sama magn, og línurnar kosta ekki það sama: ekki vitað hvor línan er kútsins.
      const verd = l => { const x = linur[l.i]; return [x.unit_price_ex_vat, x.vsk_pct, x.discount_pct || 0].join('|'); };
      if (kn.length < ln.length && new Set(ln.map(verd)).size > 1) { kn.forEach(k => svar.set(k.id, -1)); ln.forEach(l => notadar.add(l.i)); continue; }
      kn.forEach((k, j) => { svar.set(k.id, ln[j].i); notadar.add(ln[j].i); });
    }
    const eftir = L.filter(l => !notadar.has(l.i));
    if (lausir.length === 1 && eftir.length === 1) svar.set(lausir[0].id, eftir[0].i);
    return svar.has(id) ? svar.get(id) : -1;
  }
  // „CO₂ áfylling · 2,2 kg · 1 af 2". Óvigtaður kútur fær auða línu til að skrifa á.
  function midaLina(u, nr, fj) {
    const g = gramm(u), af = fj > 1 ? (nr + 1) + ' af ' + fj : '';
    if (g) {
      const teg = String(u.type || '').trim() || g.heiti.replace(/\s*\d+\s*gr\.?.*$/i, '').trim();
      return [teg + ' áfylling', g.vigtad ? kgTexti(g.kg) : '______ kg', af].filter(Boolean).join(' · ');
    }
    const thj = (/(hleðsla|yfirferð|skoðun|viðgerð|áfylling)/i.exec(String(u.service || '')) || [''])[0].toLowerCase();
    const nafn = [u.type === '—' ? '' : u.type, u.size].filter(Boolean).join(' ');
    return [nafn ? [nafn, thj].filter(Boolean).join(' ') : String(u.service || ''), af].filter(Boolean).join(' · ');
  }
  // Tæki sölunnar í röð verkanna (V1, V2 … V10), eydd ekki með.
  const vnr = j => +((/-V(\d+)$/i.exec(String((j && j.num) || '')) || [])[1] || 0);
  const rada = (verk, lidir) => (verk || []).slice().sort((a, b) => vnr(a) - vnr(b) || a.id - b.id)
    .flatMap(j => (lidir || []).filter(u => u.job_id === j.id && !erEytt(u)).sort((a, b) => a.id - b.id).map(u => ({ j, u })));

  // Tæki einnar sölu, fersk af þjóninum. Villa kastast: tómt svar má ekki líta út eins og „engin tæki".
  async function taekiSolu(num) {
    // audit-pagination:ok — verkin einnar sölu (R-NNN-V%), fáein
    const v = await DB.sb.from('verkbeidnir').select('id,num,customer,phone,verd,status').or('num.eq.' + num + ',num.like.' + num + '-V%');
    if (v.error) throw v.error;
    v.data = (v.data || []).filter(x => x.status !== 'cancelled' && x.status !== 'eytt');
    if (!v.data.length) return [];
    const l = await DB.sb.from('verklidur').select('id,job_id,serial,type,size,service,status,parts,eytt_at').in('job_id', v.data.map(x => x.id));
    if (l.error) throw l.error;
    return rada(v.data, l.data);
  }

  // ── þyngdin skráð ────────────────────────────────────────────────────────
  // Skráir n einingar á EINN kút: verkliðinn, sölulínuna hans, samtölurnar og verð verksins, í einni aðgerð.
  //  · Greidd eða send sala (eða í sendingu) breytist ALDREI: aðeins þyngdin fer á kútinn (sama regla og 430 skiptaMorgum).
  //  · Finnist línan ekki með vissu er heldur engu breytt á sölunni.
  //  · Kúturinn vistast fyrst og er skilað til baka vistist salan ekki. Bæði skrifin eru skilyrt á því sem var lesið.
  // Skilar { n, sala, astaeda: '' | 'laest' | 'olina', solunum, vidvorun }.
  let _rod = Promise.resolve();
  const vistaThyngd = (j, u, n) => { const p = _rod.then(() => vistaEina(j, u, n)); _rod = p.catch(() => {}); return p; };
  async function vistaEina(j, u, n) {
    const g = gramm(u);
    n = Math.round(+n);
    if (!g || !(n >= 1)) throw new Error('Þyngdin er ógild.');
    const sama = n === g.n;   // kúturinn ber þyngdina þegar; línan á sölunni er samt borin saman og löguð beri hún annað magn
    const num = ((/^([RK]-\d+)(?:-V\d+)?$/i.exec(String(j.num || '')) || [])[1] || '').toUpperCase();
    const S = window.Verkspjald && Verkspjald.sala;
    let s = null, upd = null, astaeda = '', eining = 0;
    if (num) {
      if (!S) throw new Error('Verkspjaldið er ekki hlaðið. Endurhladdu síðuna.');
      const r = await DB.sb.from('solur').select('*').eq('num', num).maybeSingle();
      if (r.error) throw r.error;
      s = r.data;
    }
    if (g.hluti >= 0) {
      const p = u.parts[g.hluti];
      eining = (+p.verd_an_vsk || 0) * (1 + (p.vsk_prosenta == null ? 24 : +p.vsk_prosenta) / 100);
    } else if (s) {
      const iSendingu = s.krafa_sendir_at && Date.now() - Date.parse(s.krafa_sendir_at) < 180000;
      if (S.laest(s) || !window.SaleEditor || !SaleEditor.erIPayday || SaleEditor.erIPayday(s) !== false || iSendingu) astaeda = 'laest';
      else {
        const kutar = (await taekiSolu(num)).map(x => x.u);
        const i = finnaLinu(kutar, s.linur, u.id);
        if (i < 0) astaeda = 'olina';
        else {
          const l = s.linur[i];
          eining = (+l.unit_price_before_discount_ex_vat || +l.unit_price_ex_vat || 0) * (1 + (l.vsk_pct == null ? 24 : +l.vsk_pct) / 100);
          if ((parseInt(l.qty, 10) || 0) !== n) upd = S.samtolur(s, s.linur.map((x, k) => k === i ? Object.assign({}, x, { qty: n }) : x));
        }
      }
    }
    const ny = g.hluti >= 0 ? { parts: u.parts.map((p, k) => k === g.hluti ? Object.assign({}, p, { qty: n }) : p) }
      : { service: g.heiti + ' × ' + n + ' (samtals)' };
    const fyrri = g.hluti >= 0 ? { parts: u.parts } : { service: u.service };
    const skilyrt = (q, x) => x.parts ? q.eq('parts', JSON.stringify(x.parts)) : q.eq('service', x.service);
    const rk = sama ? { data: u } : await skilyrt(DB.sb.from('verklidur').update(ny).eq('id', u.id), fyrri).select('id').maybeSingle();
    if (rk.error || !rk.data) throw new Error((rk.error && rk.error.message) || 'Kútnum var breytt annars staðar. Opnaðu verkið aftur.');
    let sala = null;
    if (upd) {
      let q = DB.sb.from('solur').update(upd).eq('id', s.id).is('paid_at', null).is('krafa_sent_at', null).is('invoiced_at', null).is('dk_invoice_id', null);
      q = s.updated_at == null ? q.is('updated_at', null) : q.eq('updated_at', s.updated_at);
      let rs;
      try { rs = await q.select('*').maybeSingle(); } catch (e) { rs = { error: e }; }
      if (rs.error || !rs.data) {
        const til = sama ? { data: u } : await skilyrt(DB.sb.from('verklidur').update(fyrri).eq('id', u.id), ny).select('id').maybeSingle();
        if (til.error || !til.data) Object.assign(u, ny);   // svo „Skráðu hana aftur“ gangi upp
        throw new Error('Salan ' + num + ' vistaðist ekki (' + ((rs.error && rs.error.message) || 'henni var breytt á sama tíma') + '). ' +
          (til.error || !til.data ? 'ATH: kúturinn stendur á nýju þyngdinni. Skráðu hana aftur.' : 'Ekkert breyttist.'));
      }
      sala = rs.data;
    }
    Object.assign(u, ny);
    const job = window.DB && DB.getJob ? DB.getJob(j.id) : null, cu = job && (job.units || []).find(x => x.id === u.id);
    if (cu && cu !== u) Object.assign(cu, ny);
    // Verð verksins: mismunurinn lagður við, svo byrjunargjaldið sem er innifalið í því standi (sama og 142).
    let vidvorun = '';
    const munur = Math.round((n - g.n) * eining);
    if (!astaeda && munur) {
      const rv = await DB.sb.from('verkbeidnir').select('verd').eq('id', j.id).maybeSingle();
      const verd = rv.data ? Math.max(0, (+rv.data.verd || 0) + munur) : 0;
      const ru = rv.error || !rv.data ? { error: rv.error || new Error('verkið fannst ekki') } : await DB.sb.from('verkbeidnir').update({ verd }).eq('id', j.id);
      if (ru.error) vidvorun = 'Þyngdin vistaðist, en verðið á verkinu ' + (j.num || '') + ' uppfærðist ekki.';
      else { j.verd = verd; if (job) job.verd = verd; }
    }
    if (sala) { try { document.dispatchEvent(new CustomEvent('sale-edited', { detail: { id: s.id } })); } catch (_) {} }
    return { n, sala, astaeda, solunum: num, vidvorun };
  }
  // Ein setning um niðurstöðuna, fyrir toast.
  const svarTexti = (r, kg) => r.vidvorun || (kgTexti(kg) + ' skráð' + (r.astaeda === 'laest' ? ' á kútinn. Reikningurinn ' + r.solunum + ' er greiddur eða sendur og stendur óbreyttur'
    : r.astaeda === 'olina' ? ' á kútinn. Línan á ' + r.solunum + ' fannst ekki með vissu: lagaðu hana í „Breyta línum“' : ''));

  // Gamli vaninn var að slá inn fjölda 100 g eininga: „22" átti við 2,2 kg. Yfir 10 kg í einum kút er spurt.
  async function staerdOk(n, ein) {
    const kg = n * ein;
    if (kg <= 10) return true;
    const m = kgTexti(kg) + ' í einum kút?\n\nEf þú áttir við ' + kgTexti(kg / 10) + ', ýttu á „Laga“ og skráðu ' + kgTexti(kg / 10).replace(' kg', '') + '.';
    return (window.Confirm && Confirm.show) ? !!(await Confirm.show(m, { okText: 'Já, ' + kgTexti(kg), cancelText: 'Laga', varlega: true })) : window.confirm(m);
  }

  // ── miðaglugginn ─────────────────────────────────────────────────────────
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (m, villa) => { try { if (window.Toast && Toast.show) Toast.show(m, villa ? 'err' : undefined); } catch (_) {} };
  const LENGDIR = [50, 70, 90, 100];
  const lengdNu = () => { let v = 0; try { v = +AppSettings.path('prentun.midi_lengd_mm'); } catch (_) {} return LENGDIR.includes(v) ? v : 70; };
  const CSS = `
:host{all:initial}*{box-sizing:border-box}
.ov{position:fixed;inset:0;z-index:100060;background:rgba(8,10,14,.62);overflow:auto;padding:24px 16px;font:14px/1.35 "IBM Plex Sans",system-ui,"Segoe UI",sans-serif;color:#11141c}
.g{max-width:940px;margin:0 auto;background:#f1f4f7;border:1px solid #000;border-radius:14px;box-shadow:0 40px 80px -24px rgba(0,0,0,.75);overflow:hidden;container-type:inline-size}
.haus{display:flex;align-items:center;gap:12px;padding:12px 14px 12px 18px;color:#fff;background:#172435}
.haus>div{flex:1;min-width:0}
h2{margin:0;font:800 18px/1.2 "JetBrains Mono",ui-monospace,monospace}
.u{margin:3px 0 0;font-weight:600;font-size:15px;color:#e2e8f0;overflow-wrap:anywhere}
button,input{font:inherit;color:inherit}
button{cursor:pointer;min-height:44px;border-radius:9px;border:1px solid #aab4c0;background:linear-gradient(180deg,#fdfdfe,#e3e7ee);padding:0 14px;font-weight:650;color:#1f2530}
button:focus-visible,input:focus-visible{outline:3px solid #c98a14;outline-offset:1px}
.x{width:44px;padding:0;font-size:22px;flex:none;background:#243449;color:#fff;border-color:#8291a2}
.efst{display:grid;grid-template-columns:150px minmax(0,1fr) 372px;gap:10px 16px;align-items:center;padding:14px 16px;background:#fff;border-bottom:1px solid #c6d1dd}
.tala{font:800 32px/1.05 "Playfair Display",Georgia,serif}.tala small{display:block;font:600 13px/1.3 system-ui,sans-serif;color:#4c5b6d;margin-top:4px}
.ollb{background:none;border:0;padding:0;text-decoration:underline;font-size:13px}
.syn{background:#dfe6ee;border-radius:8px;padding:10px;display:flex;justify-content:center;min-width:0}
.midi{display:flex;gap:8px;align-items:center;background:#fff;border:1px solid #7d8896;padding:3px 8px;height:74px;width:270px;max-width:100%;color:#000;font-family:Arial,sans-serif}
.midi img{width:64px;height:64px;transform:rotate(90deg);image-rendering:pixelated;flex:none}
.midi div{min-width:0;flex:1}
.midi p{margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}
.midi .n{font-size:16px;font-weight:800}.midi .s{font-weight:600}.midi .l{font-weight:700}.midi .r{font-family:"JetBrains Mono",monospace;font-size:11px}
.still{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px}
.still span.m{display:block;font-size:12px;font-weight:650;color:#4c5b6d;margin-bottom:3px}
.simi input{width:100%;height:44px;border:1px solid #7d8896;border-radius:8px;background:#fff;padding:0 10px;font-weight:650}
.len div{display:flex;gap:3px}.len button{padding:0;width:44px;font-size:13px}
.len button[aria-pressed=true]{background:#1c1e23;color:#fff;border-color:#1c1e23}
.adg{grid-column:1/-1;display:flex;gap:8px}
.pr{flex:1;min-height:52px;background:#a43c08;border-color:#7d2c04;color:#fff;font-weight:750;font-size:16px}
.pr:disabled{background:#e3e9ef;color:#4d5c6c;border-color:#c7d2dd;cursor:default}
.kort{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px 16px}
.kort.eitt{grid-template-columns:1fr}
.k{display:flex;align-items:center;gap:8px;background:#fff;border:1px solid #c6d1dd;border-radius:10px;padding:5px 8px 5px 12px;min-height:58px}
.k.syndur{border-color:#172435;box-shadow:inset 0 0 0 1px #172435}
.k label.v{display:flex;align-items:center;gap:11px;flex:1;min-width:0;min-height:44px;font-weight:700;cursor:pointer}
.k label.v small{display:block;font-weight:600;font-size:12px;color:#4c5b6d}
.k input[type=checkbox]{width:22px;height:22px;accent-color:#1c1e23;flex:none;margin:0}
.kg{display:flex;align-items:center;gap:6px;font-weight:650;white-space:nowrap}
.kg input{width:96px;height:46px;border:1px solid #7d8896;border-radius:8px;background:#fff;padding:0 10px;text-align:right;font-weight:750;font-size:17px}
.kg.vantar input{border-color:#a66913;background:#fff2d5}.kg input::placeholder{color:#7a4a08;opacity:1;font-size:15px}
.vk{margin:0;padding:0 16px 12px}.vk button{width:100%;background:#fff;border-style:dashed;border-color:#7d8896}
@container (max-width:760px){.efst{grid-template-columns:1fr;padding:12px}.tala small{display:inline;margin-left:8px}.kort{grid-template-columns:1fr;padding:10px 12px}.vk{padding:0 12px 10px}.still{grid-template-columns:1fr}}
@container (min-width:380px) and (max-width:760px){.still{grid-template-columns:minmax(0,1fr) auto}}
@media(max-width:760px){.ov{padding:0}.g{border-radius:0;border:0;min-height:100%}}
`;
  let _loka = null;

  // items: [{ j: verk, u: verkliður }]. Þyngd vistast þegar farið er úr reitnum; prentun bíður eftir henni.
  async function midar(items, o) {
    o = o || {};
    const Q = window.QrLabelCustomer;
    if (!Q || !Q.buildPrintLabel || !Q.openPrintWindow || !Q.qrPNG) { alert('QR-miðakerfið er ekki hlaðið. Endurhladdu síðuna.'); return; }
    if (_loka) _loka();
    const nafn = String(items[0].j.customer || '').trim() || '—', fj = items.length;
    let simi = String((items.find(x => String(x.j.phone || '').trim()) || { j: {} }).j.phone || '').trim(), lengd = lengdNu(), prentar = false, syndur = 0;
    const host = document.createElement('div'); host.id = '_kutar-midar';
    const rot = host.attachShadow({ mode: 'open' });
    const erG = items.some(x => gramm(x.u)), ritill = erG && o.num && window.SaleEditor && SaleEditor.openFromJob;
    rot.innerHTML = '<style>' + CSS + '</style><div class="ov"><div class="g" role="dialog" aria-modal="true" aria-label="Prenta miða">' +
      '<div class="haus"><div><h2>' + esc(o.num || 'Miðar') + '</h2><p class="u">' + esc(nafn) + '</p></div><button type="button" class="x" data-a="loka" aria-label="Loka">×</button></div>' +
      '<div class="efst"><div class="tala"><span class="fjm"></span><small>' + fj + (erG ? (fj === 1 ? ' kútur' : ' kútar') : ' tæki') + '</small>' + (fj > 2 ? '<button type="button" class="ollb" data-a="oll"></button>' : '') + '</div>' +
      '<div class="syn"><div class="midi"><img alt="QR" hidden><div><p class="n">' + esc(nafn) + '</p><p class="s"></p><p class="l"></p><p class="r"></p></div></div></div>' +
      '<div class="still"><label class="simi"><span class="m">Sími á miða og verki</span><input data-k="simi" type="tel" value="' + esc(simi) + '" placeholder="vantar"></label>' +
      '<div class="len" role="group" aria-label="Lengd miða í mm"><span class="m">Lengd, mm</span><div>' + LENGDIR.map(n => '<button type="button" data-a="lengd" data-n="' + n + '" aria-pressed="' + (n === lengd) + '">' + n + '</button>').join('') + '</div></div>' +
      '<div class="adg"><button type="button" data-a="loka">Loka</button><button type="button" class="pr" data-a="prenta"></button></div></div></div>' +
      '<div class="kort' + (fj > 1 ? '' : ' eitt') + '">' + items.map((x, i) => {
        const g = gramm(x.u), h = g ? g.heiti : ([x.u.type === '—' ? '' : x.u.type, x.u.size].filter(Boolean).join(' ') || x.u.service || 'Tæki');
        return '<div class="k" data-i="' + i + '"><label class="v"><input type="checkbox" checked data-k="velja"><span>' + esc(h) + '<small>' + (i + 1) + ' af ' + fj + ' · ' + esc(x.u.serial || '') + '</small></span></label>' +
          (g ? '<label class="kg"><input data-k="kg" inputmode="decimal" autocomplete="off" placeholder="óvigtað" aria-label="Þyngd í kút ' + (i + 1) + ' í kílóum"> kg</label>' : '') + '</div>';
      }).join('') + '</div>' +
      (o.umfram && window.QrLabelCustomer ? '<p class="vk"><button type="button" data-a="umfram">' + (o.umfram === 1 ? 'Eitt tæki er' : o.umfram + ' tæki eru') + ' án verks: prenta miða fyrir ' + (o.umfram === 1 ? 'það' : 'þau') + '</button></p>' : '') +
      (ritill ? '<p class="vk"><button type="button" data-a="ritill">Vantar kút? Opna söluna og bæta við línu</button></p>' : '') + '</div></div>';
    document.body.appendChild(host);
    const $ = (s, r) => (r || rot).querySelector(s), kort = [...rot.querySelectorAll('.k')], valin = () => kort.filter(k => $('[data-k=velja]', k).checked);
    let myndir = [];
    const setjaKg = k => { const inp = $('[data-k=kg]', k); if (!inp) return; const g = gramm(items[+k.dataset.i].u); inp.value = g.vigtad ? kgTexti(g.kg).replace(' kg', '') : ''; inp.parentNode.classList.toggle('vantar', !g.vigtad); };
    kort.forEach(setjaKg);
    const texti = () => {   // aðeins textahnútar og klasar breytast; reitir, fókus og skrun standa kyrr
      const x = items[syndur], n = valin().length, p = $('.pr'), im = $('.midi img'), o = $('.ollb');
      $('.s').textContent = simi; $('.l').textContent = midaLina(x.u, syndur, fj); $('.r').textContent = x.u.serial || '';
      if (myndir[syndur]) { im.src = myndir[syndur]; im.hidden = false; }
      kort.forEach((k, i) => k.classList.toggle('syndur', i === syndur && fj > 1));
      $('.fjm').textContent = n + (n === 1 ? ' miði' : ' miðar');
      if (o) o.textContent = n ? 'Taka öll af' : 'Velja öll';
      p.textContent = 'Prenta ' + n + ' miða'; p.disabled = !n || prentar;
    };
    texti();
    const qr = (async () => {
      await Q.ensureQRLib();
      myndir = await Promise.all(items.map(x => x.u.serial ? Q.qrPNG(x.u.serial, 320) : ''));
      if (host.isConnected) texti();
    })();
    qr.catch(() => {});
    const loka = _loka = () => { document.removeEventListener('keydown', esk, true); host.remove(); if (_loka === loka) _loka = null; };
    const esk = e => { if (e.key === 'Escape' && !document.getElementById('_cfm-dialog')) {   // spurning ofan á glugganum á takkann
      e.stopPropagation(); loka(); } };
    document.addEventListener('keydown', esk, true);

    let bid = Promise.resolve(), villaKl = 0;   // vistanir sem prentunin bíður eftir, og hvenær síðast var hætt við eða villa
    async function vistaKg(inp, i) {
      const { j, u } = items[i], g = gramm(u), t = inp.value.trim(), setja = () => setjaKg(kort[i]);
      if (!t) { setja(); return true; }
      const n = magnUrKg(t, g.ein);
      if (!n) { alert('„' + t + '“ er ekki gild þyngd. Skráðu kílóin, t.d. 2,2.'); setja(); return false; }
      if (!(await staerdOk(n, g.ein))) { setja(); return false; }
      try { const r = await vistaThyngd(j, u, n); setja(); texti(); toast(svarTexti(r, gramm(u).kg), !!r.vidvorun); return true; }
      catch (e) { alert('Þyngdin vistaðist ekki. ' + (e.message || e)); setja(); return false; }
    }
    async function vistaSima(ny) {
      const ids = items.map(x => x.j.id);
      const r = await DB.sb.from('verkbeidnir').update({ phone: ny }).in('id', ids);
      if (r.error) { alert('Síminn vistaðist ekki á verkið: ' + r.error.message); return false; }
      items.forEach(x => { x.j.phone = ny; const c = DB.getJob && DB.getJob(x.j.id); if (c) c.phone = ny; });
      return true;
    }
    const baeta = f => { const v = f.then(ok => { if (!ok) villaKl = Date.now(); }); bid = Promise.all([bid, v]); };
    rot.addEventListener('change', e => {
      const k = e.target.dataset.k, i = +(e.target.closest('.k') || { dataset: {} }).dataset.i;
      if (k === 'velja') texti();
      else if (k === 'kg') baeta(vistaKg(e.target, i));
      else if (k === 'simi') { const ny = e.target.value.trim(); if (ny !== simi) { simi = ny; texti(); baeta(vistaSima(ny)); } }
    });
    const syna = e => { const k = e.target.closest && e.target.closest('.k'); if (k && +k.dataset.i !== syndur) { syndur = +k.dataset.i; texti(); } };
    rot.addEventListener('focusin', syna);
    rot.addEventListener('keydown', e => {   // Enter: næsti þyngdarreitur, svo Prenta
      if (e.key !== 'Enter' || e.target.dataset.k !== 'kg') return;
      e.preventDefault();
      const r = [...rot.querySelectorAll('[data-k=kg]')]; (r[r.indexOf(e.target) + 1] || $('.pr')).focus();
    });
    let nidri = 0;   // hvenær fingurinn fór niður: innsláttur sem lokast við sama smell og mistekst stöðvar prentun, eldri villa ekki
    rot.addEventListener('pointerdown', () => { nidri = Date.now(); }, true);
    rot.addEventListener('click', async e => {
      const b = e.target.closest('[data-a]');
      if (!b || b.disabled) return;
      if (b.dataset.a === 'loka') { loka(); return; }
      if (b.dataset.a === 'umfram') { await bid; loka(); QrLabelCustomer.open(o.kunni, o.umfram); return; }
      if (b.dataset.a === 'ritill') { await bid; loka(); SaleEditor.openFromJob(items[0].j.num); return; }
      if (b.dataset.a === 'oll') { const a = !valin().length; kort.forEach(k => { $('[data-k=velja]', k).checked = a; }); texti(); return; }
      if (b.dataset.a === 'lengd') {
        lengd = +b.dataset.n;
        rot.querySelectorAll('[data-a=lengd]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.n === lengd)));
        try { await AppSettings.save({ prentun: { midi_lengd_mm: lengd } }); } catch (_) {}
        return;
      }
      prentar = true; texti();
      try {
        const smellt = Date.now();
        await bid;
        if (villaKl >= (e.detail ? nidri : smellt)) return;   // smellurinn sjálfur lokaði reitnum og innslátturinn gekk ekki: ekkert prentast með rangri þyngd
        await qr;
        const html = valin().map(k => { const i = +k.dataset.i, x = items[i]; return Q.buildPrintLabel({ qrDataUrl: myndir[i], name: nafn, phone: simi, serial: x.u.serial || '', extra: midaLina(x.u, i, fj) }); });
        Q.openPrintWindow(html.join(''), lengd);
        loka();
      } catch (err) { alert('Miðarnir prentuðust ekki. ' + (err.message || err)); }
      finally { prentar = false; if (host.isConnected) texti(); }
    });
    ($('.kg.vantar input') || $('.pr')).focus({ preventScroll: true });
  }

  // pos.js kallar hingað þegar salan OG verkin eru vistuð og hakað var við miða í greiðsluglugganum (07).
  async function eftirSolu(o) {
    let t;
    try { t = await taekiSolu(o.num); }
    catch (e) { alert('Salan ' + o.num + ' er vistuð, en ekki náðist í tækin til að prenta miða. Opnaðu verkið á Verkstæði og veldu Prenta.'); return; }
    const fj = Math.max(1, +o.fjoldi || 1);
    if (t.length) { await midar(t, { num: o.num, umfram: Math.max(0, fj - t.length), kunni: o.kunni }); return; }
    if (window.QrLabelCustomer && QrLabelCustomer.open) QrLabelCustomer.open(o.kunni, fj);   // engin verk: gamli miðinn með S-númeri og sama fjölda og áður
  }

  window.Kutar = { gramm, grammVara, kgTexti, magnUrKg, finnaLinu, midaLina, rada, taekiSolu, vistaThyngd, svarTexti, staerdOk, midar, eftirSolu };
})();
/* === END KÚTAR OG MIÐAR === */
