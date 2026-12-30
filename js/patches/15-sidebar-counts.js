/* === SIDEBAR COUNT BADGES v1 === */
/* Adds a small numeric badge next to high-signal nav items:
 *   - Þjónustutæki: overdue inspections (red) | due-this-month (orange)
 *   - Afgreiðsla:   active jobs not yet collected
 *   - Verkstæði:    jobs in workshop (received/inprogress)
 *   - Sala:         items in the cart
 *   - Geymsla:      items waiting to be returned
 *   - Lánstæki:     loaned-out (status not 'available')
 * Counts re-evaluate every 4s and on Supabase realtime events.
 */
(() => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__sidebarCountsInstalled) return;
  window.__sidebarCountsInstalled = true;

  const STYLE_ID = 'sb-counts-style';
  if (!document.getElementById(STYLE_ID)) {
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = `
      .vnav-btn { position: relative; }
      .sb-badge {
        display: inline-block;
        margin-left: auto;
        min-width: 18px;
        height: 18px;
        padding: 0 5px;
        border-radius: 9px;
        background: #64748b;
        color: #fff;
        font-size: 10.5px;
        font-weight: 700;
        line-height: 18px;
        text-align: center;
        vertical-align: middle;
      }
      .sb-badge.red { background: #dc2626; }
      .sb-badge.orange { background: #ea580c; }
      .sb-badge.green { background: #16a34a; }
      .sb-badge.blue { background: #2563eb; }
      .sb-badge.gray { background: #94a3b8; }
      .sb-badge.zero { display: none; }
    `;
    document.head.appendChild(s);
  }

  function setBadge(viewName, count, color) {
    const btn = document.querySelector(`.vnav-btn[data-view="${viewName}"]`);
    if (!btn) return;
    let badge = btn.querySelector('.sb-badge');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'sb-badge';
      btn.appendChild(badge);
    }
    badge.textContent = count > 0 ? String(count) : '';
    // HT-3.10 (03.10.2026): remove+add skráði tvær klasabreytingar og stílumferð við HVERJA talningu þótt liturinn
    // væri sá sami (mælt: 10 á 6 sek í kyrrstöðu). Nú aðeins þegar liturinn breytist í raun.
    const LITIR = ['red', 'orange', 'green', 'blue', 'gray', 'zero'];
    const vil = count > 0 ? (color || 'gray') : 'zero';
    if (LITIR.some(c => (c === vil) !== badge.classList.contains(c))) {
      badge.classList.remove('red', 'orange', 'green', 'blue', 'gray', 'zero');
      badge.classList.add(vil);
    }
  }

  function todayISO() { return new Date().toISOString().slice(0, 10); }
  function in30ISO() { const d = new Date(); d.setDate(d.getDate() + 30); return d.toISOString().slice(0, 10); }

  let _refreshing = false;
  async function refresh() {
    if (!window.DB || !window.DB.sb) return;
    // 2026-05-19: guard against parallel refreshes. DB.loadAll hook fires
    // refresh() once per DB.loadAll completion, and multiple patches call
    // loadAll on boot — without this guard we get 6 simultaneous HEAD
    // count requests × N concurrent refreshes = Supabase 503s. The badge
    // count just needs to be roughly current; skipping overlapping calls
    // is fine.
    if (_refreshing) return;
    _refreshing = true;
    const sb = window.DB.sb;
    try {
      // Þjónustutæki: overdue (next_insp < today) — show red, fall back to "due this month" orange.
      const today = todayISO();
      const d30 = in30ISO();
      // 01.10.2026: opinn prófíll sækir ekki tækjalista. Merkið reiknast úr
      // minni þegar allt mengið er þegar sótt; annars er netkallinu sleppt.
      var profill = false;
      try { profill = !!(window.Companies && Companies._detailOpen && Companies._detailOpen()); } catch (_) {}
      try { if (!profill && window.DB && DB._bootCompanyId && DB._bootCompanyId()) profill = true; } catch (_) {}
  /* 23.10.2026 — sama rót og lagfærð var í 153 þennan dag (sjá heilTaekiIMinni þar).
   * `_unitsComplete` segir „heildarsókn", en ræsi-skyndiminnið (360) setur það líka
   * þegar myndin kemur úr IndexedDB og getur verið daga gömul. MÆLT á lifandi síðu:
   * 6.466 raðir í minni og NÚLL fyrir Lýsi (1872) og ProLan Suðurhellu 5 (1875) sem
   * fengu tækin sín eftir að myndin var tekin. `_unitsFromSnapshot` (12.10) greinir
   * þetta tvennt að; db.js hreinsar það um leið og alvöru sóknin lendir. */
      var minniGilt = !!(window.DB && DB._unitsComplete && !DB._unitsFromSnapshot);
      if (profill && !minniGilt) {
        /* engin uttaeki-talning út á netið */
      } else if (minniGilt && DB.cache && Array.isArray(DB.cache.units)) {
        var ovN = 0, dueN = 0;
        DB.cache.units.forEach(function (u) {
          if (!u || taekiUrNotkun(u.status) || !u.next_insp) return;
          if (u.next_insp < today) ovN++;
          else if (u.next_insp <= d30) dueN++;
        });
        setBadge('field', ovN > 0 ? ovN : dueN, ovN > 0 ? 'red' : 'orange');
      } else {
      const ov = await sb.from('uttaeki').select('id', { count: 'exact', head: true })
      // 2026-09-01: Í NOTKUN = allt NEMA 'urelt'. Áður .eq('status','active').
      // `uttaeki.status` ber FJÖGUR gildi — active 4891 · urelt 482 · „Í lagi" 154 ·
      // ok 74 — svo sían á 'active' faldi 228 tæki á 17 fyrirtækjum. FJÓRTÁN þeirra
      // eiga ekkert 'active' og litu því út fyrir að vera ALVEG TÓM: Bríetartún (48),
      // Dalbrekka (48), bílskúrinn (16), Dra ehf (37), Iceland Comfort (15).
      // Mælt fyrir breytingu: hjá SEX þeirra fer afleidda talan að stemma við
      // arsskodun-blobbinn sem þegar var réttur — sterkasta vísbendingin um að
      // sían var villan, ekki gögnin. Vörður: tools/audit-status-gildi.cjs.
        .not('status','in','(urelt,onytt)').lt('next_insp', today);
      const ovCount = ov.count || 0;
      if (ovCount > 0) {
        setBadge('field', ovCount, 'red');
      } else {
        const due = await sb.from('uttaeki').select('id', { count: 'exact', head: true })
          .not('status','in','(urelt,onytt)').gte('next_insp', today).lte('next_insp', d30);
        setBadge('field', due.count || 0, 'orange');
      }
      }

      // Afgreiðsla: opin verk — ekki sótt, ekki eydd, ekki aflýst.
      // 10.09.2026: hér stóð aðeins .neq('status','collected'), svo EYDD verk töldust
      // með — 122 í stað 37 (mælt sama dag). Sama skilgreining og „Verk í gangi" á
      // Stjórnstöð (61-command-center.js).
      // 17.12.2026 (verk 4a578011, ein sókn per töflu): verkbeiðnirnar eru þegar í minni úr heildarsókninni sem lauk rétt áðan
      // (DB.ferskt, <8 s) — talið þaðan í stað tveggja HEAD-kalla. Önnur staða = spurt eins og áður. Sama skilgreining og
      // sían að neðan: NOT IN / IN sleppir röðum án stöðu (NULL), svo þær teljast hvorki hér né þar.
      // 30.12.2026: fyrirtæki sem eiga aðeins MERKT tæki á verkstæði (269 hopar) sjást á báðum síðunum og teljast því líka.
      var thj = []; try { thj = (window.VkLoaned && VkLoaned.hopar) ? VkLoaned.hopar() : []; } catch (_) {}
      var thjVerkst = thj.filter(function (h) { return h.status !== 'ready'; }).length;
      var verkMinni = !!(window.DB && DB._ferskurAt && Date.now() - DB._ferskurAt < 8000 && DB.cache && Array.isArray(DB.cache.jobs));
      if (verkMinni) {
        var opinN = 0, verkstN = 0;
        DB.cache.jobs.forEach(function (j) {
          var st = j && j.status;
          if (st == null) return;
          if (st !== 'collected' && st !== 'eytt' && st !== 'cancelled') opinN++;
          if (st === 'received' || st === 'inprogress') verkstN++;
        });
        setBadge('counter', opinN + thj.length, 'blue');
        setBadge('workshop', verkstN + thjVerkst, 'orange');
      } else {
      const af = await sb.from('verkbeidnir').select('id', { count: 'exact', head: true })
        .not('status', 'in', '(collected,eytt,cancelled)');
      setBadge('counter', (af.count || 0) + thj.length, 'blue');

      // Verkstæði: jobs in workshop
      const ws = await sb.from('verkbeidnir').select('id', { count: 'exact', head: true })
        .in('status', ['received', 'inprogress']);
      setBadge('workshop', (ws.count || 0) + thjVerkst, 'orange');
      }

      // Lánstæki: loaned-out. 11.09.2026: 'til_radstofunar' er „laus" og 'verkstadi' er á
      // verkstæði (v9.js:553) — merkið taldi öll 12 lausu tækin sem útlánuð.
      // 13.10.2026: Lánstæki í djúpdvala (docs/DJUPDVALI.md) — engin talning fyrir takka sem er ekki til.
      if (typeof window.Lanstaeki !== 'undefined') {
        const ln = await sb.from('lanstaeki').select('id', { count: 'exact', head: true })
          .not('status', 'in', '(available,Laust,til_radstofunar,verkstadi)');
        setBadge('lanstaeki', ln.count || 0, 'gray');
      }

      // Geymsla: items in storage (no archived flag, count all)
      const gy = await sb.from('lanstaeki').select('id', { count: 'exact', head: true })
        .ilike('status', '%geym%');
      setBadge('geymsla', gy.count || 0, 'gray');
    } catch (e) {
      console.warn('[sb-counts] refresh failed', e);
    } finally {
      _refreshing = false;
    }
  }

  function refreshCart() {
    // Read live cart count from POS state
    if (window.POS && typeof POS.getState === 'function') {
      const st = POS.getState();
      const n = (st && Array.isArray(st.lines))
        ? st.lines.reduce((s, l) => s + (+l.qty || 0), 0)
        : 0;
      setBadge('sala', n, 'green');
    }
  }

  // Hook DB.loadAll if present, so counts re-fetch when realtime fires
  function hookRealtime() {
    if (!window.DB) return;
    const orig = DB.loadAll;
    if (orig && !DB.loadAll.__sbBadgeHook) {
      DB.loadAll = async function () {
        const r = await orig.apply(this, arguments);
        refresh();
        return r;
      };
      DB.loadAll.__sbBadgeHook = true;
    }
  }

  function start() {
    // 17.12.2026 (verk 4a578011): fyrsta talning bíður eftir heildarsókninni sem er í gangi (hám. 6 s) svo hún reiknist úr minni
    // (tæki og verkbeiðnir) í stað þriggja HEAD-kalla. Engin sókn í gangi → refresh() strax, eins og áður.
    var fyrst = function () { refresh(); };
    try { if (window.DB && typeof DB.ferskt === 'function') DB.ferskt(6000).then(fyrst, fyrst); else fyrst(); } catch (_) { fyrst(); }
    refreshCart();
    // 01.10.2026: enginn 30 s púls og engin endursókn þegar flipinn vaknar.
    // `refresh` er fjórar til sex HEAD-talningar. Þær koma við ræsingu og
    // þegar Hlaða keyrir DB.loadAll (hookRealtime). Karfan er í minni.
    setInterval(function () { if (!document.hidden) refreshCart(); }, 1500);
    hookRealtime();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(start, 1500));
  } else {
    setTimeout(start, 1500);
  }
  console.log('[sb-counts] installed');
})();
/* === END SIDEBAR COUNT BADGES === */
