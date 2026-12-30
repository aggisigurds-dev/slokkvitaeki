'use strict';
// 16.12.2026: tæki sem er ekki lengur í notkun — mjúkeytt ('urelt') eða dæmt ónýtt ('onytt') — telst hvergi með.
// Sama skilgreining og UR_NOTKUN í netlify/functions/_trio-rok.cjs; fyrirspurnir nota .not('status','in','(urelt,onytt)').
function taekiUrNotkun(status) { var s = String(status || '').toLowerCase(); return s === 'urelt' || s === 'onytt' || s === 'ónýtt'; }
var DB = {
  sb: null,
  online: false,
  cache: { jobs: [], units: [], schedule: [], history: [] },
  _lastLoadOk: null,   // timestamp of the last SUCCESSFUL load (null = never)

  // Fetch ALL rows for a query, working around Supabase's server-side
  // "Max rows" cap (1000). Pages through .range() in 1000-row chunks until a
  // short page signals the end. `makeQuery(from, to)` must return a query
  // builder with .range(from, to) applied. Returns a flat array (throws on err).
  fetchAll: async function(makeQuery, pageSize) {
    var page = pageSize || 1000, from = 0, all = [];
    for (;;) {
      var res = await makeQuery(from, from + page - 1);
      if (res && res.error) throw res.error;
      var rows = (res && res.data) || [];
      all = all.concat(rows);
      if (rows.length < page) break;
      from += page;
      if (from > 500000) break; // safety stop
    }
    return all;
  },

  // Ein regla um útistandandi reikninga (28.12.2026): kreditnóta og reikningur sem kreditnóta vísar á eru ekki ógreidd krafa,
  // þótt `paid_at` sé tómt. Tekur raðir úr `solur` (með id) og skilar þeim sem eftir standa. Kastar bregðist lesturinn —
  // annars birtust bakfærðir reikningar þegjandi sem ógreiddir. Kredit að hluta tekur líka allan reikninginn út (sama og 167).
  anKreditfaerdra: async function(radir) {
    var self = this;
    if (!radir || !radir.length) return radir || [];
    var kredit = await self.fetchAll(function(from, to) {
      return self.sb.from('solur').select('id,credit_of').eq('is_credit', true).neq('status', 'void').order('id').range(from, to);
    });
    var ut = new Set();
    kredit.forEach(function(k) { ut.add(String(k.id)); if (k.credit_of != null) ut.add(String(k.credit_of)); });
    return radir.filter(function(s) { return !ut.has(String(s.id)); });
  },

  init: function() {
    if (typeof SUPABASE_URL === 'undefined' || SUPABASE_URL.includes('LÍMDU')) {
      document.getElementById('setup-banner').classList.remove('hidden');
      document.getElementById('sync-dot').className = 'sync-dot error';
      this.loadDemoData();
      return;
    }
    var self = this;
    // Bíddu eftir innskráningarathuguninni í <head>. Sé sb_jwt í svarinu fer
    // það sem accessToken svo RLS sér starfsmann. Vanti leyndarmálið (tókt áður
    // en farið er í loftið) er tókið autt og vafrinn notar áfram anon-lykilinn.
    var ready = window.__hubNotandiP || Promise.resolve(null);
    ready.then(function(s){ self._opnaClient(s); }, function(){ self._opnaClient(null); });
  },

  // Loforð um gagnatenginguna (30.12.2026). `sb` verður til EFTIR innskráningarsvarið. Síða sem teiknast á undan (endurhleðsla á
  // #dagbok, #vasinn …) á að bíða hér, ekki segja „engin tenging". Skilar null aðeins ef tengingin kemur aldrei (ms, sjálfgefið 20 s).
  tilbuin: function(ms) {
    var self = this;
    if (self.sb) return Promise.resolve(self.sb);
    var fra = Date.now(), thak = ms || 20000;
    return new Promise(function(leysa) {
      (function tif() {
        if (self.sb) return leysa(self.sb);
        if (Date.now() - fra >= thak) return leysa(null);
        setTimeout(tif, 100);
      })();
    });
  },

  _opnaClient: function(s) {
    try {
      // 2026-08-01 (ósk Agnars, eftir endurtekið Realtime-tengingarrof í
      // Supabase-niðurtíma sem hefur áður valdið svipuðum vandræðum): lengri
      // timeout + hægari, veldisvaxandi endurtengingar-bil (1s→2s→4s…hám. 30s)
      // í stað sjálfgefins hám. 10s. Kemur í veg fyrir að appið hamri á
      // endurtengingu meðan Supabase-hliðin er í vandræðum.
      var opts = {
        realtime: {
          timeout: 30000,
          reconnectAfterMs: function (tries) { return Math.min(1000 * Math.pow(2, tries), 30000); },
        },
      };
      var tok = s && s.sb_jwt;
      if (tok || window.__sbToki) {
        opts.accessToken = function(){
          if (window.__sbToki) return window.__sbToki();
          return Promise.resolve(tok || null);
        };
      }
      this.sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, opts);
      var _sb = document.getElementById('setup-banner'); if(_sb){ _sb.classList.add('hidden'); _sb.style.display='none'; }
      document.getElementById('sync-dot').className = 'sync-dot syncing';
      this.loadAll();
      this.subscribeRealtime();
    } catch(e) {
      console.error('Supabase villa:', e);
      // Genuine failure (client-init threw) — NOT setup mode. Never show fake
      // demo data; surface the error + let the user retry.
      this.showLoadError(e);
    }
  },

  setSyncState: function(state) {
    document.getElementById('sync-dot').className = 'sync-dot ' + state;
  },

  // Real load/connection failure (as opposed to placeholder setup mode, which
  // still shows demo data). NEVER loads demo data here — that silently replaced
  // the real customers with fake ones. Instead: keep any previously loaded data
  // on screen (with a small "offline, data from HH:MM" note) or, if nothing has
  // loaded yet this session, show a full-width error state with a retry button.
  showLoadError: function(err) {
    // 17.09.2026 (yfirferð á þöglum villum): þagnirnar utan um setSyncState hér
    // og í retry-hnappnum eru RÉTTAR — punkturinn er skraut og getur vantað í
    // DOM; villan sjálf er þegar sýnd í borðanum sem byggður er hér að neðan.
    try { this.setSyncState('error'); } catch(_) {}
    var self = this;
    var hadData = !!this._lastLoadOk;
    var bar = document.getElementById('db-load-error');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'db-load-error';
      bar.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:100096;background:linear-gradient(180deg,#c0241f,#8a1010);color:#fff;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 6px 18px -6px rgba(0,0,0,.5)';
      (document.body || document.documentElement).appendChild(bar);
    }
    if (hadData) {
      var t = new Date(this._lastLoadOk);
      var hhmm = ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2);
      bar.style.padding = '9px 16px';
      bar.innerHTML = '<div style="display:flex;align-items:center;gap:12px;justify-content:center;flex-wrap:wrap;font-size:13px;font-weight:700">'
        + '<span>⚠ Engin nettenging — sýni gögn frá ' + hhmm + '</span>'
        + '<button type="button" id="_db-le-retry" style="border:0;border-radius:8px;padding:6px 12px;background:rgba(255,255,255,.92);color:#8a1010;font:inherit;font-weight:800;cursor:pointer">↻ Reyna aftur</button>'
        + '</div>';
    } else {
      bar.style.padding = '40px 22px';
      bar.innerHTML = '<div style="max-width:420px;margin:0 auto;text-align:center">'
        + '<div style="font-size:20px;font-weight:800;margin-bottom:8px">⚠ Náði ekki í gögn</div>'
        + '<div style="font-size:14px;opacity:.9;margin-bottom:16px">Villa við að hlaða gögnum úr gagnagrunni. Athugaðu nettenginguna og reyndu aftur.</div>'
        + '<button type="button" id="_db-le-retry" style="border:0;border-radius:10px;padding:12px 22px;background:#fff;color:#8a1010;font:inherit;font-size:15px;font-weight:800;cursor:pointer">↻ Reyna aftur</button>'
        + '</div>';
    }
    bar.style.display = 'block';
    var btn = document.getElementById('_db-le-retry');
    if (btn) btn.onclick = function() {
      bar.style.display = 'none';
      try { self.setSyncState('syncing'); } catch(_) {}
      if (self.sb) self.loadAll(); else self.init();
    };
  },

  // Company ids whose units are already in memory this session (including
  // a confirmed empty list). A later open must not hit uttaeki again.
  _companyFetched: {},

  // #company/<id> on a cold boot. 0 when the hash is some other view.
  // 357 keeps bootId even after the router rewrites the hash to another view.
  _bootCompanyId: function() {
    try {
      var m = String(location.hash || '').match(/^#(?:company|companies|fyrirtaeki)\/(\d+)/);
      if (m) return +m[1];
    } catch (_) {}
    try {
      var b = window.CoDeeplink && CoDeeplink.bootId;
      if (b) return +b;
    } catch (_) {}
    return 0;
  },

  // One company row (if it is not already in memory) and that company's units.
  // Shared promise so the deep-link and loadAll do not each fire the query.
  // Never pages through every uttaeki row. opts.force is the Endurnýja button:
  // refetch this company only.
  _primeCompany: function(id, opts) {
    id = +id;
    if (!id) return Promise.resolve(false);
    var force = !!(opts && opts.force);
    if (!force && this._companySlice && this._companySliceId === id) return this._companySlice;
    this._companySliceId = id;
    var self = this;
    this._companySlice = (async function() {
      var t0 = Date.now();
      while ((!self.sb || !window.Companies) && Date.now() - t0 < 8000) {
        await new Promise(function(r) { setTimeout(r, 30); });
      }
      if (!self.sb || !window.Companies) return false;
      function findCo() {
        var list = Companies.list;
        if (!list) return null;
        for (var i = 0; i < list.length; i++) {
          if (list[i] && +list[i].id === id) return list[i];
        }
        return null;
      }
      function putCo(row) {
        if (!row) return;
        var cur = findCo();
        if (cur) {
          Object.keys(cur).forEach(function(k) { if (!(k in row)) delete cur[k]; });
          Object.assign(cur, row);
          return;
        }
        if (!Array.isArray(Companies.list)) Companies.list = [];
        Companies.list.push(row);
      }
      var units = (self.cache && self.cache.units) || [];
      var have = false;
      // `_unitsComplete` eitt dugar EKKI þegar myndin kom úr ræsi-afritinu (360):
      // hún er heil en getur verið gömul, og prófíllinn myndi þá sýna gamla stöðu
      // án þess að spyrja. `_companyFetched[id]` stendur áfram — það er sett eftir
      // raunverulega sókn á ÞETTA fyrirtæki og er því marktækt.
      var afritEitt = !!self._unitsFromSnapshot;
      if (!force && ((self._unitsComplete && !afritEitt) || self._companyFetched[id])) have = true;
      // Raðir í minni telja EKKI sem „komið" þegar myndin er úr ræsi-afritinu:
      // það er nákvæmlega sá hópur sem má vera gamall. Mælt 12.10.2026 — fyrri
      // atrenna min lagadi adeins _unitsComplete-flytileidina og THESSI greip
      // samt, svo prófíllinn hélt áfram að sýna gamla stöðu.
      if (!have && !afritEitt) {
        for (var j = 0; j < units.length; j++) {
          if (units[j] && +units[j].fyrirtaeki_id === id) { have = true; break; }
        }
      }
      var jobs = [];
      if (force || !findCo()) {
        jobs.push(self.sb.from('fyrirtaeki').select('*').eq('id', id).maybeSingle().then(function(r) {
          if (!r || r.error || !r.data) return;
          if (!force && findCo()) return;
          putCo(r.data);
        }));
      }
      if (force || !have) {
        jobs.push(self.fetchAll(function(from, to) {
          return self.sb.from('uttaeki').select('*').eq('fyrirtaeki_id', id).order('id').range(from, to);
        }).then(function(rows) {
          self._mergeCompanyUnits(id, rows || []);
        }));
      }
      try {
        if (jobs.length) await Promise.all(jobs);
        self._companyFetched[id] = true;
        return !!findCo();
      } catch (e) {
        if (self._companySliceId === id) { self._companySlice = null; self._companySliceId = 0; }
        throw e;
      }
    })();
    return this._companySlice;
  },

  // After a full uttaeki pass, every company is already in memory, including
  // companies with zero rows. Profile open then skips the per-company fetch.
  _markCompaniesFetched: function() {
    var rows = (this.cache && this.cache.units) || [];
    for (var i = 0; i < rows.length; i++) {
      var fid = rows[i] && rows[i].fyrirtaeki_id;
      if (fid != null) this._companyFetched[fid] = true;
    }
    var list = window.Companies && Companies.list;
    if (!Array.isArray(list)) return;
    for (var j = 0; j < list.length; j++) {
      if (list[j] && list[j].id != null) this._companyFetched[list[j].id] = true;
    }
  },

  // Drop this company's previous rows and put the fresh slice in. Other
  // companies already in the cache stay. Indexes used by the profile are
  // updated for this id only.
  _mergeCompanyUnits: function(id, rows) {
    id = +id;
    if (!this.cache) this.cache = { jobs: [], units: [], schedule: [], history: [] };
    if (!Array.isArray(this.cache.units)) this.cache.units = [];
    var rest = [];
    for (var i = 0; i < this.cache.units.length; i++) {
      var u = this.cache.units[i];
      if (!u || +u.fyrirtaeki_id !== id) rest.push(u);
    }
    this.cache.units = rest.concat(rows);
    if (!this.cache.unitsByFid) this.cache.unitsByFid = Object.create(null);
    this.cache.unitsByFid[id] = rows.slice();
    if (!this.cache.unitsByClient) this.cache.unitsByClient = Object.create(null);
    for (var j = 0; j < rows.length; j++) {
      var row = rows[j];
      var k = row.client || '';
      if (!k) continue;
      var bucket = this.cache.unitsByClient[k] || (this.cache.unitsByClient[k] = []);
      var replaced = false;
      for (var n = 0; n < bucket.length; n++) {
        if (bucket[n].id === row.id) { bucket[n] = row; replaced = true; break; }
      }
      if (!replaced) bucket.push(row);
    }
  },

  // 17.12.2026 (verk 4a578011, ein sókn per töflu): ferskt() segir hvort vinnsluminnið (jobs, verklidur, tæki) er úr heildarsókn
  // sem lauk fyrir minna en 8 sek. Smáar talningar við ræsingu (hliðarstikan 15, Drög 143) lesa þá úr minni í stað þess að spyrja
  // sömu töflu aftur. Bíður (hám. maxBid ms) eftir heildarsókn sem er Í GANGI en ræsir aldrei sókn. false = engin fersk
  // sókn til: kallandinn spyr þá þjóninn eins og áður. Engin gögn eru geymd hér — aðeins tímastimpill.
  _ferskurAt: 0,
  _saekirNuna: null,
  ferskt: function(maxBid) {
    var self = this;
    var gilt = function() { return !!(self._ferskurAt && Date.now() - self._ferskurAt < 8000); };
    if (gilt()) return Promise.resolve(true);
    var p = self._saekirNuna;
    // Ræsing: fyrsta heildarsóknin er ekki farin af stað (hún bíður eftir innskráningu og ræsi-skyndiminni, mælt ~2,3 s) — beðið eftir
    // atburðinum í stað þess að segja „ekkert ferskt" og spyrja töfluna sjálfa. Aðeins fyrstu 12 sek. síðunnar og aðeins meðan
    // engin fersk sókn hefur lokið; komi hún ekki innan tímamarka er spurt eins og áður.
    if (!p && !self._ferskurAt && typeof performance !== 'undefined' && performance.now() < 12000 && typeof document !== 'undefined' && document.addEventListener) {
      p = new Promise(function(r) { var f = function() { try { document.removeEventListener('db-ferskt', f); } catch (_) {} r(); }; document.addEventListener('db-ferskt', f); });
    }
    if (!p) return Promise.resolve(false);
    return Promise.race([
      p.then(function() { return gilt(); }, function() { return false; }),
      new Promise(function(r) { setTimeout(function() { r(false); }, maxBid || 6000); })
    ]);
  },

  loadAll: async function(opts) {
    var _klar, _min = new Promise(function(r) { _klar = r; });
    this._saekirNuna = _min;
    this.setSyncState('syncing');
    try {
      // 01.10.2026: #company/<id> paints from this company's rows only.
      // The seven uttaeki pages (select * order=client) do not run just
      // because a profile opened. Endurnýja refetches this company.
      // Hlaða passes forceUnits: one press, the whole table, then profiles
      // read memory. A cold profile with an empty cache still fetches one company.
      var forceUnits = !!(opts && opts.forceUnits);
      var onUnits = (opts && typeof opts.onUnits === 'function') ? opts.onUnits : null;
      var bootCo = this._bootCompanyId();
      if (bootCo && !forceUnits) {
        try { await this._primeCompany(bootCo); }
        catch (e) { console.warn('[db] prófíl-sneið', e && e.message); }
        try { if (window.__paintBootCompany) window.__paintBootCompany(bootCo); }
        catch (e2) { console.warn('[db] prófíl-málun', e2 && e2.message); }
      }
      // Paginate uttaeki: PostgREST default cap is 1000 rows. We now have
      // 3,777+ active rows (after the bulk insert from arsskodun) so a
      // single .select() returns at most 1000. Fetch in chunks via .range()
      // until exhausted so the full cache is consistent with the DB.
      // 21.09.2026 (afköst, mælt á lifandi): síðurnar 7 voru sóttar Í RÖÐ (~1,5–2 s af hreinni bið við hverja ræsingu).
      // Nú: fyrsta síðan með count:'exact', hinar SAMHLIÐA með sömu röðun (client, id) og sömu síðumörkum, lagðar saman
      // í réttri röð. Sannprófun áður en niðurstaðan er notuð: fjöldi = talning þjónsins OG hvert id einkvæmt. Bregðist
      // annað hvort (röð bættist við / færðist milli síðna á meðan) tekur gamla raðbundna leiðin við — aldrei hálft mengi.
      async function loadAllUttaeki(sb) {
        try {
          var hradi = await loadAllUttaekiSamhlida(sb);
          if (hradi) return hradi;
        } catch (e) { console.warn('[db] samhliða uttaeki-sókn brást — raðbundin leið tekur við:', e && e.message); }
        return loadAllUttaekiIRod(sb);
      }
      async function loadAllUttaekiSamhlida(sb) {
        var pageSize = 1000;
        var mk = function (start, qopts) { return sb.from('uttaeki').select('*', qopts).order('client').order('id').range(start, start + pageSize - 1); };
        var fyrsta = await mk(0, { count: 'exact' });
        if (fyrsta.error) throw fyrsta.error;
        var rows0 = fyrsta.data || [], alls = fyrsta.count;
        if (rows0.length < pageSize) {
          if (onUnits) onUnits({ done: 1, pages: 1, rows: rows0.length });
          return { data: rows0 };
        }
        if (typeof alls !== 'number' || alls > 50000) return null;
        var byrjanir = [];
        for (var st = pageSize; st < alls; st += pageSize) byrjanir.push(st);
        var pages = 1 + byrjanir.length;
        var done = 1;
        if (onUnits) onUnits({ done: 1, pages: pages, rows: rows0.length });
        var svor = await Promise.all(byrjanir.map(function (st) {
          return mk(st).then(function (res) {
            done++;
            if (onUnits) onUnits({ done: done, pages: pages, rows: rows0.length });
            return res;
          });
        }));
        var allt = rows0;
        for (var i = 0; i < svor.length; i++) { if (svor[i].error) throw svor[i].error; allt = allt.concat(svor[i].data || []); }
        var ids = {}; var einkvaemt = true;
        for (var k = 0; k < allt.length; k++) { var id = allt[k] && allt[k].id; if (ids[id]) { einkvaemt = false; break; } ids[id] = 1; }
        if (allt.length !== alls || !einkvaemt) { console.warn('[db] uttaeki: samhliða mengi stemmdi ekki (' + allt.length + '/' + alls + ', einkvæmt=' + einkvaemt + ') — sæki í röð'); return null; }
        if (onUnits) onUnits({ done: pages, pages: pages, rows: allt.length });
        return { data: allt };
      }
      async function loadAllUttaekiIRod(sb) {
        var pageSize = 1000;
        var allRows = [];
        var pageNo = 0;
        for (var start = 0; ; start += pageSize) {
          // 2026-08-17: .order('id') tiebreaker — ORDER BY client eitt og sér er
          // ekki einkvæmt (hundruð raða deila sama client) svo Postgres má raða
          // jafningjum MISMUNANDI milli síðu-fyrirspurna og raðir detta þá milli
          // síðna: skyndiminnið endaði með 6191 af 6197 tækjum og Afltak (6 ný
          // tæki) „átti engin tæki" — reikningsglugginn opnaðist ekki.
          var res = await sb.from('uttaeki').select('*').order('client').order('id').range(start, start + pageSize - 1);
          if (res.error) throw res.error;
          var rows = res.data || [];
          allRows = allRows.concat(rows);
          pageNo++;
          if (onUnits) onUnits({ done: pageNo, pages: pageNo + (rows.length < pageSize ? 0 : 1), rows: allRows.length });
          if (rows.length < pageSize) break;
          if (start > 50000) break; // safety stop
        }
        return { data: allRows };
      }
      // verkbeidnir + verklidur ALSO hit the 1000-row cap (verklidur is at ~926
      // and climbing). A single .select() there silently returns only the first
      // 1000 rows — jobs would then lose their unit rows (Counter/Workshop unit
      // counts + Income go wrong) with no error. Page through both like uttaeki.
      var self = this;
      // Profile open is not a reason to download every device. Keep the
      // slice _primeCompany already merged. Other screens that call loadAll
      // without a boot company still get the full table.
      var skipFullUnits = !!bootCo && !forceUnits;
      // 01.10.2026: Uppfærsluborð (431). Handvirkt / Af sleppir endurtekinni
      // heildarsókn á uttaeki þegar tækin eru þegar í minni. Hlaða sendir forceUnits.
      try {
        if (!skipFullUnits && window.Uppfaerslubord && typeof Uppfaerslubord.skipFullUnits === 'function' && Uppfaerslubord.skipFullUnits(!!forceUnits)) {
          skipFullUnits = true;
        }
      } catch (_) {}
      var [j, v, u, s, h] = await Promise.all([
        self.fetchAll(function(from,to){ return self.sb.from('verkbeidnir').select('*').order('created_at', {ascending:false}).order('id').range(from,to); }).then(function(data){ return { data: data }; }),
        self.fetchAll(function(from,to){ return self.sb.from('verklidur').select('*').order('id').range(from,to); }).then(function(data){ return { data: data }; }),
        skipFullUnits ? Promise.resolve({ skipped: true }) : loadAllUttaeki(this.sb),
        this.sb.from('dagskra').select('*').order('date'),
        // 17.12.2026: `_gk_audit` raðirnar eru vélrænar vörður-færslur, ekki skoðunarsaga (sama sía og detailview.js og
        // patch 58). Án hennar voru allar 20 nýjustu þannig: um 150 KB við hverja ræsingu og hrátt JSON í sögunni.
        this.sb.from('skodunar_saga').select('*').neq('result','_gk_audit').order('created_at', {ascending:false}).limit(20)
      ]);
      // Merge units into jobs
      this.cache.jobs = (j.data||[]).map(function(job) {
        job.units = (v.data||[]).filter(function(u) { return u.job_id === job.id; });
        return job;
      });
      if (!(u && u.skipped)) {
        this.cache.units = u.data || [];
        this._unitsComplete = true;
        // Ferskt úr þjóni — afrits-merkið (360) á ekki lengur við.
        this._unitsFromSnapshot = false;
        this._markCompaniesFetched();
        try { if (window.Uppfaerslubord && Uppfaerslubord.note) Uppfaerslubord.note('taeki'); } catch (_) {}
      }
      this.cache.schedule = s.data || [];
      this.cache.history = h.data || [];
      // 2026-05-08: Pre-bucket units by client name ONCE here so callers
      // (Companies.render, 89-monthly-strip, features.js, …) can do
      // O(1) lookup instead of O(N) filter per company. At 456 companies
      // × 3000 units this saves 1.36M iterations on every render.
      this.cache.unitsByClient = Object.create(null);
      // 2026-09-08: nafna-holfid eitt og ser er ekki nog. `client` getur verid
      // stadnad (endurnefnt felag, eda taeki stofnad med gamla nafninu i minni)
      // og tha hverfur taekid ur hverri talningu sem les thetta holf — mælt a
      // fid 1570. Vid byggjum thvi BÆÐI holfin i somu ferd: `unitsByFid` er
      // sannleikurinn, `unitsByClient` er varaleid fyrir radir sem bera engan
      // fyrirtaeki_id. Kostnadurinn er ein onnur uppfletting a hverja rod.
      this.cache.unitsByFid = Object.create(null);
      var arr = this.cache.units;
      for (var i = 0; i < arr.length; i++) {
        var fid = arr[i].fyrirtaeki_id;
        if (fid != null) {
          (this.cache.unitsByFid[fid] = this.cache.unitsByFid[fid] || []).push(arr[i]);
        }
        var k = arr[i].client || '';
        if (!k) continue;
        (this.cache.unitsByClient[k] = this.cache.unitsByClient[k] || []).push(arr[i]);
      }
      // Ein leid sem allir kallendur eiga ad nota: auðkennið raedur, nafnid
      // saekir AÐEINS munadarlausar radir (fyrirtaeki_id NULL) svo systkinastadur
      // med sama nafni dragist aldrei inn.
      this.unitsFor = function (co) {
        if (!co) return [];
        var id = (typeof co === 'object') ? co.id : co;
        var nafn = (typeof co === 'object') ? co.nafn : null;
        var medId = (id != null && this.cache.unitsByFid[id]) || [];
        var vidNafn = (nafn && this.cache.unitsByClient[nafn]) || [];
        if (id == null) return vidNafn.slice();
        var ut = medId.slice();
        for (var j = 0; j < vidNafn.length; j++) {
          if (vidNafn[j].fyrirtaeki_id == null) ut.push(vidNafn[j]);
        }
        return ut;
      };
      this.setSyncState('online');
      this.online = true;
      this._lastLoadOk = Date.now();
      var _le = document.getElementById('db-load-error'); if (_le) _le.style.display = 'none';
      this._ferskurAt = Date.now();
      try { document.dispatchEvent(new CustomEvent('db-ferskt')); } catch (_) {}
      App.refreshAll();
    } catch(e) {
      console.error('Load villa:', e);
      // Real load failure — do NOT fall back to demo data (it silently showed
      // fake customers). Keep last-good data if we have it; else show a retry
      // error state. setSyncState('error') happens inside showLoadError.
      this.showLoadError(e);
    } finally {
      _klar();
      if (this._saekirNuna === _min) this._saekirNuna = null;
    }
  },

  subscribeRealtime: function() {
    if (!this.sb) return;
    var self = this;
    // 2026-05-08: Áður triggaði HVAÐA breyting sem var (insert/update/delete
    // á hvaða töflu sem er) full `loadAll()` sem sækir 5 töflur og endurraðar
    // 3 view. Á 400+ fyrirtækjum + 3000 tækjum + autosave á hverja innslátt
    // verður þetta sjálfsgrafandi: hver innsláttur kveikir á 5 fyrirspurnum
    // og 3 view-renderum sem aftur trigga ný observer-fíringar á öðrum
    // tækjum sem allir notendur eru að nota samtímis.
    //
    // Núna er debounced (3 sek) og BARA aktíverað ef breytingin er á töflu
    // sem aktíva view-ið þarf. Annars uppfærum við bara cache fyrir
    // tilteknu töfluna í staðinn fyrir loadAll.
    var _debounce = null;
    var _pendingTables = new Set();
    function applyChange() {
      _debounce = null;
      var tables = Array.from(_pendingTables);
      _pendingTables.clear();
      // Look up which view is currently active and decide if we need a full
      // reload. The cheap path: just refresh the affected table.
      var activeView = (window.App && App.view) || (document.querySelector('.view.active') || {}).id || '';
      var activeId = String(activeView).replace(/^view-/, '');
      // Workshop / Counter / Field views read jobs+units → need verkbeidnir/verklidur
      // Companies view reads units → need uttaeki
      // Most other views are independent of these tables
      var viewsNeedingJobs = ['workshop', 'counter', 'sala', 'field', 'dashboard', 'home'];
      var viewsNeedingUnits = ['companies', 'field', 'lanstaeki', 'workshop', 'home', 'dashboard'];
      var needsJobs = tables.some(function(t){return t==='verkbeidnir'||t==='verklidur';}) && viewsNeedingJobs.indexOf(activeId) >= 0;
      // 2026-06-11: when a company DETAIL is open, its own edit handlers
      // already update DB.cache + re-render in place. Running a full loadAll()
      // (all ~5k units across 5 tables) + App.refreshAll() on every uttaeki
      // write just re-fetches everything and re-decorates the whole profile —
      // that was the "company profile reloads / loads popping up and changing"
      // slowness. Skip the heavy reload while a detail is open.
      var _coMain = document.getElementById('companies-main');
      var _coDetailOpen = !!(_coMain && _coMain.querySelector('button[onclick*="Companies.openEdit"], button[onclick*="Companies.render"]'));
      var needsUnits = tables.indexOf('uttaeki') >= 0 && viewsNeedingUnits.indexOf(activeId) >= 0
        && !(activeId === 'companies' && _coDetailOpen);
      if (needsJobs || needsUnits) {
        self.loadAll();
      }
      // For companies/vidskiptavinir table changes, just nudge the
      // module-level reloaders if available — much cheaper than loadAll.
      // 17.09.2026: tómu catch-in í þessum fjórum ýtingum eru RÉTT — þetta eru
      // valkvæðar endurhleðslur á einingum sem gætu verið óhlaðnar; mistakist
      // ein hleðst hún hvort eð er þegar viðkomandi flipi er opnaður. Ekkert
      // skrif og engin staða ræðst af þeim.
      // 01.10.2026: opinn prófíll endurhleður ekki öll ~1200 fyrirtæki þegar
      // ein röð breytist. 421 sækir þá eina röð. Hlaða sækir listann.
      var _listiOpinn = !!(_coMain && _coMain.querySelector('.company-grid'));
      if (tables.indexOf('fyrirtaeki') >= 0 && !_coDetailOpen && _listiOpinn && window.Companies && typeof Companies.load === 'function') {
        try { Companies.load(); } catch(e){}
      }
      if (tables.indexOf('vidskiptavinir') >= 0 && window.Vidskiptavinir && typeof Vidskiptavinir.load === 'function') {
        try { Vidskiptavinir.load(); } catch(e){}
      }
      // 2026-09-01 (Agnar: "erum að vinna í nokkrum tölvum og stundum henda
      // okkar á milli"). Þjónustuborðið hafði ENGA lifandi samstillingu —
      // hvorki hér né í patch 231 (engin .channel/subscribe/setInterval þar).
      // Það hlóðst aðeins við opnun, svo mál sem samstarfsmaður bjó til sást
      // aldrei fyrr en endurhlaðið var. Aðeins endurhlaðið þegar borðið er
      // RAUNVERULEGA opið — annars er þetta ókeypis; sama regla og gildir um
      // jobs/units hér að ofan.
      // Spjallid (patch 347) — glodin a hlidarstikunni a ad kvikna strax,
      // lika thegar bordid er lokad. Thess vegna EKKERT .active-skilyrdi her.
      if (tables.indexOf('spjall') >= 0 && typeof window.SpjallRefresh === 'function') {
        try { window.SpjallRefresh(); } catch(e){}
      }
      // Þjónustuborð 2 (368) — gamla verkborðið (231) er farið 11.09.2026.
      if (tables.indexOf('thjonustubeidni') >= 0
          && window.Thjonustubord5 && typeof Thjonustubord5.load === 'function') {
        var _t5Open = document.getElementById('view-bord');
        _t5Open = _t5Open && _t5Open.classList.contains('active');
        if (_t5Open) { try { Thjonustubord5.load(true); } catch(e){} }
      }
      // Other tables (solur, app_settings, etc.) — let observers/views
      // refetch lazily when they become active.
    }
    // 2026-08-01 (ósk Agnars): ÁÐUR var þetta EIN ósíuð áskrift á ALLT
    // `schema:'public'` — sami Supabase-grunnur og Brunahólf notar, svo ÞESSI
    // vafraflipi fékk líka hverja einustu breytingu í Brunahólfs-töflunum
    // (email_digest, ajour_registrations, automation_runs, redder_invoices …)
    // þó kóðinn hér fyrir neðan hunsi þær hvort eð er. Skorðum áskriftina við
    // AÐEINS þær töflur sem applyChange() bregst raunverulega við — minnkar
    // umferðina verulega og gerir tenginguna síður viðkvæma fyrir álagi sem á
    // ekkert skylt við þetta app.
    var RT_TABLES = ['uttaeki', 'verkbeidnir', 'verklidur', 'fyrirtaeki', 'vidskiptavinir', 'thjonustubeidni', 'spjall'];
    var ch = this.sb.channel('changes');
    RT_TABLES.forEach(function (tbl) {
      ch.on('postgres_changes', { event: '*', schema: 'public', table: tbl }, function (payload) {
        var t = payload && payload.table;
        if (t) _pendingTables.add(t);
        // 25.09.2026: athugasemd fyrirtækis (banner_note = Ferðanóta) frá annarri vél birtist STRAX á öllum opnum
        // skjám (fyrirtækjasíða, Ársskoðun, Verkstæði) — bíður ekki 5 s endurhleðsluna. Hlustendur sleppa reit í ritun.
        try {
          var nr = payload && payload.new;
          if (t === 'fyrirtaeki' && nr && nr.id != null && Object.prototype.hasOwnProperty.call(nr, 'banner_note')) {
            var gamalt = payload.old && Object.prototype.hasOwnProperty.call(payload.old, 'banner_note') ? payload.old.banner_note : undefined;
            if (gamalt === undefined || gamalt !== nr.banner_note) {
              document.dispatchEvent(new CustomEvent('fyrirtaeki-nota', { detail: { id: +nr.id, texti: nr.banner_note || '', uppruni: 'rt' } }));
            }
          }
        } catch (_) {}
        if (_debounce) clearTimeout(_debounce);
        // 2026-06-11: 3s → 5s so a burst of edits (e.g. flipping several tæki
        // statuses) coalesces into one refresh instead of several.
        _debounce = setTimeout(applyChange, 5000);
      });
    });
    ch.subscribe(function (status) { console.log('[db-rt] channel status:', status); });
  },

  // ---- JOBS ----
  getJobs: function() { return this.cache.jobs; },
  getJob: function(id) { return this.cache.jobs.find(function(j) { return j.id === id; }); },
  getActiveJobs: function() { return this.cache.jobs.filter(function(j) { return j.status !== 'collected' && j.status !== 'eytt'; }); },
  getReadyJobs: function() { return this.cache.jobs.filter(function(j) { return j.status === 'ready'; }); },
  getWorkshopJobs: function() { return this.cache.jobs.filter(function(j) { return j.status === 'received' || j.status === 'inprogress'; }); },

  createJob: async function(data) {
    if (!this.online) { Toast.show('Engin nettenging — verk vistað staðbundið'); return this.createJobLocal(data); }
    this.setSyncState('syncing');
    var jobRes = await this.sb.from('verkbeidnir').insert({
      num: data.num, status: 'received',
      customer: data.customer, phone: data.phone,
      dropoff: data.dropoff, pickup: data.pickup, notes: data.notes,
      verd: data.verd ? parseFloat(data.verd) : 0
    }).select().single();
    if (jobRes.error) { Toast.show('Villa: ' + jobRes.error.message); return null; }
    var jobId = jobRes.data.id;
    var unitInserts = data.units.map(function(u, i) {
      return { job_id: jobId, serial: data.num.replace('#','SÆ-').replace('-','-') + String.fromCharCode(65+i), type: u.type, size: u.size, service: u.service, status: 'received' };
    });
    // 17.09.2026: .insert() kastar ekki — villan kom í .error og var hunsuð.
    // Verkbeiðnin varð þá til TÓM (engir verkliðir) og notandinn fékk enga
    // viðvörun: tækin sem hann sló inn voru hvergi til og verkið birtist autt
    // á verkstæðinu. Verkbeiðnin sjálf er komin inn, svo við skilum henni
    // áfram (annars stofnar notandinn hana tvisvar) en segjum hreint frá.
    var unitRes = await this.sb.from('verklidur').insert(unitInserts);
    if (unitRes && unitRes.error) {
      // alert, ekki Toast: kallandinn (modal.js createJob-hnappurinn) birtir
      // „Verk … stofnað ✓" strax á eftir og toast hyrfi undir þeim borða.
      alert('Verkbeiðnin ' + data.num + ' var stofnuð EN TÆKIN vistuðust ekki.\n\n'
        + (unitRes.error.message || 'óþekkt villa') + '\n\n'
        + 'Verkið er tómt — opnaðu það og skráðu tækin aftur. Miðinn sem prentast núna sýnir engin tæki.');
      try { if (window.logProblem) window.logProblem('verklidur_insert_failed', 'verk ' + data.num + ': ' + String(unitRes.error.message || unitRes.error).slice(0, 160)); } catch (_) {}
    }
    await this.loadAll();
    return this.getJob(jobId);
  },

  createJobLocal: function(data) {
    var id = Date.now();
    var job = { id, num: data.num, status: 'received', customer: data.customer, phone: data.phone, dropoff: data.dropoff, pickup: data.pickup, notes: data.notes, verd: data.verd ? parseFloat(data.verd) : 0,
      units: data.units.map(function(u, i) { return { id: Date.now()+i, job_id: id, serial: data.num.replace('#','SÆ-') + String.fromCharCode(65+i), type: u.type, size: u.size, service: u.service, status: 'received' }; }) };
    this.cache.jobs.unshift(job);
    return job;
  },

  updateJobStatus: async function(id, status) {
    // 30.12.2026: supabase-js kastar ekki, svo hafnað skrif færði verkið á skjánum en hvergi annars staðar. false = ekkert breyttist.
    if (this.online && !(await this._stadaVistud('verkbeidnir', id, status))) return false;
    var job = this.getJob(id);
    if (job) {
      job.status = status;
      // 2026-05-24: When promoting a job to 'ready', cascade any unfinished
      // units to 'done' so the workshop column shows full progress. Broken
      // units MUST be preserved — the pickup flow keys off `status==='broken'`
      // to default-uncheck them in the Sókn modal. Previously this loop
      // overwrote broken→done, silently re-delivering bad units.
      if (status === 'ready') job.units.forEach(function(u) { if (u.status !== 'broken' && u.status !== 'eytt') u.status = 'done'; });
    }
    App.refreshAll();
    return true;
  },

  _stadaVistud: async function(tafla, id, status) {
    var villa = null;
    try { var r = await this.sb.from(tafla).update({status}).eq('id', id); villa = r && r.error; } catch (e) { villa = e; }
    if (!villa) return true;
    console.warn('[db] staða vistaðist ekki', tafla, id, villa);
    try { if (window.logProblem) window.logProblem('stada_vistadist_ekki', tafla + ':' + String(villa.message || villa).slice(0, 140)); } catch (_) {}
    if (window.Toast && Toast.show) Toast.show('⚠ Staðan vistaðist EKKI — athugaðu nettenginguna og reyndu aftur');
    return false;
  },

  updateUnitStatus: async function(jobId, unitId, status) {
    if (this.online && !(await this._stadaVistud('verklidur', unitId, status))) return false;
    var job = this.getJob(jobId);
    if (job) {
      var unit = job.units.find(function(u) { return u.id === unitId; });
      if (unit) unit.status = status;
      // 2026-05-24: Auto-promote the whole verkbeidni to 'ready' (= moves
      // to Afgreiðsla column) as soon as the last outstanding unit gets a
      // 'done' or 'broken' click. Before this, the user had to click
      // Tilbúið twice — once on the tile, once on the job card. Broken
      // units count as "accounted for"; pickup flow handles non-delivery.
      var allAccountedFor = (status === 'done' || status === 'broken')
        && job.units.every(function(u) { return u.status === 'done' || u.status === 'broken' || u.status === 'eytt'; });
      if (allAccountedFor && job.status !== 'ready') {
        const ok = await this.updateJobStatus(jobId, 'ready'); if (!ok) App.refreshAll(); return ok;   // tækið sjálft vistaðist
      }
      if (job.status === 'received') { const ok = await this.updateJobStatus(jobId, 'inprogress'); if (!ok) App.refreshAll(); return ok; }
    }
    App.refreshAll();
    return true;
  },

  // ---- FIELD UNITS ----
  getUnits: function() { return this.cache.units; },
  getUnit: function(id) { return this.cache.units.find(function(u) { return u.id === id; }); },
  findBySerial: function(s) { return this.cache.units.find(function(u) { return u.serial.toLowerCase() === s.toLowerCase().trim(); }); },
  getOverdue: function() { var today=new Date().toISOString().substring(0,10); return this.cache.units.filter(function(u){ return !taekiUrNotkun(u.status) && u.next_insp && u.next_insp < today; }); },
  getDue: function() { var today=new Date().toISOString().substring(0,10); var d=new Date(); d.setDate(d.getDate()+30); var in30=d.toISOString().substring(0,10); return this.cache.units.filter(function(u){ return !taekiUrNotkun(u.status) && u.next_insp && u.next_insp >= today && u.next_insp <= in30; }); },

  addUnit: async function(data) {
    var today = new Date().toISOString().slice(0,10);
    var nextYear = (parseInt(today.slice(0,4))+1) + today.slice(4);
    var serial = 'SÆ-' + new Date().getFullYear() + '-' + String(Math.floor(Math.random()*9000)+1000);
    // 2026-08-30 (regla 0 + verk 3):
    //   • status var HARÐKÓÐAÐ 'ok'. Allt annað í kerfinu notar 'active' (4.802
    //     raðir) og hver einasta talning síar á það — 74 tæki á 8 fyrirtækjum
    //     urðu því ósýnileg. Kirkjuvellir #708 misstu 4 duft-tæki þannig og
    //     bæði Agnar og Claude skráðu þau aftur: reikningur upp á 152.880 í
    //     stað 121.713.
    //   • Hvorki fyrirtaeki_id né customer_base_id fylgdi með — aðeins
    //     nafnastrengur. Listinn síar á id og sá þau ekki; reikningurinn telur
    //     á nafni og taldi þau. Notandinn sér 1 og borgar fyrir 2.
    var _fid = (data.fyrirtaeki_id != null && data.fyrirtaeki_id !== '') ? Number(data.fyrirtaeki_id) : null;
    var _bid = (data.customer_base_id != null && data.customer_base_id !== '') ? Number(data.customer_base_id) : null;
    // Base-id-ið er sótt af fyrirtækinu ef það fylgdi ekki — ein uppfletting,
    // engin ágiskun.
    if (_fid != null && _bid == null) {
      // 17.09.2026: þögnin hér er RÉTT — uppflettingin er í minnislista sem
      // getur verið óhlaðinn. Mistakist hún fer röðin inn með fyrirtaeki_id
      // (aðalslóðin) og base-id-ið vantar bara; ekkert skrif tapast.
      try {
        var _c = (window.Companies && Companies.list || []).find(function (x) { return +x.id === _fid; });
        if (_c && _c.customer_base_id != null) _bid = Number(_c.customer_base_id);
      } catch (_) {}
    }
    var row = { serial, type: data.type, size: data.size, client: data.client, location: data.location, last_insp: data.inst||today, next_insp: data.next||nextYear, status: 'active', pressure: 14 };
    if (_fid != null) row.fyrirtaeki_id = _fid;
    if (_bid != null) row.customer_base_id = _bid;
    if (this.online) {
      var res = await this.sb.from('uttaeki').insert(row).select().single();
      // 30.12.2026: hér kom tilbúin röð með gerviauðkenni þótt skráningin félli, og QR-miði prentaðist með raðnúmeri sem var hvergi til.
      if (res.error || !res.data) {
        console.warn('[addUnit]', res.error);
        try { if (window.logProblem) window.logProblem('taeki_vistadist_ekki', String((res.error && res.error.message) || 'engin röð').slice(0, 160)); } catch (_) {}
        return null;
      }
      this.cache.units.push(res.data);
      return res.data;
    } else {
      var u = { ...row, id: Date.now() };
      this.cache.units.push(u);
      return u;
    }
  },

  addInspection: async function(unitId, data) {
    var today = new Date().toISOString().slice(0,10);
    var nextYear = (parseInt(today.slice(0,4))+1) + today.slice(4);
    var unit = this.getUnit(unitId);
    if (!unit) return;
    var newStatus = data.result === 'pass' ? 'ok' : 'overdue';
    // 17.09.2026: hvorki .update() né .insert() kasta — villan kom í .error og
    // var hunsuð. Skjárinn sýndi tækið skoðað (reitirnir hér að neðan eru
    // settir ÁÐUR en skrifað er) en dagsetningin komst aldrei í gagnagrunninn:
    // við næstu hleðslu stóð tækið aftur sem óskoðað/útrunnið og úttektin taldist
    // óunnin þótt starfsmaðurinn hefði klárað hana. Geymum fyrri gildin svo
    // staðbundna breytingin sé tekin til baka mistakist skrifið.
    var fyrri = { last_insp: unit.last_insp, next_insp: unit.next_insp, status: unit.status, pressure: unit.pressure };
    unit.last_insp = today; unit.next_insp = nextYear; unit.status = newStatus; unit.pressure = parseInt(data.pressure)||unit.pressure;
    if (this.online) {
      var uRes = await this.sb.from('uttaeki').update({ last_insp: today, next_insp: nextYear, status: newStatus, pressure: unit.pressure }).eq('id', unitId);
      if (uRes && uRes.error) {
        unit.last_insp = fyrri.last_insp; unit.next_insp = fyrri.next_insp; unit.status = fyrri.status; unit.pressure = fyrri.pressure;
        // alert, ekki Toast: kallandinn (modal.js submitInspect) birtir
        // „✓ Skoðun í lagi" strax á eftir hvað sem gerist, og toast hyrfi undir
        // þeim borða. Alert er það eina sem notandinn getur ekki misst af.
        alert('Skoðunin vistaðist EKKI á tækið ' + (unit.serial || unitId) + '.\n\n'
          + (uRes.error.message || 'óþekkt villa') + '\n\n'
          + 'Tækið stendur óbreytt í skránni og telst áfram óskoðað — skráðu skoðunina aftur.');
        try { if (window.logProblem) window.logProblem('skodun_uttaeki_update_failed', 'tæki ' + unitId + ': ' + String(uRes.error.message || uRes.error).slice(0, 160)); } catch (_) {}
        App.refreshAll();
        return false;
      }
      var sRes = await this.sb.from('skodunar_saga').insert({ unit_id: unitId, date: today, tech: 'Jón S.', result: data.result, pressure: unit.pressure, weight: data.weight, notes: data.notes });
      if (sRes && sRes.error) {
        // Dagsetningarnar eru komnar inn (það er peninga-/skipulagsatriðið) en
        // sagan vantar — segjum frá, rúllum EKKI dagsetningunum til baka.
        alert('Skoðunardagsetningin vistaðist á tækið, EN skoðunin skráðist ekki í sögu þess.\n\n'
          + (sRes.error.message || 'óþekkt villa') + '\n\n'
          + 'Tækið er rétt dagsett; skoðunin sést bara ekki í sögunni.');
        try { if (window.logProblem) window.logProblem('skodunar_saga_insert_failed', 'tæki ' + unitId + ': ' + String(sRes.error.message || sRes.error).slice(0, 160)); } catch (_) {}
      }
    }
    this.cache.history.unshift({ id: Date.now(), date: today, client: unit.client, tech: 'Jón S.', result: data.result, notes: data.notes });
    App.refreshAll();
    return true;
  },

  // ---- DEMO DATA (when no Supabase) ----
  loadDemoData: function() {
    this.cache.jobs = [
      { id:1, num:'#2025-041', status:'inprogress', customer:'Jón Sigurðsson', phone:'+354 691 2345', dropoff:'2025-04-17', pickup:'2025-04-18', notes:'Kanna þykkt á gömlum tækjum',
        units:[ {id:11,job_id:1,serial:'SÆ-2025-0041A',type:'ABC Duft',size:'6 kg',service:'Hlaðning',status:'done'}, {id:12,job_id:1,serial:'SÆ-2025-0041B',type:'CO₂',size:'5 kg',service:'Hlaðning + Skoðun',status:'received'}, {id:13,job_id:1,serial:'SÆ-2025-0041C',type:'ABC Duft',size:'9 kg',service:'Hlaðning',status:'received'} ]},
      { id:2, num:'#2025-040', status:'ready', customer:'Bryndís Halldórsdóttir', phone:'+354 862 7890', dropoff:'2025-04-16', pickup:'2025-04-17', notes:'',
        units:[ {id:14,job_id:2,serial:'SÆ-2025-0040A',type:'Froðu',size:'9 L',service:'Skoðun',status:'done'} ]},
      { id:3, num:'#2025-039', status:'received', customer:'Sigríður Björnsdóttir', phone:'+354 776 5432', dropoff:'2025-04-17', pickup:'2025-04-18', notes:'Viðgerð á handfangi',
        units:[ {id:15,job_id:3,serial:'SÆ-2025-0039A',type:'Froðu',size:'9 L',service:'Viðgerð',status:'received'}, {id:16,job_id:3,serial:'SÆ-2025-0039B',type:'ABC Duft',size:'6 kg',service:'Skoðun',status:'received'} ]}
    ];
    this.cache.units = [
      {id:101,serial:'SÆ-2023-0044',type:'CO₂',size:'5 kg',client:'Harpa',location:'Aðalsal',last_insp:'2024-11-10',next_insp:'2025-11-10',status:'ok',pressure:14},
      {id:102,serial:'SÆ-2022-0019',type:'ABC Duft',size:'6 kg',client:'Keflavíkurflugvöllur',location:'Hlið B',last_insp:'2024-01-15',next_insp:'2025-01-15',status:'overdue',pressure:11},
      {id:103,serial:'SÆ-2024-0012',type:'Vatn',size:'9 L',client:'Ísafjörður Hótel',location:'Eldhús',last_insp:'2024-12-01',next_insp:'2025-06-01',status:'due',pressure:13}
    ];
    this.cache.schedule = [
      {id:1,date:'2025-04-18',time:'13:00',client:'Keflavíkurflugvöllur',units:24,tech:'Anna Björnsdóttir'},
      {id:2,date:'2025-04-22',time:'10:00',client:'Ráðhús Reykjavíkur',units:12,tech:'Karl Magnússon'}
    ];
    this.cache.history = [
      {id:1,date:'2025-03-15',client:'Harpa',tech:'Jón S.',result:'pass',notes:'Öll tæki í lagi'},
      {id:2,date:'2025-02-20',client:'Keflavíkurflugvöllur',tech:'Anna B.',result:'pass',notes:'2 tæki skipt út'}
    ];
    App.refreshAll();
  }
};
