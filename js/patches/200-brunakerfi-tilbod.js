/* === BRUNAKERFI TILBOÐ (offer calculator) v1 ===
   Verðútreikningur / tilboð fyrir brunaviðvörunarkerfi, opnað af "📋 Tilboð"
   hnappnum á Brunakerfisþjónustu (patch 147).

   • Verðskrá brunaviðvörunarkerfa (skoðunarliðir) — verð ÁN vsk.
   • Hver lína: magn × einingaverð (án vsk) − afsláttur% = línusamtals.
   • Heildarafsláttur% + VSK 24% → samtals m. vsk.
   • Slá inn viðskiptavin, Brunahólf/Slökkvitæki logo eins og önnur tilboð.
   • Vista → geymt í AppSettings.brunakerfi_tilbod (samhæft milli tækja) og
     birtist sem endur-breytanlegt tilboð neðst á síðunni.
   • Prenta PDF (iframe + window.print).
*/
(() => {
  if (window.BrunakerfiTilbod) return;

  const KEY = 'brunakerfi_tilbod';
  const VSK = 0.24;

  // Verð ÁN vsk (ISK) — úr Verðskrá brunaviðvörunarkerfa.
  // Akstur stendur EFST og utan „Skoðun á …"-raðarinnar: hann er ekki skoðunarliður
  // og á að vera fyrsti hluturinn sem sést, ekki grafinn í 40 línum (Agnar 17.09.2026:
  // „ég þarf að bæta inn Akstri inn á þetta, en ekki til slíkur liður"). Verðið kemur
  // frá honum — 3.500 án vsk; það er líka ritanlegt í reitnum eins og aðrar línur.
  // Mælt um leið: ENGIN brunakerfis-sala 2026 bar akstursline, svo þetta er nýtt verð
  // en ekki breyting á neinu sem fyrir var. Verðskrárformið (patch 150) er ósnert.
  const PRICE_LIST = [
    ['Akstur', 3500],
    ['Samantekt og gerð skoðunarskýrslu', 16670],
    ['Skoðun á aðalafli og varaafli', 1210],
    ['Skoðun á aðalstöð brunaviðvörunarkerfis', 10080],
    ['Skoðun á bjöllum / sírenum', 1210],
    ['Skoðun á boðbúnaði / úthringibúnaði', 4040],
    ['Skoðun á gaumljósi', 1210],
    ['Skoðun á geislaskynjara', 15190],
    ['Skoðun á handboðum', 1210],
    ['Skoðun á hitaskynjunarstreng', 9810],
    ['Skoðun á inngangsstýringu fyrir úðakerfi', 2020],
    ['Skoðun á logaskynjurum', 1750],
    ['Skoðun á NH3 (ammóníak) skynjara', 15190],
    ['Skoðun á prentarabúnaði', 950],
    ['Skoðun á rakaþéttum handboðum', 1480],
    ['Skoðun á reyk- hitaskynjurum 6-9m hæð', 2020],
    ['Skoðun á reyk- hitaskynjurum að 6m hæð', 1210],
    ['Skoðun á reyk- hitaskynjurum yfir 9m hæð', 4040],
    ['Skoðun á reyklosunarstöð', 10080],
    ['Skoðun á reyksogsop í reyksogskerfi', 4040],
    ['Skoðun á reyksogsstöð', 10080],
    ['Skoðun á segullæsingu', 1210],
    ['Skoðun á skynjara ofan lofts', 4040],
    ['Skoðun á stjórnstöð slökkvikerfis', 10080],
    ['Skoðun á stokkaskynjara', 8740],
    ['Skoðun á stýrieiningum fyrir inn- og útgangsmerki', 2020],
    ['Skoðun á útgangsstýringu fyrir glugga', 2020],
    ['Skoðun á útgangsstýringu fyrir hurðaaflæsingar', 2020],
    ['Skoðun á útgangsstýringu fyrir loftræsingu', 2020],
    ['Skoðun á útgangsstýringu fyrir reyklúgur', 2020],
    ['Skoðun á útgangsstýringu fyrir reyksog', 2020],
    ['Skoðun á útstöð brunaviðvörunakerfis', 2420],
    ['Skoðun á viðvörunarsökkli með sírenu', 680],
    ['Skoðun á yfirlitsmynd og þjónustubók', 1750],
  ];

  // 02.11.2026 (Agnar: „láttu 200-tilboðið lesa verðin úr verðlistanum … bættu við vinnu og því öllu"): tilboðið
  // les SAMA verðlista og brunakerfisskýrslan og Brunak.-verðglugginn (273 priceItems → app_settings.
  // brunakerfi_verdlisti) — vinna og vörur með. Mælt sama dag: harðkóðaði listinn hér að ofan vék frá verðlistanum
  // í akstri (3.500 / 3.000) og hæðarlínunum, og átti hvorki vinnu né vörur. Hann er nú aðeins varaleið ef 273
  // er ekki hlaðinn. Akstur stendur efst eins og áður (17.09.2026).
  function verdskra() {
    let L = null;
    try { const BK = window.BrunakerfiSkyrsla; if (BK && BK.priceItems) L = BK.priceItems(); } catch (_) {}
    if (!Array.isArray(L) || !L.length) return PRICE_LIST;
    const out = L.filter(it => it && String(it.name || '').trim()).map(it => [String(it.name).trim(), Number(it.price) || 0]);
    return out.filter(x => x[0] === 'Akstur').concat(out.filter(x => x[0] !== 'Akstur'));
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function fmtKr(n) {
    const v = Math.round(Number(n) || 0);
    return v.toLocaleString('is-IS').replace(/,/g, '.') + ' kr';
  }
  function todayISO() { return new Date().toISOString().slice(0, 10); }
  function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso); if (isNaN(d)) return iso;
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
  }
  const branding = () => (window.AppSettings && window.AppSettings.path && window.AppSettings.path('branding')) || {};
  const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
  // grouped number (16670 → "16.670") + parser that ignores thousand-dots
  const grp = n => { const v = Math.round(Number(n) || 0); return v.toLocaleString('is-IS').replace(/,/g, '.'); };
  const pn = v => { const s = String(v == null ? '' : v).replace(/[.\s]/g, '').replace(',', '.'); const n = parseFloat(s); return isFinite(n) ? n : 0; };
  // Brunahólf litir: svart · rautt · appelsínugult
  const BRAND = { black: '#1b1b1b', red: '#C0341D', orange: '#F07A1E' };

  function getOffers() {
    const a = (window.AppSettings && window.AppSettings.path && window.AppSettings.path(KEY)) || [];
    return Array.isArray(a) ? a.slice() : [];
  }
  async function saveOffers(arr) {
    if (!window.AppSettings || !window.AppSettings.save) { alert('Vista ekki tiltæk (AppSettings vantar)'); return false; }
    // 16.12.2026 (579): breytist KÚNNINN á vistuðu tilboði vistast það sem NÝTT (tilboðið til fyrri kúnna stendur óbreytt) og hver
    // vistun býr til óbreytanlegt afrit á Skjölum kúnnans. Bilun í þessu má aldrei stöðva vistunina sjálfa.
    let v = null, utkoma = arr;
    if (window.TilbodAfrit) { try { v = window.TilbodAfrit.vernda(getOffers(), arr); utkoma = v.arr; } catch (e) { console.warn('[200] vörn', e); v = null; utkoma = arr; } }
    const ok = await window.AppSettings.save({ [KEY]: utkoma });
    if (ok !== false && v) window.TilbodAfrit.eftirVistun('brunakerfi', v, (t, o) => offerHtml(o));
    return ok;
  }

  // ---- compute totals from a list of {magn, verd, afsl} + total discount ----
  function compute(lines, totalDiscPct) {
    // 17.09.2026: brúttó og línuafsláttur reiknuð sér svo fóturinn geti SÝNT
    // afsláttinn. Áður sást aðeins nettó-talan og Agnar hélt (eðlilega) að
    // línuafslátturinn hefði ekki skilað sér — hann var réttur en ósýnilegur.
    let brutto = 0, subAn = 0;
    lines.forEach(l => {
      const b = num(l.magn) * num(l.verd);
      brutto += b;
      subAn += b * (1 - num(l.afsl) / 100);
    });
    const td = Math.max(0, Math.min(100, num(totalDiscPct)));
    const anAfter = subAn * (1 - td / 100);
    const vsk = anAfter * VSK;
    return { brutto, lina_kr: brutto - subAn, sub_an: subAn, disc_kr: subAn - anAfter, an: anAfter, vsk, m_vsk: anAfter + vsk };
  }

  // ====================== EDITOR MODAL ======================
  function open(existing) {
    document.getElementById('_bt-modal')?.remove();
    const offer = existing ? JSON.parse(JSON.stringify(existing)) : null;
    const cust = (offer && offer.customer) || {};
    // build initial per-row state, merging saved lines by name
    const savedByName = {};
    (offer && offer.lines || []).forEach(l => { savedByName[l.n] = l; });
    const listi = verdskra();
    const rows = listi.map(([n, p]) => {
      const s = savedByName[n];
      return { n, verd: s ? s.verd : p, magn: s ? s.magn : 0, afsl: s ? s.afsl : 0, stakt: !!(s && s.stakt), def: p };
    });
    // Vistuð lína sem er ekki (lengur) í verðlistanum — eigin lína eða liður sem var endurnefndur — fylgir tilboðinu
    // neðst. Annars hyrfi hún þegjandi úr vistuðu tilboði við næstu vistun.
    const iListanum = new Set(listi.map(x => x[0]));
    (offer && offer.lines || []).forEach(l => { if (!iListanum.has(l.n)) rows.push({ n: l.n, verd: l.verd, magn: l.magn, afsl: l.afsl, stakt: !!l.stakt, def: l.verd, eigin: true }); });
    const totalDisc = offer ? (offer.total_disc || 0) : 0;

    const ov = document.createElement('div');
    ov.id = '_bt-modal';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:99999;display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:24px 12px';
    const rodHtml = (r, i) => `
      <tr data-i="${i}">
        <td style="padding:5px 8px;font-size:12px;color:#0f172a">${esc(r.n)}${r.eigin ? ' <small style="color:#94a3b8">· aðeins í tilboðinu</small>' : ''}</td>
        <td style="padding:5px 4px;text-align:center"><input data-f="stakt" type="checkbox"${r.stakt ? ' checked' : ''} title="Stakt verð — línan fer á tilboðið sem einingarverð, án magns" aria-label="Stakt verð: ${esc(r.n)}" style="appearance:auto;-webkit-appearance:checkbox;width:16px;height:16px;margin:0;padding:0;accent-color:#C0341D;cursor:pointer"></td>
        <td style="padding:5px 6px"><input data-f="magn" type="number" min="0" step="1" value="${r.magn || ''}" placeholder="0" style="width:62px;padding:5px 6px;border:1px solid #cbd5e1;border-radius:6px;font:inherit;font-size:12px;text-align:right"></td>
        <td style="padding:5px 6px"><input data-f="verd" type="text" inputmode="numeric" value="${grp(r.verd)}" style="width:94px;padding:5px 6px;border:1px solid #e0a58f;border-radius:6px;font:inherit;font-size:12px;text-align:right;font-weight:600;color:#C0341D"></td>
        <td style="padding:5px 6px"><input data-f="afsl" type="number" min="0" max="100" step="1" value="${r.afsl || ''}" placeholder="0" style="width:54px;padding:5px 6px;border:1px solid #cbd5e1;border-radius:6px;font:inherit;font-size:12px;text-align:right"></td>
        <td data-cell="line" style="padding:5px 8px;font-size:12px;text-align:right;font-variant-numeric:tabular-nums;font-weight:600;color:#0f172a;white-space:nowrap">—</td>
      </tr>`;
    const rowHtml = rows.map(rodHtml).join('');

    ov.innerHTML = `
      <div style="background:#fff;border-radius:14px;max-width:920px;width:100%;box-shadow:0 24px 60px rgba(0,0,0,.3);margin:auto">
        <div style="display:flex;justify-content:space-between;align-items:center;padding:15px 20px;background:linear-gradient(95deg,#1b1b1b 0%,#3a1d14 55%,#C0341D 120%);border-bottom:3px solid #F07A1E;position:sticky;top:0;border-radius:14px 14px 0 0;z-index:2">
          <h2 style="margin:0;font-size:17px;color:#fff;display:flex;align-items:center;gap:8px">🔥 Tilboð — Brunaviðvörunarkerfi${offer ? ' <span style="font-size:12px;color:#fbbf24;font-weight:400">· breyti vistuðu</span>' : ''}</h2>
          <button id="_bt-x" type="button" style="border:none;background:rgba(255,255,255,.16);border-radius:8px;width:32px;height:32px;cursor:pointer;font-size:18px;color:#fff">×</button>
        </div>
        <div style="padding:18px 20px">
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-bottom:16px">
            <label style="font-size:11px;color:#64748b;font-weight:700">Viðskiptavinur<input id="_bt-nafn" type="text" value="${esc(cust.nafn || '')}" placeholder="Nafn fyrirtækis" style="width:100%;margin-top:3px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:7px;font:inherit;font-size:13px;box-sizing:border-box"></label>
            <label style="font-size:11px;color:#64748b;font-weight:700">Kennitala<input id="_bt-kt" type="text" value="${esc(cust.kennitala || '')}" placeholder="000000-0000" style="width:100%;margin-top:3px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:7px;font:inherit;font-size:13px;box-sizing:border-box"></label>
            <label style="font-size:11px;color:#64748b;font-weight:700">Dagsetning<input id="_bt-date" type="date" value="${esc((offer && offer.date) || todayISO())}" style="width:100%;margin-top:3px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:7px;font:inherit;font-size:13px;box-sizing:border-box"></label>
            <label style="font-size:11px;color:#64748b;font-weight:700;grid-column:1 / -1">Heimilisfang<input id="_bt-addr" type="text" value="${esc(cust.heimilisfang || '')}" placeholder="Heimilisfang" style="width:100%;margin-top:3px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:7px;font:inherit;font-size:13px;box-sizing:border-box"></label>
            <label style="font-size:11px;color:#64748b;font-weight:700;grid-column:1 / -1">Nánari skil (valfrjálst)<textarea id="_bt-skyring" rows="3" placeholder="Það sem á að koma fram í tilboðinu — umfang, fyrirvarar, hvað er innifalið…" style="width:100%;margin-top:3px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:7px;font:inherit;font-size:13px;font-weight:400;color:#0f172a;resize:vertical">${esc(offer && offer.skyring || '')}</textarea></label>
          </div>
          <div style="overflow:auto;border:1px solid #e2e8f0;border-radius:10px;max-height:42vh">
            <table style="width:100%;border-collapse:collapse">
              <thead><tr style="position:sticky;top:0;background:#fbeee7;z-index:1;border-bottom:2px solid #F07A1E">
                <th style="text-align:left;padding:8px;font-size:10px;color:#1b1b1b;text-transform:uppercase;letter-spacing:.04em;font-weight:800">Liður</th>
                <th style="text-align:center;padding:8px 4px;width:30px" title="Stök verð: hakaðar línur fara á tilboðið sem einingarverð, án magns"><input id="_bt-stakt-allt" type="checkbox" aria-label="Haka við allar línur sem stök verð" style="appearance:auto;-webkit-appearance:checkbox;width:16px;height:16px;margin:0;padding:0;accent-color:#C0341D;cursor:pointer"></th>
                <th style="text-align:right;padding:8px;font-size:10px;color:#1b1b1b;text-transform:uppercase;font-weight:800">Magn</th>
                <th style="text-align:right;padding:8px;font-size:10px;color:#C0341D;text-transform:uppercase;font-weight:800">Verð án vsk</th>
                <th style="text-align:right;padding:8px;font-size:10px;color:#1b1b1b;text-transform:uppercase;font-weight:800;white-space:nowrap">Afsl % <input id="_bt-afsl-allt" type="number" min="0" max="100" step="1" placeholder="allar" title="Afsláttur á allar línur — afritast niður; hverri línu má breyta eða stroka út á eftir" aria-label="Afsláttur á allar línur" style="width:52px;margin-left:4px;padding:3px 5px;border:1px solid #cbd5e1;border-radius:5px;font:inherit;font-size:11px;font-weight:600;text-transform:none;text-align:right;background:#fff"></th>
                <th style="text-align:right;padding:8px;font-size:10px;color:#1b1b1b;text-transform:uppercase;font-weight:800">Samtals án vsk</th>
              </tr></thead>
              <tbody id="_bt-tbody">${rowHtml}</tbody>
            </table>
          </div>
          <div id="_bt-ny" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:8px;padding:9px 10px;border:1px dashed #cbd5e1;border-radius:10px">
            <input id="_bt-ny-nafn" type="text" placeholder="Ný lína, t.d. Uppsetning á skynjara" aria-label="Heiti nýrrar línu" style="flex:1 1 240px;min-width:0;padding:7px 9px;border:1px solid #cbd5e1;border-radius:6px;font:inherit;font-size:12.5px">
            <input id="_bt-ny-verd" type="text" inputmode="numeric" placeholder="Verð án vsk" aria-label="Verð án vsk" style="width:110px;padding:7px 9px;border:1px solid #e0a58f;border-radius:6px;font:inherit;font-size:12.5px;text-align:right;font-weight:600;color:#C0341D">
            <button id="_bt-ny-baeta" type="button" style="padding:7px 13px;border:1px solid #cbd5e1;border-radius:7px;background:#fff;cursor:pointer;font:inherit;font-size:12.5px;font-weight:700;color:#0f172a;white-space:nowrap">+ Bæta við línu</button>
            <span style="flex:1 1 100%;font-size:11px;color:#94a3b8">Línan fer aðeins á þetta tilboð (magn 1). Nýjan lið í verðlistann sjálfan setur þú í Vörur og þjónusta → Brunak. verð.</span>
          </div>
          <div style="display:flex;justify-content:flex-end;margin-top:16px">
            <div style="min-width:320px">
              <div style="display:flex;justify-content:space-between;padding:5px 0;font-size:13px;color:#475569"><span>Samtals án vsk (fyrir afslátt)</span><span id="_bt-brutto" style="font-variant-numeric:tabular-nums">—</span></div>
              <div id="_bt-linarod" style="display:none;justify-content:space-between;padding:5px 0;font-size:13px;color:#475569"><span>Afsláttur á línum</span><span id="_bt-lina" style="color:#dc2626;font-variant-numeric:tabular-nums">—</span></div>
              <div style="display:flex;justify-content:space-between;padding:5px 0;font-size:13px;color:#475569;border-top:1px solid #e2e8f0"><span>Samtals án vsk</span><span id="_bt-sub" style="font-variant-numeric:tabular-nums">—</span></div>
              <div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;font-size:13px;color:#475569">
                <span>Heildarafsláttur</span>
                <span><input id="_bt-tdisc" type="number" min="0" max="100" step="1" value="${totalDisc || ''}" placeholder="0" style="width:56px;padding:4px 6px;border:1px solid #cbd5e1;border-radius:6px;font:inherit;font-size:12px;text-align:right"> %
                <span id="_bt-disc" style="margin-left:8px;color:#dc2626;font-variant-numeric:tabular-nums">—</span></span>
              </div>
              <div id="_bt-anrod" style="display:flex;justify-content:space-between;padding:5px 0;font-size:13px;color:#475569;border-top:1px solid #e2e8f0"><span>Án vsk eftir afslátt</span><span id="_bt-an" style="font-variant-numeric:tabular-nums">—</span></div>
              <div style="display:flex;justify-content:space-between;padding:5px 0;font-size:13px;color:#475569"><span>VSK 24%</span><span id="_bt-vsk" style="font-variant-numeric:tabular-nums">—</span></div>
              <div style="display:flex;justify-content:space-between;padding:9px 0;font-size:18px;font-weight:800;color:#C0341D;border-top:3px solid #1b1b1b;margin-top:4px"><span>Samtals m. vsk</span><span id="_bt-tot" style="font-variant-numeric:tabular-nums">—</span></div>
            </div>
          </div>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;padding:14px 20px;border-top:1px solid #e2e8f0;position:sticky;bottom:0;background:#fff;border-radius:0 0 14px 14px">
          <button id="_bt-cancel" type="button" style="padding:10px 16px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;cursor:pointer;font:inherit;font-size:13px;color:#475569">Loka</button>
          <button id="_bt-print" type="button" style="padding:10px 16px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;cursor:pointer;font:inherit;font-size:13px;color:#0f172a;font-weight:700">🖨 Prenta PDF</button>
          <button id="_bt-save" type="button" style="padding:10px 20px;border:none;border-radius:8px;background:linear-gradient(95deg,#C0341D,#F07A1E);color:#fff;cursor:pointer;font:inherit;font-size:13px;font-weight:800;box-shadow:0 2px 8px rgba(192,52,29,.3)">💾 Vista</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
    // 17.09.2026: leit að fyrirtæki beint úr nafnreitnum — okkar kúnnar (líka eftir
    // heimilisfangi) + fyrirtækjaskrá RSK. Fyllir nafn, kennitölu og heimilisfang.
    // Sjá js/patches/377-fyrirtaekjaleit.js.
    try { if (window.FyrirtaekjaLeit) FyrirtaekjaLeit.tengja('_bt-nafn', { kt: '_bt-kt', addr: '_bt-addr' }); } catch (_) {}

    const tbody = ov.querySelector('#_bt-tbody');
    function collect() {
      const out = [];
      tbody.querySelectorAll('tr').forEach(tr => {
        const i = +tr.dataset.i;
        out.push({ n: rows[i].n, magn: num(tr.querySelector('[data-f="magn"]').value), verd: pn(tr.querySelector('[data-f="verd"]').value), afsl: num(tr.querySelector('[data-f="afsl"]').value), stakt: tr.querySelector('[data-f="stakt"]').checked });
      });
      return out;
    }
    function recompute() {
      const lines = collect();
      tbody.querySelectorAll('tr').forEach(tr => {
        const i = +tr.dataset.i, l = lines[i];
        const lt = num(l.magn) * num(l.verd) * (1 - num(l.afsl) / 100);
        // stakt verð án magns: einingarverðið eftir afslátt sést í dálkinum („/stk") og telst ekki í samtölur
        tr.querySelector('[data-cell="line"]').textContent = num(l.magn) > 0 ? fmtKr(lt) : l.stakt ? fmtKr(num(l.verd) * (1 - num(l.afsl) / 100)) + ' /stk' : '—';
        tr.style.background = num(l.magn) > 0 ? '#f0fdf4' : l.stakt ? '#fff7ed' : '';
      });
      const allt = ov.querySelector('#_bt-stakt-allt');
      if (allt) allt.checked = lines.length > 0 && lines.every(l => l.stakt);
      const t = compute(lines, ov.querySelector('#_bt-tdisc').value);
      ov.querySelector('#_bt-brutto').textContent = fmtKr(t.brutto);
      ov.querySelector('#_bt-lina').textContent = t.lina_kr > 0 ? '− ' + fmtKr(t.lina_kr) : '—';
      ov.querySelector('#_bt-linarod').style.display = t.lina_kr > 0 ? 'flex' : 'none';
      ov.querySelector('#_bt-sub').textContent = fmtKr(t.sub_an);
      ov.querySelector('#_bt-disc').textContent = t.disc_kr > 0 ? '− ' + fmtKr(t.disc_kr) : '—';
      ov.querySelector('#_bt-an').textContent = fmtKr(t.an);
      // Sama tala og „Samtals án vsk" nema heildarafsláttur sé settur — þá er hún falin.
      ov.querySelector('#_bt-anrod').style.display = t.disc_kr > 0 ? 'flex' : 'none';
      ov.querySelector('#_bt-vsk').textContent = fmtKr(t.vsk);
      ov.querySelector('#_bt-tot').textContent = fmtKr(t.m_vsk);
    }
    ov.addEventListener('input', e => { if (e.target.tagName === 'INPUT') recompute(); });
    // reformat price with thousand dots when leaving the field
    ov.addEventListener('blur', e => { if (e.target.matches && e.target.matches('[data-f="verd"], #_bt-ny-verd') && String(e.target.value).trim()) e.target.value = grp(pn(e.target.value)); }, true);
    recompute();

    // + Bæta við línu (Agnar 02.11.2026: „þyrfti inni tilboð-brunaviðvörunarkerfi að geta bætt við línu"): eigin lína
    // á þetta tilboð — fer í rows og tbody eins og aðrar línur, vistast með tilboðinu, snertir ekki verðlistann.
    function baetaVidLinu() {
      const nEl = ov.querySelector('#_bt-ny-nafn'), vEl = ov.querySelector('#_bt-ny-verd');
      const nafn = String(nEl.value || '').trim();
      if (!nafn) { nEl.focus(); return; }
      const til = rows.findIndex(r => r.n.toLowerCase() === nafn.toLowerCase());
      if (til >= 0) {   // er þegar í listanum — fara á línuna í stað þess að tvítaka hana
        const tr = tbody.querySelector('tr[data-i="' + til + '"]');
        if (tr) { tr.scrollIntoView({ block: 'center' }); const m = tr.querySelector('[data-f="magn"]'); if (m) m.focus(); }
        return;
      }
      const r = { n: nafn, verd: pn(vEl.value), magn: 1, afsl: 0, def: pn(vEl.value), eigin: true };
      rows.push(r);
      tbody.insertAdjacentHTML('beforeend', rodHtml(r, rows.length - 1));
      nEl.value = ''; vEl.value = '';
      recompute();
      const tr = tbody.lastElementChild; if (tr) tr.scrollIntoView({ block: 'nearest' });
      nEl.focus();
    }
    ov.querySelector('#_bt-ny-baeta').onclick = baetaVidLinu;

    // Stök verð + afsláttur á allar (Agnar 02.11.2026: „hakað bara við svo komi bara stök verð … afslátt sem
    // copierast niður, en geta samt strokað út hvert og breytt"). Báðir hlusta á 'input' á reitnum sjálfum: sá
    // atburður kemur á undan bólu-hlustaranum á ov sem endurreiknar — með 'change' hefði recompute() þegar sett
    // haus-hakið aftur eftir línunum áður en það var afritað niður.
    ov.querySelector('#_bt-stakt-allt').addEventListener('input', e => {
      tbody.querySelectorAll('[data-f="stakt"]').forEach(c => { c.checked = e.target.checked; });
    });
    ov.querySelector('#_bt-afsl-allt').addEventListener('input', e => {
      tbody.querySelectorAll('[data-f="afsl"]').forEach(a => { a.value = e.target.value; });
    });
    ov.querySelector('#_bt-ny').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); baetaVidLinu(); } });

    const close = () => ov.remove();
    ov.querySelector('#_bt-x').onclick = close;
    ov.querySelector('#_bt-cancel').onclick = close;
    ov.addEventListener('click', e => { if (e.target === ov) close(); });

    function build() {
      // línur með magni + hakaðar línur (stök verð); stakt-merkið vistast aðeins þar sem það er satt
      const lines = collect().filter(l => l.magn > 0 || l.stakt).map(l => { if (!l.stakt) delete l.stakt; return l; });
      const td = num(ov.querySelector('#_bt-tdisc').value);
      const t = compute(lines, td);
      return {
        id: (offer && offer.id) || ('T' + Date.now()),
        created_at: (offer && offer.created_at) || new Date().toISOString(),
        updated_at: new Date().toISOString(),
        date: ov.querySelector('#_bt-date').value || todayISO(),
        customer: { nafn: ov.querySelector('#_bt-nafn').value.trim(), kennitala: ov.querySelector('#_bt-kt').value.trim(), heimilisfang: ov.querySelector('#_bt-addr').value.trim() },
        lines, total_disc: td,
        skyring: (ov.querySelector('#_bt-skyring') || {}).value.trim(),
        an_vsk: Math.round(t.an), vsk: Math.round(t.vsk), m_vsk: Math.round(t.m_vsk),
      };
    }

    ov.querySelector('#_bt-print').onclick = () => printOffer(build());
    ov.querySelector('#_bt-save').onclick = async () => {
      const o = build();
      if (!o.customer.nafn) { alert('Sláðu inn viðskiptavin (nafn).'); return; }
      if (!o.lines.length) { alert('Veldu a.m.k. einn lið — með magni eða hak (stakt verð).'); return; }
      const btn = ov.querySelector('#_bt-save'); btn.disabled = true; btn.textContent = 'Vista…';
      const arr = getOffers();
      const idx = arr.findIndex(x => x.id === o.id);
      if (idx >= 0) arr[idx] = o; else arr.unshift(o);
      const ok = await saveOffers(arr);
      if (ok === false) { btn.disabled = false; btn.textContent = '💾 Vista'; return; }
      close();
      refreshSaved();
    };
  }

  // Skráarnafn: Chrome tekur það úr <title>. Skástrik, tvípunktur o.fl. mega ekki
  // fara þangað — kúnnanafn getur borið þau („Húsfélagið A/B").
  const skjalNafn = (hlutar) => hlutar.filter(Boolean)
    .map(s => String(s).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim())
    .filter(Boolean).join(' - ');

  // ====================== PRINT (iframe) ======================
  // 30.12.2026 (Skjalasnið 604; Agnar: „fyndu kanski öll skjöl … og samræmdu útlitið á þeim öllum"): tilboðið fer út í útliti
  // Heildarsamningsins þegar sniðið er hlaðið og virkt. Skilagildið er áfram heilt HTML-skjal í streng, því printOffer setur það í
  // srcdoc, 579 geymir það orðrétt í afriti og 201 les það um BrunakerfiTilbod.html. Gamli smiðurinn stendur óbreyttur til vara:
  // án sniðsins, með neyðarrofanum (app_settings.skjalasnid.gamalt) eða bregðist nýi smiðurinn. Prentun stoppar aldrei á útlitinu.
  function offerHtml(o) {
    const S = window.Skjalasnid;
    if (S && S.virkt && S.virkt()) {
      try { return nyttOfferHtml(o, S); }
      catch (e) { try { if (window.logProblem) window.logProblem('skjalasnid_pdf_brast', 'brunakerfistilboð ' + ((o && o.id) || '?') + ': ' + String((e && e.message) || e).slice(0, 160)); } catch (_) {} }
    }
    return gamlaOfferHtml(o);
  }

  // Aukastílar þessa skjals (.bt-): strikið ofan við skýringuna undir einingarverðunum, og prenthnappurinn sem sést aðeins á skjá.
  const SNID_CSS = '.bt-sm{padding-top:7px;border-top:1px solid #e3ebf6}' +
    '.bt-prenta{padding:14px 0 18px;text-align:center}.bt-prenta button{padding:9px 18px;border:0;border-radius:7px;border-bottom:3px solid #ff6702;background:linear-gradient(180deg,#12396c,#092248);color:#fff;font:600 13px Poppins,system-ui,sans-serif;cursor:pointer}' +
    '@media print{.bt-prenta{display:none!important}}';

  // SAMA EFNI og gamlaOfferHtml: sömu orð, sömu tölur (compute, fmtKr, fmtDate) og sömu skilyrði á hverri línu. Aðeins útlitið er nýtt.
  // Merkið og litirnir koma úr sniðinu, svo branding.logo_url og branding.primary_color ráða engu hér (þau ráða áfram í gamla útlitinu).
  function nyttOfferHtml(o, S) {
    const b = branding();
    const compName = (b.company_name || 'Slökkvitæki ehf').trim();
    const t = compute(o.lines, o.total_disc);
    const magnLinur = o.lines.filter(l => num(l.magn) > 0), stakar = o.lines.filter(l => !(num(l.magn) > 0) && l.stakt);
    const feitt = x => ({ h: '<b>' + S.esc(x) + '</b>' });
    const afsl = l => num(l.afsl) ? num(l.afsl) + '%' : '—';
    S.nytt();
    // Seljandinn: aðeins það sem er skráð í branding, eins og hausinn í gamla skjalinu.
    const seljandi = { eb: 'Seljandi', nafn: compName, linur: [
      b.address1 ? b.address1 + (b.address2 ? ', ' + b.address2 : '') : '',
      [b.phone ? 'Sími ' + b.phone : '', b.email || ''].filter(Boolean).join(' · '),
      b.kennitala ? 'kt. ' + b.kennitala : ''] };
    const kunni = { eb: 'Viðskiptavinur', nafn: o.customer.nafn || '—', linur: [o.customer.kennitala ? 'kt. ' + o.customer.kennitala : '', o.customer.heimilisfang || ''] };
    let efni = S.adilar(seljandi, kunni);
    if (magnLinur.length) {
      const sam = [];
      if (t.lina_kr > 0) sam.push(['Samtals án vsk (fyrir afslátt)', fmtKr(t.brutto)], ['Afsláttur á línum', '− ' + fmtKr(t.lina_kr)]);
      sam.push(['Samtals án vsk', fmtKr(t.sub_an)]);
      if (t.disc_kr > 0) sam.push(['Heildarafsláttur (' + o.total_disc + '%)', '− ' + fmtKr(t.disc_kr)], ['Án vsk eftir afslátt', fmtKr(t.an)]);
      sam.push(['VSK 24%', fmtKr(t.vsk)], ['Samtals m. vsk', fmtKr(t.m_vsk)]);
      efni += S.kort('Brunaviðvörunarkerfi — árleg skoðun', S.tafla(['Liður', ['Magn', 'r'], ['Einingaverð', 'r'], ['Afsl', 'c'], ['Samtals án vsk', 'r']],
        magnLinur.map(l => [l.n, String(Math.round(num(l.magn) * 100) / 100), fmtKr(l.verd), afsl(l), feitt(fmtKr(num(l.magn) * num(l.verd) * (1 - num(l.afsl) / 100)))]),
        { breiddir: ['', '70px', '120px', '66px', '144px'] }) + S.samtolur(sam), { nr: false });
    }
    // stök verð (hak, ekkert magn): einingarverð, engin samtala því magnið er óþekkt
    if (stakar.length) efni += S.kort('Brunaviðvörunarkerfi — einingarverð', S.tafla(['Liður', ['Verð án vsk', 'r'], ['Afsl', 'c'], ['Verð án vsk m/afsl.', 'r']],
      stakar.map(l => [l.n, fmtKr(l.verd), afsl(l), feitt(fmtKr(num(l.verd) * (1 - num(l.afsl) / 100)))]), { breiddir: ['', '132px', '76px', '200px'] }) +
      '<div class="sm bt-sm">Einingarverð eru án vsk (24%) og reiknast á hverja einingu sem er skoðuð.</div>', { nr: false });
    if (o.skyring) efni += '<div class="kort">' + S.texti(o.skyring) + '</div>';   // án fyrirsagnar, eins og áður
    efni += S.athugasemd('Tilboð þetta gildir í 30 daga. Verð eru með fyrirvara um breytingar á umfangi kerfis.');
    return S.skjal({
      titill: skjalNafn(['Tilboð', o.customer.nafn, 'Brunaviðvörunarkerfi']),   // Chrome tekur skráarnafnið úr titlinum
      css: SNID_CSS,
      sidur: [S.sida({ heiti: 'Tilboð í brunakerfisþjónustu', pilla: fmtDate(o.date), eb: 'Tilboð', titill: 'Brunaviðvörunarkerfi', efni: efni, k: 1 }),
        // hnappurinn var líka í gamla skjalinu (afritið í 579 og forskoðunin sýna skjalið í ramma); hann fer ekki á blaðið
        '<div class="bt-prenta"><button type="button" onclick="window.print()">Prenta / vista PDF</button></div>']
    });
  }

  // Gamla útlitið, óbreytt (30.12.2026: hét offerHtml).
  function gamlaOfferHtml(o) {
    const b = branding();
    const primary = (b.primary_color || '#C93C1D').trim();
    const compName = (b.company_name || 'Slökkvitæki ehf').trim();
    const logo = (b.logo_url || '').trim();
    const head = logo
      ? '<img src="' + esc(logo) + '" alt="" style="max-height:56px;max-width:240px">'
      : '<div style="font-size:24px;font-weight:800;color:#0f172a">' + esc(compName) + '</div>';
    const t = compute(o.lines, o.total_disc);
    // 02.11.2026: stök verð (hak, ekkert magn) prentast sér sem einingarverð — engin samtala, því magnið er óþekkt
    const magnLinur = o.lines.filter(l => num(l.magn) > 0), stakar = o.lines.filter(l => !(num(l.magn) > 0) && l.stakt);
    const th = (txt, r) => '<th style="text-align:' + (r ? 'right' : 'left') + ';padding:7px 9px;font-size:10px;color:#64748b;text-transform:uppercase">' + txt + '</th>';
    const stakarHtml = !stakar.length ? '' :
      '<div style="font-size:12px;font-weight:700;color:#0f172a;margin:' + (magnLinur.length ? '22px' : '0') + ' 0 6px">Brunaviðvörunarkerfi — einingarverð</div>' +
      '<table style="width:100%;border-collapse:collapse"><thead><tr style="background:#f8fafc">' +
        th('Liður') + th('Verð án vsk', 1) + th('Afsl', 1) + th('Verð án vsk m/afsl.', 1) +
      '</tr></thead><tbody>' + stakar.map(l => '<tr>' +
        '<td style="padding:7px 9px;font-size:12px;border-bottom:1px solid #f1f5f9">' + esc(l.n) + '</td>' +
        '<td style="padding:7px 9px;font-size:12px;text-align:right;border-bottom:1px solid #f1f5f9">' + fmtKr(l.verd) + '</td>' +
        '<td style="padding:7px 9px;font-size:12px;text-align:right;border-bottom:1px solid #f1f5f9">' + (num(l.afsl) ? num(l.afsl) + '%' : '—') + '</td>' +
        '<td style="padding:7px 9px;font-size:12px;text-align:right;font-weight:600;border-bottom:1px solid #f1f5f9">' + fmtKr(num(l.verd) * (1 - num(l.afsl) / 100)) + '</td>' +
      '</tr>').join('') + '</tbody></table>' +
      '<div style="margin-top:6px;font-size:11px;color:#64748b">Einingarverð eru án vsk (24%) og reiknast á hverja einingu sem er skoðuð.</div>';
    const lineRows = magnLinur.map(l => {
      const lt = num(l.magn) * num(l.verd) * (1 - num(l.afsl) / 100);
      return '<tr>' +
        '<td style="padding:7px 9px;font-size:12px;border-bottom:1px solid #f1f5f9">' + esc(l.n) + '</td>' +
        '<td style="padding:7px 9px;font-size:12px;text-align:right;border-bottom:1px solid #f1f5f9">' + (Math.round(num(l.magn) * 100) / 100) + '</td>' +
        '<td style="padding:7px 9px;font-size:12px;text-align:right;border-bottom:1px solid #f1f5f9">' + fmtKr(l.verd) + '</td>' +
        '<td style="padding:7px 9px;font-size:12px;text-align:right;border-bottom:1px solid #f1f5f9">' + (num(l.afsl) ? num(l.afsl) + '%' : '—') + '</td>' +
        '<td style="padding:7px 9px;font-size:12px;text-align:right;font-weight:600;border-bottom:1px solid #f1f5f9">' + fmtKr(lt) + '</td>' +
        '</tr>';
    }).join('');
    const totRow = (l, v, big) => '<div style="display:flex;justify-content:space-between;padding:4px 0;font-size:' + (big ? '17px;font-weight:800;border-top:2px solid #1b1b1b;color:#C0341D;margin-top:4px;padding-top:8px' : '12.5px;color:#475569') + '"><span>' + l + '</span><span>' + v + '</span></div>';
    return '<!DOCTYPE html><html lang="is"><head><meta charset="utf-8"><title>' + esc(skjalNafn(['Tilboð', o.customer.nafn, 'Brunaviðvörunarkerfi'])) + '</title>' +
      '<style>@page{size:A4;margin:12mm}html,body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#0f172a;background:#eef1f4}' +
      '.sheet{max-width:760px;margin:22px auto;background:#fff;padding:28px 34px;box-shadow:0 6px 24px rgba(0,0,0,.14);border-radius:5px}' +
      '.btn{padding:9px 18px;border-radius:8px;border:none;cursor:pointer;font-size:13px;font-weight:700}' +
      '@media print{html,body{background:#fff}.sheet{margin:0;max-width:none;box-shadow:none;border-radius:0;padding:0}.no-print{display:none!important}}</style></head><body><div class="sheet">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid ' + primary + ';padding-bottom:10px;margin-bottom:16px">' +
        '<div>' + head +
          '<div style="font-size:11px;color:#475569;margin-top:8px;line-height:1.4">' +
            (b.address1 ? esc(b.address1) + (b.address2 ? ', ' + esc(b.address2) : '') + '<br>' : '') +
            (b.phone ? 'Sími ' + esc(b.phone) : '') + (b.phone && b.email ? ' · ' : '') + (b.email ? esc(b.email) : '') +
            (b.kennitala ? '<br>kt. ' + esc(b.kennitala) : '') +
          '</div>' +
        '</div>' +
        '<div style="text-align:right">' +
          '<div style="display:inline-block;background:' + primary + ';color:#fff;padding:3px 12px;border-radius:6px;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase">Tilboð</div>' +
          '<div style="font-size:11px;color:#64748b;margin-top:8px">' + esc(fmtDate(o.date)) + '</div>' +
        '</div>' +
      '</div>' +
      '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:11px 14px;margin-bottom:14px">' +
        '<div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.05em">Viðskiptavinur</div>' +
        '<div style="font-size:15px;font-weight:700;margin-top:3px">' + esc(o.customer.nafn || '—') + '</div>' +
        '<div style="font-size:11px;color:#475569;margin-top:2px">' + (o.customer.kennitala ? 'kt. ' + esc(o.customer.kennitala) : '') + (o.customer.heimilisfang ? (o.customer.kennitala ? ' · ' : '') + esc(o.customer.heimilisfang) : '') + '</div>' +
      '</div>' +
      (magnLinur.length ? '<div style="font-size:12px;font-weight:700;color:#0f172a;margin-bottom:6px">Brunaviðvörunarkerfi — árleg skoðun</div>' +
      '<table style="width:100%;border-collapse:collapse"><thead><tr style="background:#f8fafc">' +
        '<th style="text-align:left;padding:7px 9px;font-size:10px;color:#64748b;text-transform:uppercase">Liður</th>' +
        '<th style="text-align:right;padding:7px 9px;font-size:10px;color:#64748b;text-transform:uppercase">Magn</th>' +
        '<th style="text-align:right;padding:7px 9px;font-size:10px;color:#64748b;text-transform:uppercase">Einingaverð</th>' +
        '<th style="text-align:right;padding:7px 9px;font-size:10px;color:#64748b;text-transform:uppercase">Afsl</th>' +
        '<th style="text-align:right;padding:7px 9px;font-size:10px;color:#64748b;text-transform:uppercase">Samtals án vsk</th>' +
      '</tr></thead><tbody>' + lineRows + '</tbody></table>' +
      '<div style="display:flex;justify-content:flex-end;margin-top:16px"><div style="min-width:300px">' +
        // 17.09.2026: afslátturinn á stökum línum sést nú á prentaða tilboðinu líka —
        // áður var hann þagður inn í „Samtals án vsk" og kúnninn sá engan afslátt.
        (t.lina_kr > 0 ? totRow('Samtals án vsk (fyrir afslátt)', fmtKr(t.brutto)) + totRow('Afsláttur á línum', '− ' + fmtKr(t.lina_kr)) : '') +
        totRow('Samtals án vsk', fmtKr(t.sub_an)) +
        (t.disc_kr > 0 ? totRow('Heildarafsláttur (' + o.total_disc + '%)', '− ' + fmtKr(t.disc_kr)) : '') +
        (t.disc_kr > 0 ? totRow('Án vsk eftir afslátt', fmtKr(t.an)) : '') +
        totRow('VSK 24%', fmtKr(t.vsk)) +
        totRow('Samtals m. vsk', fmtKr(t.m_vsk), true) +
      '</div></div>' : '') +
      stakarHtml +
      (o.skyring ? '<div style="margin-top:20px;padding:11px 13px;background:#fbfaf7;border:1px solid #e7e2d7;border-radius:8px;font-size:12px;line-height:1.55;color:#334155;white-space:pre-wrap">' + esc(o.skyring) + '</div>' : '') +
      '<div style="margin-top:24px;font-size:11px;color:#64748b">Tilboð þetta gildir í 30 daga. Verð eru með fyrirvara um breytingar á umfangi kerfis.</div>' +
      '<div class="no-print" style="margin-top:24px;text-align:center"><button class="btn" style="background:' + primary + ';color:#fff" onclick="window.print()">🖨 Prenta / vista PDF</button></div>' +
      '</div></body></html>';
  }

  function printOffer(o) {
    document.getElementById('_bt-print-modal')?.remove();
    const ov = document.createElement('div');
    ov.id = '_bt-print-modal';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.6);z-index:100000;display:flex;flex-direction:column;padding:18px';
    ov.innerHTML =
      '<div style="display:flex;justify-content:flex-end;gap:8px;margin-bottom:10px">' +
        '<button id="_bt-pp" type="button" style="padding:9px 18px;border:none;border-radius:8px;background:#16a34a;color:#fff;font-weight:700;cursor:pointer">🖨 Prenta</button>' +
        '<button id="_bt-pc" type="button" style="padding:9px 18px;border:none;border-radius:8px;background:#fff;color:#475569;font-weight:700;cursor:pointer">Loka</button>' +
      '</div>' +
      '<iframe id="_bt-frame" style="flex:1;border:none;background:#fff;border-radius:10px" sandbox="allow-same-origin allow-modals allow-scripts"></iframe>';
    document.body.appendChild(ov);
    const frame = ov.querySelector('#_bt-frame');
    frame.srcdoc = offerHtml(o);
    ov.querySelector('#_bt-pc').onclick = () => ov.remove();
    ov.querySelector('#_bt-pp').onclick = () => {
      // Chrome tekur skráarnafnið úr titli AÐALSKJALSINS, ekki iframe-sins.
      // Við lánum því titilinn á meðan prentað er og skilum honum strax aftur.
      const gamallTitill = document.title;
      let skjalTitill = '';
      try { skjalTitill = (frame.contentDocument && frame.contentDocument.title) || ''; } catch (_) {}
      if (skjalTitill) document.title = skjalTitill;
      let skilad = false;
      const skila = () => { if (skilad) return; skilad = true; document.title = gamallTitill; };
      try { frame.contentWindow.addEventListener('afterprint', skila, { once: true }); } catch (_) {}
      window.addEventListener('afterprint', skila, { once: true });
      setTimeout(skila, 60000);   // öryggisnet: titillinn má aldrei sitja fastur
      try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch (e) { skila(); }
    };
  }

  // ====================== SAVED LIST (bottom of page) ======================
  function mount(main) {
    const host = main.querySelector('div[style*="max-width:1200px"]') || main;
    let sec = document.getElementById('_bt-saved');
    if (!sec) {
      sec = document.createElement('div');
      sec.id = '_bt-saved';
      sec.style.cssText = 'margin-top:22px';
      host.appendChild(sec);
    }
    renderSaved(sec);
  }
  function refreshSaved() {
    const sec = document.getElementById('_bt-saved');
    if (sec) renderSaved(sec);
  }
  function renderSaved(sec) {
    const offers = getOffers().sort((a, b) => (b.updated_at || b.created_at || '').localeCompare(a.updated_at || a.created_at || ''));
    if (!offers.length) {
      sec.innerHTML = '<h2 style="font-size:15px;color:#0f172a;margin:0 0 8px">📋 Vistuð tilboð</h2><div style="background:#fff;border:1px dashed #cbd5e1;border-radius:10px;padding:18px;text-align:center;color:#94a3b8;font-size:13px">Engin vistuð tilboð enn — smelltu á <strong>📋 Tilboð</strong> efst til að búa til.</div>';
      return;
    }
    sec.innerHTML = '<h2 style="font-size:15px;color:#0f172a;margin:0 0 8px">📋 Vistuð tilboð <span style="font-size:12px;color:#64748b;font-weight:400">· ' + offers.length + '</span></h2>' +
      '<div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">' +
      offers.map(o => '' +
        '<div class="_bt-srow" data-id="' + esc(o.id) + '" style="display:flex;align-items:center;gap:12px;padding:11px 14px;border-bottom:1px solid #f1f5f9">' +
          '<div style="flex:1;min-width:0">' +
            '<div style="font-size:13.5px;font-weight:700;color:#0f172a">' + esc(o.customer && o.customer.nafn || '—') + '</div>' +
            '<div style="font-size:11px;color:#64748b">' + esc(fmtDate(o.date)) + ' · ' + (o.lines ? o.lines.length : 0) + ' liðir' + (o.total_disc ? ' · ' + o.total_disc + '% afsl.' : '') + '</div>' +
          '</div>' +
          '<div style="font-size:14px;font-weight:800;color:#0f172a;white-space:nowrap;font-variant-numeric:tabular-nums">' + fmtKr(o.m_vsk) + '</div>' +
          '<button class="_bt-edit" type="button" style="padding:6px 11px;border:1px solid #cbd5e1;border-radius:7px;background:#fff;cursor:pointer;font:inherit;font-size:12px;color:#0f172a" title="Breyta">✏️</button>' +
          '<button class="_bt-pr" type="button" style="padding:6px 11px;border:1px solid #cbd5e1;border-radius:7px;background:#fff;cursor:pointer;font:inherit;font-size:12px" title="Prenta PDF">🖨</button>' +
          '<button class="_bt-del" type="button" style="padding:6px 11px;border:1px solid #fecaca;border-radius:7px;background:#fef2f2;cursor:pointer;font:inherit;font-size:12px;color:#dc2626" title="Eyða">🗑</button>' +
        '</div>').join('') +
      '</div>';
    sec.querySelectorAll('._bt-srow').forEach(row => {
      const id = row.dataset.id;
      const off = () => getOffers().find(x => x.id === id);
      row.querySelector('._bt-edit').onclick = () => { const o = off(); if (o) open(o); };
      row.querySelector('._bt-pr').onclick = () => { const o = off(); if (o) printOffer(o); };
      row.querySelector('._bt-del').onclick = async () => {
        const o = off(); if (!o) return;
        if (!confirm('Eyða tilboði fyrir "' + (o.customer && o.customer.nafn || '') + '"?')) return;
        await saveOffers(getOffers().filter(x => x.id !== id));
        refreshSaved();
      };
    });
  }

  // ====================== SEND FOCUS LINK (staff-only view) ======================
  function toast(msg) {
    try { if (window.Toast && window.Toast.show) { window.Toast.show(msg); return; } } catch (e) {}
    const d = document.createElement('div');
    d.textContent = msg;
    d.style.cssText = 'position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:100001;background:#0f172a;color:#fff;font:13px Arial;padding:10px 16px;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.3)';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 3200);
  }
  function focusLink() {
    return location.origin + location.pathname + '?tab=brunakerfi&fokus=1#view-brunakerfi';
  }
  async function sendLink() {
    const url = focusLink();
    if (navigator.share) {
      try { await navigator.share({ title: 'Brunakerfisþjónusta', text: 'Tengill á Brunakerfisþjónustu — opnar aðeins þessa síðu.', url }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); toast('✓ Tengill afritaður — sendu starfsmanni. Opnar aðeins þessa síðu.'); }
    catch (e) { prompt('Afritaðu tengilinn og sendu starfsmanni (opnar aðeins þessa síðu):', url); }
  }

  // Fókus-hamur: ef ?fokus=1 er í slóð → fela aðalvalmynd svo starfsmaður sjái
  // aðeins Brunakerfisþjónustu. Lítill flipi neðst leyfir að fara í allt kerfið.
  function applyFocus() {
    if (!/[?&]fokus=1/.test(location.search)) return;
    if (!document.getElementById('_bk-fokus-style')) {
      const st = document.createElement('style');
      st.id = '_bk-fokus-style';
      st.textContent = 'body.bk-fokus nav.view-nav{display:none!important}';
      document.head.appendChild(st);
    }
    document.body.classList.add('bk-fokus');
    if (/[?&]tab=brunakerfi/.test(location.search) && !document.getElementById('_bk-fokus-chip')) {
      const chip = document.createElement('div');
      chip.id = '_bk-fokus-chip';
      chip.title = 'Smelltu til að opna allt kerfið';
      chip.style.cssText = 'position:fixed;bottom:10px;left:10px;z-index:90000;background:#0f172a;color:#fff;font:12px Arial;padding:6px 11px;border-radius:99px;opacity:.55;cursor:pointer';
      chip.textContent = '🔒 Brunakerfi';
      chip.onclick = () => { location.href = location.origin + location.pathname + '?tab=brunakerfi#view-brunakerfi'; };
      document.body.appendChild(chip);
    }
  }
  applyFocus();
  document.addEventListener('DOMContentLoaded', applyFocus);
  setTimeout(applyFocus, 900);

  window.BrunakerfiTilbod = { open, mount, refreshSaved, sendLink, printOffer, html: offerHtml };
})();
