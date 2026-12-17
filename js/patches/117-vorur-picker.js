/* Sameiginlegt vöruval fyrir úttektir, verkstæði, sölu og verðlista. */
(() => {
  if (window.__vorurPickerInstalled) return;
  window.__vorurPickerInstalled = true;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  // Íslensk þúsundamörk, engin aukastafur (12900 → „12.900").
  function fmtNum(n) { return Math.round(Number(n) || 0).toLocaleString('is-IS'); }
  function getSB() { return (window.DB && window.DB.sb) || null; }

  function iconFor(cat, size) { return window.UIIcons ? UIIcons.flokkurSvg(cat, { size }) : ''; }

  // „Mest notað" — nýjustu val notandans (localStorage) fyrst, svo sjálfgefnir
  // skýrslu-þjónustuliðir svo reiturinn er aldrei tómur í fyrsta skipti.
  // 23.10.2026 (mál #1240, samþykkt): „Mest notað" var enn í vafra einnar vélar (vp_recent_v1). Nú í Vidmot (472) eins og
  // uppáhaldið (15.10): sama listi á öllum vélum, nýjasta ræður. Gamli lykillinn er einskiptis upphafsgildi og er fjarlægður.
  const RECENT_KEY = 'vp_recent_v1';
  const RECENT_V = 'vorur.nylega';
  try { if (window.Vidmot && Vidmot.flytja) { Vidmot.flytja(RECENT_V, RECENT_KEY, v => (Array.isArray(v) && v.length) ? v.map(String) : undefined); localStorage.removeItem(RECENT_KEY); } } catch (_) {}
  const DEFAULT_RECENT = [
    'Samantekt og gerð skoðunarskýrslu',
    'Skoðun á aðalstöð brunaviðvörunarkerfis',
    'Skoðun skynjara / boða, pr. stk',
    'Skoðun á aðalafli og varaafli'
  ];
  function getRecents() {
    try { const a = window.Vidmot ? Vidmot.lesa(RECENT_V, []) : []; return Array.isArray(a) ? a : []; }
    catch (_) { return []; }
  }
  function pushRecent(nafn) {
    if (!nafn) return;
    try {
      let a = getRecents().filter(n => n !== nafn);
      a.unshift(nafn);
      if (a.length > 12) a = a.slice(0, 12);
      if (window.Vidmot) Vidmot.setja(RECENT_V, a);   // aðeins úr raunverulegu vali á vöru
    } catch (_) {}
  }

  // Uppáhaldsvara er valin með stjörnu og deilist milli tækja í Viðmóti.
  const FAV_KEY = 'vp_fav_v1';
  const FAV_V = 'vorur.fav';
  try { if (window.Vidmot && Vidmot.flytja) { Vidmot.flytja(FAV_V, FAV_KEY, v => (Array.isArray(v) && v.length) ? v.map(String) : undefined); localStorage.removeItem(FAV_KEY); } } catch (_) {}
  function getFavs() {
    try { const a = window.Vidmot ? Vidmot.lesa(FAV_V, []) : []; return Array.isArray(a) ? a.map(String) : []; }
    catch (_) { return []; }
  }
  function isFav(id) { return getFavs().indexOf(String(id)) >= 0; }
  function toggleFav(id) {   // aðeins úr ★-smelli
    const sid = String(id);
    try {
      let a = getFavs();
      if (a.indexOf(sid) >= 0) a = a.filter(x => x !== sid); else a.push(sid);
      if (window.Vidmot) Vidmot.setja(FAV_V, a);
    } catch (_) {}
  }

  let _cache = null;
  let _loadingPromise = null;

  function loadProducts() {
    if (_cache) return Promise.resolve(_cache);
    if (_loadingPromise) return _loadingPromise;
    const SB = getSB();
    if (!SB) return Promise.reject(new Error('Vörulistinn er ekki tiltækur.'));
    _loadingPromise = SB.from('vorur')
      .select('id,nafn,flokkur,verd_an_vsk,vsk_prosenta,lysing,virkt,krefst_verkbeidni')   // krefst_verkbeidni: 142 addLine (03.11.2026)
      .eq('virkt', true)
      .order('flokkur', { ascending: true })
      .order('nafn', { ascending: true })
      .then(r => {
        if (r.error) throw r.error;
        _cache = r.data || [];
        _loadingPromise = null;
        return _cache;
      })
      .catch(e => {
        console.warn('[vorur-picker] load failed:', e);
        _loadingPromise = null;
        throw e;
      });
    return _loadingPromise;
  }

  const photoCache = new Map();
  let activePicker = null;

  const normalize = value => String(value || '').toLowerCase().normalize('NFKD')
    .replace(/\p{M}/gu, '').replace(/ð/g, 'd').replace(/þ/g, 'th')
    .replace(/(\d)\s+(?=kg\b|gr?\b|l\b)/g, '$1');
  const categoryOf = p => p.flokkur || 'Ýmsar vörur';
  const taxOf = p => p.vsk_prosenta == null ? 24 : +p.vsk_prosenta;
  const compactCO2 = name => /\bco2\s*100g(?:r)?\b/.test(normalize(name));
  // Sama ljósmynd og er á KOLDIx-hylkinu í vöruskránni (437), notuð sem smámynd fyrir CO₂ 100 g.
  const smallCylinder = 'https://osfdzskyvisifcwyjkuk.supabase.co/storage/v1/object/public/vefverslun/upp/2026-12/09eff8c04665036589.jpg';

  function photoSrc(value) {
    if (typeof value !== 'string' || !value) return '';
    if (/^data:image\/(?:jpeg|png|webp|gif|avif);base64,/i.test(value)) return value;
    try {
      const url = new URL(value, location.href);
      return url.protocol === 'https:' || url.origin === location.origin ? url.href : '';
    } catch (_) { return ''; }
  }

  function imageForDevice(name) {
    if (compactCO2(name)) return smallCylinder;
    const p = (_cache || []).find(p => normalize(p.nafn) === normalize(name));
    if (p && photoCache.get(p.id)) return photoCache.get(p.id);
    const text = normalize(name);
    const icon = /\bco2\b|kolsyru/.test(text) ? 'co2' : /abf/.test(text) ? 'abf'
      : /duft|abc/.test(text) ? 'duft' : /lettvatn/.test(text) ? 'l' : '';
    return icon ? '/img/taeki/' + icon + '.png' : '';
  }

  async function loadPhotos(products) {
    const sb = getSB();
    const ids = products.map(p => p.id).filter(id => !photoCache.has(id));
    if (!sb || !ids.length) return;
    ids.forEach(id => photoCache.set(id, ''));
    try {
      const { data, error } = await sb.from('vorur').select('id,mynd').in('id', ids);
      if (error) throw error;
      (data || []).forEach(p => photoCache.set(p.id, photoSrc(p.mynd)));
    } catch (_) { ids.forEach(id => photoCache.delete(id)); }
  }

  const CSS = `
#_vp-dialog{box-sizing:border-box;border:1px solid #b6c1cc;border-radius:16px;padding:0;width:min(820px,calc(100% - 32px));max-height:calc(100dvh - 32px);color:#142132;background:#f1f4f7;box-shadow:0 24px 72px #060d1973;font:15px/1.35 system-ui,sans-serif}
#_vp-dialog[open]{display:flex;flex-direction:column;overflow:hidden}
#_vp-dialog::backdrop{background:#091322ad}
#_vp-dialog *{box-sizing:border-box}
#_vp-dialog button,#_vp-dialog input,#_vp-dialog select{font:inherit}
#_vp-dialog button{cursor:pointer}
#_vp-dialog :focus-visible{outline:2px solid #0058a8;outline-offset:2px}
#_vp-dialog .vp-head{display:flex;justify-content:space-between;align-items:center;gap:10px;background:#172435;color:#fff;padding:16px 22px}
#_vp-dialog h2{font:800 23px/1.15 system-ui,sans-serif;margin:0;color:inherit}
#_vp-dialog .vp-sub{font-size:14px;color:#d6e1eb;margin-top:3px}
#_vp-dialog .vp-close{width:44px;height:44px;border:1px solid #8291a2;background:#243449;color:white;border-radius:9px;font-size:24px;flex:none}
#_vp-dialog .vp-find{display:grid;gap:10px;padding:14px 20px 12px;border-bottom:1px solid #d3dce5}
#_vp-dialog input{width:100%;min-height:48px;background:white;color:#142132;border:1px solid #8999aa;border-radius:9px;padding:10px 13px;font-size:16px}
#_vp-dialog .vp-tools,#_vp-dialog .vp-filters{display:flex;flex-wrap:wrap;gap:7px}
#_vp-dialog .vp-tools{justify-content:space-between;align-items:center}
#_vp-dialog .vp-filter,#_vp-dialog .vp-more,#_vp-dialog select{border:1px solid #bac7d5;border-radius:8px;background:#fff;color:#142132;min-height:40px;padding:6px 12px;font-weight:650}
#_vp-dialog .vp-filter[aria-pressed=true]{background:#a43c08;border-color:#a43c08;color:white}
#_vp-dialog .vp-list{min-height:0;overflow:auto;overscroll-behavior:contain;padding:12px 20px 20px;display:grid;gap:7px;align-content:start}
#_vp-dialog .vp-count{margin:0;font-size:13px;font-weight:700;color:#445466}
#_vp-dialog .vp-row{border:1px solid #c6d1dd;border-radius:10px;background:#fff;display:flex;min-width:0}
#_vp-dialog .vp-pick{border:0;background:none;color:#172435;min-width:0;min-height:64px;flex:1;display:grid;grid-template-columns:46px minmax(0,1fr) auto 20px;align-items:center;gap:11px;text-align:left;padding:7px 10px}
#_vp-dialog .vp-pick:hover{background:#edf4fb}
#_vp-dialog .vp-name,#_vp-dialog .vp-meta{overflow-wrap:anywhere;display:block}
#_vp-dialog .vp-meta{font-size:12px;color:#4c5b6d}
#_vp-dialog .vp-photo{display:grid;width:46px;height:46px;place-items:center;color:#48647c;background:#f2f5f8;border-radius:7px;overflow:hidden}
#_vp-dialog .vp-photo img{width:100%;height:100%;object-fit:contain}
#_vp-dialog .vp-plus{font-size:23px;font-weight:700;color:#a43c08}
#_vp-dialog .vp-price{font-weight:700;white-space:nowrap}
#_vp-dialog .vp-price small{font-size:11px;display:block;text-align:right;color:#4c5b6d}
#_vp-dialog .vp-star{flex:none;width:44px;align-self:stretch;border:0;border-left:1px solid #dce3ea;border-radius:0 10px 10px 0;background:#fff;color:#7a4210;font-size:20px}
#_vp-dialog .vp-empty{padding:16px 2px;margin:0}
#_vp-dialog .vp-alert:empty{display:none}
#_vp-dialog .vp-alert{padding:8px 20px;color:#8c1e16;font-weight:650}
#_vp-dialog[data-phone]{border:0;border-radius:0;margin:0;position:fixed;inset:0;width:100%;height:100dvh;max-width:none;max-height:none}
#_vp-dialog[data-phone] .vp-head{padding:10px 12px}
#_vp-dialog[data-phone] .vp-find,#_vp-dialog[data-phone] .vp-list{padding:10px 12px}
#_vp-dialog[data-phone] .vp-filter,#_vp-dialog[data-phone] select{min-height:44px;padding:6px 9px}
#_vp-dialog[data-phone] .vp-pick{grid-template-columns:37px minmax(0,1fr) auto 15px;gap:7px;padding:6px;min-height:60px}
#_vp-dialog[data-phone] .vp-photo{width:37px;height:42px}
#_vp-dialog[data-phone] .vp-price{font-size:12px}
#_vp-dialog[data-phone] .vp-price small{font-size:10px}
#_vp-dialog[data-phone] .vp-list{padding-bottom:max(12px,env(safe-area-inset-bottom))}
`;

  // PWA can advertise a 980 px layout viewport on a narrow Android screen.
  // Scale the overlay itself without modifying the application's viewport or settings.
  function fitPhone(el) {
    const vv = window.visualViewport;
    const phone = matchMedia('(max-width: 640px), (pointer: coarse) and (max-device-width: 640px)').matches;
    el.toggleAttribute('data-phone', phone);
    const sync = () => {
      if (!phone || !vv) return;
      const scale = Math.min(1, vv.scale || 1);
      Object.assign(el.style, {
        zoom: String(1 / scale),
        width: vv.width * scale + 'px',
        height: vv.height * scale + 'px',
        left: vv.offsetLeft * scale + 'px',
        top: vv.offsetTop * scale + 'px',
        right: 'auto',
        bottom: 'auto'
      });
    };
    sync();
    if (phone && vv) {
      vv.addEventListener('resize', sync);
      vv.addEventListener('scroll', sync);
    }
    return () => {
      if (!vv) return;
      vv.removeEventListener('resize', sync);
      vv.removeEventListener('scroll', sync);
    };
  }

  function open(onPick, opts) {
    if (typeof onPick !== 'function') return;
    if (activePicker && !activePicker()) return;
    const context = opts?.context || (opts?.favorites ? 'workshop' : '');
    const filters = context === 'workshop' ? [['parts','Varahlutir'],['service','Þjónusta'],['ext','Slökkvitæki']]
      : [['sign','Skilti'],['ext','Slökkvitæki']];
    filters.push(['fav','Uppáhald'],['all','Allt']);
    const previousFocus = document.activeElement;
    const dlg = document.createElement('dialog');
    dlg.id = '_vp-dialog';
    dlg.setAttribute('aria-labelledby', '_vp-heading');
    dlg.innerHTML = '<style>' + CSS + '</style><div class="vp-head"><div><h2 id="_vp-heading">Bæta við vöru</h2>' +
      (context ? '<div class="vp-sub">' + (context === 'workshop' ? 'Verkstæði' : 'Úttekt') + '</div>' : '') +
      '</div><button type="button" class="vp-close" aria-label="Loka">×</button></div>' +
      '<div class="vp-find"><input type="search" autocomplete="off" placeholder="Leita að vöru eða þjónustu…" aria-label="Leita að vöru eða þjónustu">' +
      '<div class="vp-tools"><div class="vp-filters" role="group" aria-label="Flýtisíur">' +
      filters.map(([id, name]) => '<button type="button" class="vp-filter" data-filter="' + id + '">' + name + '</button>').join('') +
      '</div><select aria-label="Vöruflokkur"><option value="">Allir flokkar</option></select></div></div>' +
      '<div class="vp-alert" role="alert"></div><div class="vp-list" aria-label="Vörur"><p class="vp-empty">Sæki vörur…</p></div>';
    document.body.append(dlg);
    const search = dlg.querySelector('input');
    const categories = dlg.querySelector('select');
    const list = dlg.querySelector('.vp-list');
    const alert = dlg.querySelector('.vp-alert');
    const disposeViewport = fitPhone(dlg);
    let products = [], filter = 'all', limit = 18, picking = false, closed = false;

    function close() {
      if (picking) return false;
      if (closed) return true;
      closed = true;
      activePicker = null;
      disposeViewport();
      dlg.close();
      dlg.remove();
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll:true });
      return true;
    }
    activePicker = close;
    dlg.querySelector('.vp-close').addEventListener('click', close);
    dlg.addEventListener('cancel', event => { event.preventDefault(); event.stopPropagation(); close(); });
    dlg.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
      if (event.key === 'Enter' && event.target === search && search.value.trim()) {
        event.preventDefault();
        list.querySelector('.vp-pick')?.click();
      }
    });

    function row(p, favored) {
      const cat = categoryOf(p), src = compactCO2(p.nafn) ? smallCylinder : photoCache.get(p.id);
      const price = (+p.verd_an_vsk || 0) * (1 + taxOf(p) / 100);
      const id = esc(p.id), title = esc(p.nafn);
      return '<div class="vp-row" data-product="' + id + '"><button type="button" class="vp-pick" data-pick="' + id + '">' +
        '<span class="vp-photo" aria-hidden="true">' + (src ? '<img alt="" loading="lazy" src="' + esc(src) + '">' : iconFor(cat, 22)) + '</span>' +
        '<span><strong class="vp-name">' + title + '</strong><span class="vp-meta">' + esc(cat) + '</span></span>' +
        '<span class="vp-price">' + fmtNum(price) + ' kr<small>m. vsk</small></span><span aria-hidden="true" class="vp-plus">+</span></button>' +
        '<button type="button" class="vp-star" data-fav="' + id + '" aria-label="Uppáhald: ' + title + '" aria-pressed="' + favored + '">' +
        (favored ? '★' : '☆') + '</button></div>';
    }

    function render(reset = true) {
      const tokens = normalize(search.value).trim().split(/\s+/).filter(Boolean);
      const favorites = new Set(getFavs());
      const matches = products.filter(p => {
        const category = normalize(categoryOf(p)), name = normalize(p.nafn);
        if (categories.value && categoryOf(p) !== categories.value) return false;
        if (filter === 'fav' && !favorites.has(String(p.id))) return false;
        if (filter === 'sign' && !/skilti/.test(category) && !/skilti|neydarutgang/.test(name)) return false;
        if (filter === 'ext' && category !== 'slokkvitæki' && !compactCO2(p.nafn)) return false;
        if (filter === 'parts' && category !== 'varahlutir') return false;
        if (filter === 'service' && !/thjonusta|hledsla|yfirferd|akstur/.test(category)) return false;
        return tokens.every(t => (name + ' ' + category + ' ' + normalize(p.lysing)).includes(t));
      });
      if (tokens.length) {
        const query = tokens.join(' ');
        const rank = p => normalize(p.nafn).startsWith(query) ? 0 : normalize(p.nafn).includes(query) ? 1 : 2;
        matches.sort((a,b) => rank(a) - rank(b));
      } else if (filter === 'all' && !categories.value) {
        const recents = new Map([...new Set([...getRecents(), ...DEFAULT_RECENT])].map((n,i) => [n,i]));
        const rank = p => favorites.has(String(p.id)) ? -1 : (recents.get(p.nafn) ?? 100);
        matches.sort((a,b) => rank(a) - rank(b));
      }
      dlg.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));
      const visible = matches.slice(0, limit);
      const scroll = list.scrollTop;
      list.innerHTML = '<p class="vp-count" aria-live="polite">' + matches.length + ' niðurstöður</p>' +
        visible.map(p => row(p, favorites.has(String(p.id)))).join('') +
        (visible.length < matches.length ? '<button type="button" class="vp-more">Sýna fleiri</button>' : '') +
        (!matches.length ? '<p class="vp-empty">' + (filter === 'fav' && !tokens.length ? 'Veldu ☆ við vöru til að festa hana í Uppáhald.' : 'Engin vara fannst með þessari leit og síu.') + '</p>' : '');
      list.scrollTop = reset ? 0 : scroll;
      loadPhotos(visible.filter(p => !compactCO2(p.nafn))).then(() => {
        if (closed) return;
        const current = new Map(visible.map(p => [String(p.id), photoCache.get(p.id)]));
        list.querySelectorAll('[data-product]').forEach(r => {
          const src = current.get(r.dataset.product), photo = r.querySelector('.vp-photo');
          if (!src || photo.querySelector('img')) return;
          const img = document.createElement('img');
          img.alt = '';
          img.loading = 'lazy';
          img.src = src;
          photo.replaceChildren(img);
          img.addEventListener('error', () => img.remove(), { once:true });
        });
      });
    }
    const start = () => { limit = 18; render(); };
    categories.addEventListener('change', () => { filter = 'all'; start(); });
    search.addEventListener('input', start);
    dlg.querySelector('.vp-filters').addEventListener('click', event => {
      const b = event.target.closest('[data-filter]');
      if (!b) return;
      filter = b.dataset.filter;
      categories.value = '';
      start();
    });
    list.addEventListener('click', async event => {
      if (picking) return;
      const fav = event.target.closest('[data-fav]');
      if (fav) { toggleFav(fav.dataset.fav); render(false); [...list.querySelectorAll('[data-fav]')].find(b => b.dataset.fav === fav.dataset.fav)?.focus({ preventScroll:true }); return; }
      if (event.target.closest('.vp-more')) { limit += 18; render(false); return; }
      const pick = event.target.closest('[data-pick]');
      if (!pick) return;
      const p = products.find(p => String(p.id) === pick.dataset.pick);
      if (!p) return;
      const selection = { id:p.id, nafn:p.nafn || '', flokkur:p.flokkur || '',
        verd_an_vsk:+p.verd_an_vsk || 0, vsk_prosenta:taxOf(p), lysing:p.lysing || '' };
      if (!opts?.context) {
        // Existing price forms move focus or open a quantity dialog in their callback.
        close();
        try { await onPick(selection); pushRecent(p.nafn); }
        catch (error) {
          console.warn('[vorur-picker] could not add product', error);
          window.Toast?.show('Ekki tókst að bæta vörunni við.', 'err');
        }
        return;
      }
      picking = true;
      dlg.setAttribute('aria-busy','true');
      alert.textContent = '';
      try {
        await onPick(selection);
        pushRecent(p.nafn);
        picking = false;
        close();
      } catch (error) {
        console.warn('[vorur-picker] could not add product', error);
        alert.textContent = 'Ekki tókst að bæta vörunni við. Athugaðu línurnar áður en þú reynir aftur.';
      } finally {
        picking = false;
        dlg.removeAttribute('aria-busy');
      }
    });
    dlg.showModal();
    if (dlg.hasAttribute('data-phone')) dlg.querySelector('.vp-close').focus({ preventScroll:true });
    else search.focus({ preventScroll:true });
    loadProducts().then(items => {
      if (closed) return;
      products = items;
      [...new Set(items.map(categoryOf))].sort((a,b) => a.localeCompare(b,'is')).forEach(cat => categories.add(new Option(cat,cat)));
      render();
    }).catch(() => { if (!closed) list.textContent = 'Ekki tókst að sækja vörulistann. Lokaðu og reyndu aftur.'; });
  }

  window.VorurPicker = {
    open,
    refresh: () => { _cache = null; _loadingPromise = null; photoCache.clear(); },
    imageForDevice,
    fitPhone,
    list: () => _cache || []
  };

})();
/* === END VÖRUR PICKER v2 === */
