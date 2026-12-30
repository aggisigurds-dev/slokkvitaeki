// 600 — netfang fyrir reikninginn, slegið inn um leið og sett er í reikning (30.12.2026).
// Agnar: „þegar ég set í reikning þá þyrfti ég helst að geta sett inn tölvupóstinn þar inn fyrir kröfuna".
// Notað á söluborðinu (07), í Sókn (121) og sölu-ritlinum (142). Skráða netfangið er fundið í SÖMU röð og payday-push finnur það, svo það
// sem sést hér er það sem krafan fer á. Sérslegið netfang vistast á söluna (solur.krafa_netfang), aldrei yfir skráð netfang viðskiptavinar.
(() => {
  'use strict';
  const tolur = v => String(v || '').replace(/\D/g, '');
  const gildKt = v => { const t = tolur(v); return t.length === 10 && t !== '9999999999' ? t : ''; };
  const RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/;
  const gilt = v => RE.test(String(v || '').trim());
  // Sama val og pickBillingEmail í payday-push: bókhaldsnetfang fyrst, annars það fyrsta.
  function velja(s) {
    const p = String(s || '').split(/[,;\s]+/).filter(x => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x));
    return p.find(x => /reikning|bokhald|bókhald|billing|invoice|account/i.test(x)) || p[0] || '';
  }

  // → { netfang, stadur, annar, rafraent } · annar = kennitalan er ekki félagsins á sölunni, svo netfangið verður að fylgja sölunni ·
  //   stadur = fyrirtækið sem á EKKERT netfang og má því fá það sem slegið er inn. null = náðist ekki að lesa.
  async function skrad({ id, base, kt } = {}) {
    const SB = window.DB && DB.sb; if (!SB) return null;
    const k = gildKt(kt), bandstrik = k && k.slice(0, 6) + '-' + k.slice(6);
    const lesa = async q => { const r = await q; if (r.error) throw r.error; return r.data; };
    try {
      let annar = false;
      let f = id ? await lesa(SB.from('fyrirtaeki').select('id,kennitala,netfang,customer_base_id,payday_delivery').eq('id', id).maybeSingle()) : null;
      if (f && k && gildKt(f.kennitala) && gildKt(f.kennitala) !== k) { f = null; base = null; annar = true; }   // kennitölunni var breytt: annar viðskiptavinur
      if (!f && k) { const r = await lesa(SB.from('fyrirtaeki').select('id,kennitala,netfang,customer_base_id').eq('kennitala', bandstrik).is('deleted_at', null).limit(2)); if (r && r.length === 1) f = r[0]; }
      let b = null; const bid = base || (f && f.customer_base_id);
      if (bid) b = await lesa(SB.from('customers_base').select('id,kennitala,netfang').eq('id', bid).maybeSingle());
      if (b && k && gildKt(b.kennitala) && gildKt(b.kennitala) !== k) { b = null; annar = true; }   // grunnur fyrri viðskiptavinar situr eftir á sölunni
      if (!b && k) { const r = await lesa(SB.from('customers_base').select('id,netfang').in('kennitala', [bandstrik, k]).limit(2)); if (r && r.length === 1) b = r[0]; }
      const netfang = velja(b && b.netfang) || velja(f && f.netfang);
      return { netfang, annar, rafraent: !!f && f.payday_delivery === 'electronic', stadur: !netfang && f && !String(f.netfang || '').trim() ? f.id : null };
    } catch (e) { console.warn('[krafa-netfang]', e && e.message); return null; }
  }

  const STILL = 'width:100%;min-height:44px;padding:8px 12px;border:1px solid rgba(20,24,34,.34);border-radius:8px;background:#fff;color:#11141c;font:inherit;font-size:16px;box-sizing:border-box';
  // Tengir reit við skráða netfangið. Það sem notandinn hefur slegið inn er aldrei yfirskrifað af svari sem kemur seinna.
  function tengja(rot, { snert = null, upphaf = '', fyrra = null } = {}) {
    const inp = rot.querySelector('._kn-inp'), ath = rot.querySelector('._kn-ath'), hak = rot.querySelector('._kn-hak'), hakL = rot.querySelector('._kn-hakl');
    // fyrra = tengingin úr síðustu teikningu gluggans: skráða netfangið fylgir, líka sé svarið enn á leiðinni.
    const M = fyrra ? fyrra._M : { S: null, nr: 0, lofa: null, hak: true, syna: null };
    let breytt = snert != null;
    const gildi = () => inp.value.trim();
    const skr = () => (M.S && M.S.netfang) || '';
    const eins = () => !!skr() && gildi().toLowerCase() === skr().toLowerCase();
    // Skráða netfangið er forfyllt þar til notandinn skrifar sjálfur.
    function fylla() { if (!breytt) inp.value = (M.S && M.S.annar ? '' : upphaf) || skr(); }
    function syna(villa) {
      const g = gildi(), S = M.S;
      hakL.style.display = S && S.stadur && gilt(g) ? 'flex' : 'none';
      ath.textContent = villa ? 'Netfangið er ekki gilt. Skrifaðu eitt netfang, t.d. bokhald@fyrirtaeki.is.'
        : S && S.villa && !g ? 'Náði ekki að lesa skráða netfangið. Skrifaðu það sem á að nota.'
        : M.lofa && !S && !g ? 'Leita að skráðu netfangi…'
        : !g ? (skr() ? 'Tómt: reikningurinn fer á ' + skr() + '.' : 'Ekkert netfang er skráð. Reikningurinn fer þá ekki í tölvupósti.')
        : eins() ? 'Skráð netfang viðskiptavinarins.' + (S.rafraent ? ' Hann fær rafrænan reikning, ekki póst.' : '')
        : 'Gildir á þennan reikning.' + (skr() ? ' Skráð er ' + skr() + '.' : '');
      ath.style.color = villa ? '#991b1b' : '#3a4250';
      inp.style.borderColor = villa ? '#991b1b' : 'rgba(20,24,34,.34)';
      inp.setAttribute('aria-invalid', villa ? 'true' : 'false');
    }
    inp.value = breytt ? snert : ''; fylla();
    hak.checked = M.hak;
    hak.addEventListener('change', () => { M.hak = hak.checked; });
    inp.addEventListener('input', () => { breytt = true; syna(false); });
    M.syna = () => { fylla(); syna(false); };   // svar á leiðinni lendir í nýjustu teikningunni
    syna(false);
    return {
      _M: M,
      breytt: () => breytt,
      annar: () => !!(M.S && M.S.annar),
      villa() { const v = !!gildi() && !gilt(gildi()); syna(v); if (v) inp.focus(); return v; },
      // Netfangið sem á að vistast á söluna; null = skráða netfangið gildir.
      nytt() { const g = gildi(); return g && ((M.S && M.S.annar) || !eins()) ? g : null; },
      // Hvert reikningurinn fer; '' = ekkert skráð · false = náðist ekki að lesa það.
      fer: () => gildi() || skr() || (M.S && !M.S.villa ? '' : false),
      saekja(hver) {
        const nr = ++M.nr; M.S = null;
        M.lofa = skrad(hver).then(s => { if (nr === M.nr) { M.S = s || { villa: true }; M.syna(); } });
        M.syna();
        return M.lofa;
      },
      tilbuid: () => M.S || !M.lofa ? Promise.resolve() : Promise.race([M.lofa, new Promise(r => setTimeout(r, 3000))]),
      // Á viðskiptavininn: aðeins hafi hann ekkert netfang og hakið sé á. Skilyrðið er líka í skrifunum sjálfum.
      async vista() {
        const g = gildi(), stadur = M.S && M.S.stadur;
        if (!stadur || !M.hak || !gilt(g)) return;
        try {
          const r = await DB.sb.from('fyrirtaeki').update({ netfang: g }).eq('id', stadur).or('netfang.is.null,netfang.eq.');
          if (r && r.error) throw r.error;
        } catch (e) {
          console.warn('[krafa-netfang] vista', e && e.message);
          if (window.Toast && Toast.show) Toast.show('Netfangið vistaðist ekki á viðskiptavininn. Það gildir samt á þennan reikning.');
        }
      },
    };
  }
  // still = { label, input }: gluggi sem á sinn eigin reitastíl lætur hann fylgja svo reiturinn líti eins út og hinir.
  const html = (id, still) =>
    '<label for="' + id + '" style="' + ((still && still.label) || 'display:block;font-size:12px;font-weight:700;color:#3a4250;margin-bottom:4px') + '">Netfang fyrir reikninginn</label>' +
    '<input id="' + id + '" class="_kn-inp" type="email" inputmode="email" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="bokhald@fyrirtaeki.is" aria-describedby="' + id + '-ath" style="' + ((still && still.input) || STILL) + '">' +
    '<div id="' + id + '-ath" class="_kn-ath" aria-live="polite" style="min-height:18px;margin-top:4px;font-size:12px;line-height:18px;color:#3a4250;overflow-wrap:anywhere"></div>' +
    '<label class="_kn-hakl" style="display:none;align-items:center;gap:10px;min-height:44px;font-size:13px;color:#11141c;cursor:pointer"><input class="_kn-hak" type="checkbox" checked style="width:20px;height:20px;flex:none;accent-color:#0e5a2e">Vista netfangið líka á viðskiptavininn</label>';

  // Staðfestingin með netfangsreit. → { ja, netfang } · netfang = það sem vistast á söluna, null = skráða gildir.
  async function spyrja(texti, opts, hver) {
    let R = null;
    const ja = await Confirm.show(texti, Object.assign({}, opts, {
      auka: el => { el.innerHTML = html('_kn-cfm'); R = tengja(el); R.saekja(hver); },
      athuga: () => !R || !R.villa(),
    }));
    if (ja && R) { await R.tilbuid(); R.vista(); }
    return { ja: !!ja, netfang: ja && R ? R.nytt() : null };
  }

  window.KrafaNetfang = { spyrja, html, tengja, skrad, gilt, velja };
})();
