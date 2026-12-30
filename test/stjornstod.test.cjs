// Próf: Stjórnstöð Agnars (553, 07.12.2026). Keyrsla: node --test test/stjornstod.test.cjs
//
// AF HVERJU (Agnar 07.12.2026: „Já hjá Agnari bara, síðan deploy"). Það sem má ALDREI bila:
//   1. Stjórnstöðin er AÐEINS hjá Agnari — enginn annar starfsmaður sér hana né fær hýslismerki, og hún tekur ekkert af hinum;
//   2. `stjornstod === false` á borði Agnars skilar gamla borðinu óbreyttu (neyðarrofi), vantar gildið er hún á;
//   3. texti úr gögnunum (titlar, kúnnanöfn) er alltaf afmáður — aldrei HTML;
//   4. rofinn skrifar á þjón (AppSettings), og mistakist vistun helst borðið eins og það var;
//   5. Gamli halinn sýnir ekki mál sem standa þegar í Afgreiðslu (hver hlutur á EINN stað);
//   6. öll CSS-reglan er undir :host([data-stjornstod]) — önnur borð breytast ekki um eina línu.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SKRA = path.join(__dirname, '..', 'js', 'patches', '553-stjornstod.js');
const KODI = fs.readFileSync(SKRA, 'utf8');
const DAGUR = 864e5;
const fyrir = (d) => new Date(Date.now() - d * DAGUR).toISOString();

function hysill() {
  const a = new Map();
  return {
    a,
    getAttribute: (k) => (a.has(k) ? a.get(k) : null),
    setAttribute: (k, v) => a.set(k, String(v)),
    removeAttribute: (k) => a.delete(k),
    hasAttribute: (k) => a.has(k),
    toggleAttribute(k, on) { if (on === undefined) on = !a.has(k); if (on) a.set(k, ''); else a.delete(k); return on; },
  };
}

// Hleður 553 ferskri í eigin vm-samhengi með gervi-borði (368), 511 og AppSettings.
function hlada(opts = {}) {
  const geymt = opts.stillingar || {};
  const vistanir = [], tost = [], kallad = [];
  const AppSettings = {
    path(k) { return k.split('.').reduce((o, x) => (o == null ? undefined : o[x]), geymt); },
    async save(obj) {
      vistanir.push(JSON.parse(JSON.stringify(obj)));
      if (opts.vistaMistekst) return false;
      const fletta = (a, b) => { for (const k of Object.keys(b)) { if (b[k] && typeof b[k] === 'object') { a[k] = a[k] || {}; fletta(a[k], b[k]); } else a[k] = b[k]; } };
      fletta(geymt, obj);
      return true;
    },
  };
  const Bord368 = {
    render() { kallad.push('render'); }, toast(t, v) { tost.push({ t, v: !!v }); },
    root: () => ({ querySelector: () => null }), idagMal: () => opts.idag || { forgang: [], skilabod: [] },
    opnaMal(id) { kallad.push('opnaMal:' + id); }, dagskraFlipi() { kallad.push('dagskraFlipi'); return true; },
    isPost: (r) => !!(r && r.source === 'email'), postOf: (r) => (opts.postMap && r ? opts.postMap[r.id] : false),
    loadPost(r) { kallad.push('loadPost:' + r.id); }, reply(id) { kallad.push('reply:' + id); },
    setjaA(id, w) { kallad.push('setjaA:' + id + ':' + (w || '')); },
    dagskrarTakki: (r) => '<button type="button" data-t5="vd-add" data-id="' + r.id + '">🗓 Á dagskrá</button>',
  };
  hlada.sidasta = Bord368;
  const Samthykkja = opts.samt === false ? undefined : {
    listi: () => (opts.samtList || []),
    erSamthykki: (r) => !!(r && Array.isArray(r.tags) && r.tags.includes('samthykki')),
    svara(id, sv, sky) { kallad.push('samt:' + id + ':' + sv + ':' + (sky || '')); },
    snooza(id, d) { kallad.push('snooze:' + id + ':' + d); return Promise.resolve(true); },
    ageDays: () => 5, aiLine: (r) => r.summary || '',
  };
  const verk = opts.verk;
  const BordAfgreidsla = verk === undefined ? undefined : {
    S: { tilbuin: verk, villa: null }, TEG: { tolvupostur: 'Póstur', krafa: 'Krafa' },
    snid: { titill: (t) => { const s = String(t); const k = s.indexOf(': '); return k > 0 ? { adili: s.slice(0, k), spurning: s.slice(k + 2), sogn: '' } : { adili: '', spurning: s, sogn: '' }; } },
    festa() {}, tryggja() {}, opidHtml: (v) => '<div class="baf-d" id="baf-d-' + v.id + '">OPIÐ ' + v.id + '</div>',
  };
  const vidmot = {};
  const Vidmot = { lesa: (k, d) => (k in vidmot ? vidmot[k] : d), setja: (k, v) => { vidmot[k] = v; } };
  const document = { addEventListener() {}, getElementById: () => ({}), createElement: () => ({}), head: { appendChild() {} } };
  const ctx = { AppSettings, Bord368, BordAfgreidsla, Samthykkja, Vidmot, document, console, Thjonustubord5: { rows: () => opts.rows || [], render() {} }, Morgunskyrsla: opts.morgun };   // render: 553 teiknar borðið strax ef það stendur opið (13.12.2026)
  ctx.window = ctx;
  vm.runInNewContext(KODI, ctx, { filename: SKRA });
  return { SJ: ctx.Stjornstod, vistanir, tost, kallad, geymt, vidmot, ctx };
}
const smella = (SJ, a, data) => SJ.smellur({ dataset: Object.assign({ t5: a }, data || {}) });
const bida = () => new Promise((r) => setImmediate(r));

test('aðeins Agnar: aðrir fá hvorki stjórnstöð né hýslismerki', () => {
  const { SJ } = hlada();
  for (const n of ['Bjarndís', 'Anni', 'Binni', 'Hákon', 'Afgreiðsla', 'Charlize', 'Allir']) {
    assert.equal(SJ.virkt(n), false, n);
    assert.equal(SJ.html(n), '', n + ' fær ekkert HTML');
    const h = hysill(); SJ.stilla(h, n);
    assert.equal(h.hasAttribute('data-stjornstod'), false, n);
    assert.equal(h.hasAttribute('data-thema'), false, n + ' heldur sínu útliti');
  }
  assert.equal(SJ.virkt('Agnar'), true, 'vantar stillingu → á');
});

test('neyðarrofi: stjornstod=false skilar gamla borðinu og býður leiðina til baka', () => {
  const { SJ } = hlada({ stillingar: { thjonustubord5: { by_staff: { Agnar: { stjornstod: false } } } } });
  assert.equal(SJ.virkt('Agnar'), false);
  const h = hysill(); h.setAttribute('data-sj-flipi', 'afgreidsla'); h.toggleAttribute('data-stjornstod', true);
  SJ.stilla(h, 'Agnar');
  assert.equal(h.hasAttribute('data-stjornstod'), false);
  assert.equal(h.hasAttribute('data-sj-flipi'), false, 'flipamerkið hverfur svo ekkert sé falið');
  const html = SJ.html('Agnar');
  assert.match(html, /data-t5="sj-nytt"/);
  assert.ok(!/sj-tabs/.test(html), 'engin flipastika á gamla borðinu');
});

test('hýsillinn fær data-stjornstod, flipann og V2-litina — V4 helst ef það er valið', () => {
  const { SJ } = hlada();
  const h = hysill(); SJ.stilla(h, 'Agnar');
  assert.equal(h.hasAttribute('data-stjornstod'), true);
  assert.equal(h.getAttribute('data-sj-flipi'), 'dagskra');
  assert.equal(h.getAttribute('data-thema'), 'bh2', 'Brunahólf V2');
  const v4 = hysill(); v4.setAttribute('data-thema', 'bh2'); v4.toggleAttribute('data-v4', true);
  SJ.stilla(v4, 'Agnar');
  assert.equal(v4.hasAttribute('data-v4'), true, 'V4 er ekki tekið af');
});

test('flipastikan: fimm flipar (Anastasia 12.12., Kröfur 14.12.2026), Fleira og Gamla borðið; talningar úr gögnunum', () => {
  const { SJ } = hlada({
    verk: [{ id: 1, tegund: 'tolvupostur', titill: 'Eva: svara', virdi_kr: 1000 }, { id: 2, tegund: 'krafa', titill: 'Geysir: rukka?', virdi_kr: 39999 }],
    idag: { forgang: [{ id: 9, teg: 'forgang', titill: 'Mál', lina: 'L', dagar: 3 }], skilabod: [] },
    rows: [{ id: 50, status: 'nytt', created_at: fyrir(30), title: 'Gamalt', tags: [] }],
  });
  const h = SJ.html('Agnar');
  assert.deepEqual([...h.matchAll(/data-t5="sj-flipi" data-v="([a-z]+)" aria-selected="(true|false)"/g)].map((m) => m[1] + ':' + m[2]), ['dagskra:true', 'afgreidsla:false', 'anastasia:false', 'halinn:false', 'krofur:false']);
  assert.match(h, /Afgreiðsla<span class="sj-c">3<\/span>/, '2 verk + 1 forgangsmál');
  assert.match(h, /Gamli halinn<span class="sj-c">1<\/span>/);
  assert.match(h, /data-t5="sj-fleira"/);
  assert.match(h, /data-t5="sj-gamla"/);
});

test('Afgreiðsla: biðröð + eitt opið spjald, forgangsmál fyrst, texti afmáður', () => {
  const { SJ } = hlada({
    verk: [{ id: 1, tegund: 'tolvupostur', titill: '<img src=x onerror=alert(1)>Eva: svara', virdi_kr: 12345 }],
    idag: { forgang: [{ id: 9, teg: 'forgang', titill: '<b>Pizzan</b> 23.126 kr', lina: '<script>x</script>', dagar: 59 }], skilabod: [] },
  });
  smella(SJ, 'sj-flipi', { v: 'afgreidsla' });
  const h = SJ.html('Agnar');
  assert.match(h, /sj-afg/);
  assert.ok(!/<img src=x|<script>|<b>Pizzan/.test(h), 'gögn verða aldrei HTML');
  assert.match(h, /&lt;img src=x/);
  assert.ok(h.indexOf('data-k="m"') < h.indexOf('data-k="v"'), 'forgangsmál á undan tilbúnum verkum');
  assert.match(h, /sj-card/, 'fyrsta röðin (forgangsmál) er opin sem spjald');
  assert.match(h, /data-t5="done" data-id="9"/, '✓ Lokið fer um sömu aðgerð og 368 (done, afturkallanlegt)');
  smella(SJ, 'sj-velja', { k: 'v', id: '1' });
  const h2 = SJ.html('Agnar');
  assert.match(h2, /baf-d-1/, 'tilbúið verk opnast með 511-spjaldinu');
  assert.match(h2, /12\.345 kr\./);
});

test('Afgreiðsla: tóm staða og bið eftir verkum', () => {
  const tomt = hlada({ verk: [] });
  smella(tomt.SJ, 'sj-flipi', { v: 'afgreidsla' });
  assert.match(tomt.SJ.html('Agnar'), /Ekkert bíður þín/);
  const bid = hlada({ verk: null });
  smella(bid.SJ, 'sj-flipi', { v: 'afgreidsla' });
  assert.match(bid.SJ.html('Agnar'), /Sæki verkin/);
  const ekki511 = hlada();
  smella(ekki511.SJ, 'sj-flipi', { v: 'afgreidsla' });
  assert.doesNotThrow(() => ekki511.SJ.html('Agnar'), 'vantar 511 → engin villa');
});

test('Gamli halinn: aðeins >14 daga, bunkar, og aldrei mál sem eru þegar í Afgreiðslu', () => {
  const rows = [
    { id: 1, status: 'nytt', created_at: fyrir(40), title: 'Rukka X', flokkur: 'rukkun', tags: [] },
    { id: 2, status: 'nytt', created_at: fyrir(60), title: 'Blað Y', tags: ['ham:vinnublod'] },
    { id: 3, status: 'nytt', created_at: fyrir(20), title: '<i>Annað</i>', customer_nafn: '<u>Kúnni</u>', tags: [] },
    { id: 4, status: 'nytt', created_at: fyrir(5), title: 'Nýtt', tags: [] },
    { id: 5, status: 'nytt', created_at: fyrir(90), title: 'Forgangsmál', tags: ['forgangsmal'] },
    { id: 6, status: 'lokad', created_at: fyrir(90), title: 'Lokað', tags: [] },
    { id: 7, status: 'nytt', created_at: fyrir(50), title: 'Samþykki', tags: ['samthykki'] },
  ];
  const { SJ } = hlada({ rows });
  smella(SJ, 'sj-flipi', { v: 'halinn' });
  const h = SJ.html('Agnar');
  assert.match(h, /3 opin mál eldri en 14 daga/);
  assert.match(h, /Rukka X/); assert.match(h, /Blað Y/);
  assert.ok(!/data-id="4"/.test(h), 'nýtt mál (5 daga) er ekki í halanum');
  assert.ok(!/data-id="5"|data-id="6"|data-id="7"/.test(h), 'forgangsmál, lokað og samþykki ekki í halanum');
  assert.ok(!/<i>Annað|<u>Kúnni/.test(h) && /&lt;i&gt;Annað/.test(h), 'afmáð');
});

test('Gamli halinn: „+ N til viðbótar" opnar restina', () => {
  const rows = Array.from({ length: 9 }, (_, i) => ({ id: 100 + i, status: 'nytt', created_at: fyrir(20 + i), title: 'Mál ' + i, tags: [] }));
  const { SJ } = hlada({ rows });
  smella(SJ, 'sj-flipi', { v: 'halinn' });
  assert.equal((SJ.html('Agnar').match(/class="sj-hl"/g) || []).length, 6);
  assert.match(SJ.html('Agnar'), /\+ 3 til viðbótar/);
  smella(SJ, 'sj-meira', { g: 'annad' });
  assert.equal((SJ.html('Agnar').match(/class="sj-hl"/g) || []).length, 9);
});

test('smellir: flipi vistast í Vidmot, Dagskrá & vikan kallar á 368, „Opna málið" fer úr Afgreiðslu', () => {
  const { SJ, vidmot, kallad } = hlada();
  assert.equal(smella(SJ, 'sj-flipi', { v: 'afgreidsla' }), true);
  assert.equal(vidmot['stjornstod.flipi'], 'afgreidsla');
  smella(SJ, 'sj-flipi', { v: 'dagskra' });
  assert.ok(kallad.includes('dagskraFlipi'));
  assert.equal(vidmot['stjornstod.flipi'], 'dagskra');
  smella(SJ, 'sj-flipi', { v: 'afgreidsla' });
  smella(SJ, 'sj-mal', { id: '77' });
  assert.ok(kallad.includes('opnaMal:77'));
  assert.equal(vidmot['stjornstod.flipi'], 'dagskra', 'úr Afgreiðslu svo málið sjáist');
  assert.equal(smella(SJ, 'sj-flipi', { v: 'rugl' }), true);
  assert.equal(vidmot['stjornstod.flipi'], 'dagskra', 'ógilt gildi vistast aldrei');
  assert.equal(SJ.smellur({ dataset: { t5: 'done' } }), false, 'ekki okkar smellur → fellur áfram til 368');
  assert.equal(SJ.smellur({ dataset: {} }), false);
});

test('Fleira: opnar hamina (og fer á Dagskrá), lokast við flipaskipti', () => {
  const { SJ } = hlada();
  const h = hysill();
  smella(SJ, 'sj-flipi', { v: 'afgreidsla' });
  smella(SJ, 'sj-fleira');
  SJ.stilla(h, 'Agnar');
  assert.equal(h.hasAttribute('data-sj-fleira'), true);
  assert.equal(h.getAttribute('data-sj-flipi'), 'dagskra', 'hamastikan stendur aðeins við Dagskrána');
  smella(SJ, 'sj-flipi', { v: 'halinn' });
  SJ.stilla(h, 'Agnar');
  assert.equal(h.hasAttribute('data-sj-fleira'), false);
});

test('rofinn vistar á þjón og les til baka; mistakist vistun helst borðið eins og það var', async () => {
  const ok = hlada();
  smella(ok.SJ, 'sj-gamla'); await bida();
  assert.deepEqual(ok.vistanir, [{ thjonustubord5: { by_staff: { Agnar: { stjornstod: false } } } }]);
  assert.equal(ok.SJ.virkt('Agnar'), false);
  smella(ok.SJ, 'sj-nytt'); await bida();
  assert.equal(ok.SJ.virkt('Agnar'), true);

  const bilar = hlada({ vistaMistekst: true });
  smella(bilar.SJ, 'sj-gamla'); await bida();
  assert.equal(bilar.SJ.virkt('Agnar'), true, 'vistun mistókst → ný Stjórnstöð stendur');
  assert.deepEqual(bilar.tost, [{ t: 'Vistaðist ekki — borðið helst eins og það var.', v: true }]);
});

test('Nýtt síðustu 48 klst: aðeins mál á borði Agnars, ekki forgangsmál og ekki bunki Charlize', () => {
  const rows = [
    { id: 1, status: 'nytt', assigned_to: 'Agnar', created_at: fyrir(0.5), title: 'Nýtt á Agnar', tags: [] },
    { id: 2, status: 'nytt', assigned_to: 'Charlize', created_at: fyrir(0.5), title: 'AI tillaga', tags: [] },
    { id: 3, status: 'nytt', assigned_to: 'Agnar', created_at: fyrir(5), title: 'Of gamalt', tags: [] },
    { id: 4, status: 'nytt', assigned_to: 'Agnar', created_at: fyrir(0.2), title: 'Forgangsmál', tags: ['forgangsmal'] },
  ];
  const { SJ } = hlada({ rows });
  const h = SJ.html('Agnar');
  assert.match(h, /Nýtt á þínu borði/);
  assert.match(h, /Nýtt á Agnar/);
  assert.ok(!/AI tillaga|Of gamalt|Forgangsmál<\/button>/.test(h));
});

test('CSS: hver regla er undir :host([data-stjornstod…]) eða er .sj-* / @container', () => {
  const { SJ } = hlada();
  const css = SJ.css();
  const reglur = css.split('\n').map((s) => s.trim()).filter(Boolean);
  assert.ok(reglur.length > 30);
  for (const r of reglur) {
    const sel = r.slice(0, r.indexOf('{'));
    const ok = r.startsWith('@container') || sel.split(',').every((s) => /^\s*(:host\(\[data-stjornstod|\.sj)/.test(s));
    assert.ok(ok, 'regla utan afmörkunar: ' + r.slice(0, 80));
  }
  assert.match(css, /\.kpis\{display:none\}/);
  assert.match(css, /\.mk-bar\{display:none!important\}/);
  assert.match(css, /\.layout/);
});

test('bein-afgreiðsla á forgangsmáli: póstur, samþykki, úthlutun, fresta og fela', async () => {
  const rows = [
    { id: 9, status: 'nytt', title: 'Eva: spurning', source: 'email', fyrirtaeki_id: 42, customer_nafn: 'Heimaleiga', notes: 'Full lýsing á máli', tags: ['forgangsmal', 'samthykki'] },
  ];
  const postMap = { 9: { sender_name: 'Eva', subject: 'Ný íbúð', body_preview: 'Getið þið skoðað?' } };
  const { SJ, kallad } = hlada({
    rows, postMap,
    idag: { forgang: [{ id: 9, teg: 'forgang', titill: 'Eva: spurning', lina: 'Mikilvægt', dagar: 2 }], skilabod: [] },
  });
  smella(SJ, 'sj-flipi', { v: 'afgreidsla' });
  const h = SJ.html('Agnar');
  assert.match(h, /data-t5="fyr-id" data-fid="42"/);
  assert.match(h, /Full lýsing á máli/);
  assert.match(h, /Getið þið skoðað\?/);
  assert.match(h, /data-t5="sj-reply" data-id="9"/);
  assert.match(h, /data-t5="sj-samt" data-id="9" data-svar="samthykkt"/);
  assert.match(h, /data-t5="sj-assign" data-id="9" data-w="Bjarndís"/);
  assert.match(h, /data-t5="fela" data-fl="forgangsmal:mal:9"/);
  smella(SJ, 'sj-reply', { id: '9' });
  smella(SJ, 'sj-assign', { id: '9', w: 'Bjarndís' });
  smella(SJ, 'sj-snooze', { id: '9' }); await bida();
  smella(SJ, 'sj-samt', { id: '9', svar: 'samthykkt' });
  assert.ok(kallad.includes('reply:9'));
  assert.ok(kallad.includes('setjaA:9:Bjarndís'));
  assert.ok(kallad.includes('snooze:9:7'));
  assert.ok(kallad.includes('samt:9:samthykkt:'));
});

test('tengingar: 368 kallar á 553 á réttum stöðum og index.html hleður skrána', () => {
  const bord = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '368-thjonustubord5.js'), 'utf8');
  assert.match(bord, /Stjornstod\.stilla\(v, n\)/);
  assert.match(bord, /Stjornstod\.html\(n\)/);
  assert.match(bord, /Stjornstod\.css\(\)/);
  assert.match(bord, /sjFokus/);
  assert.match(bord, /a\.indexOf\('sj-'\) === 0 && window\.Stjornstod/);
  assert.ok(bord.indexOf('ThbThemaBh2.stilla(v, n)') < bord.indexOf('Stjornstod.stilla(v, n)'), '553 stillir á EFTIR 507 (annars tæki 507 data-thema af)');
  assert.match(bord, /dagskraFlipi/);
  const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(index, /\/js\/patches\/553-stjornstod\.js\?v=/);
  const afg = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '511-bord-afgreidsla.js'), 'utf8');
  assert.match(afg, /opidHtml: opidHtml, radHtml: radHtml/);
});

test('Morgunskýrsla (565): hnappurinn í flipastikunni opnar gluggann — og hverfur ef 565 er ekki hlaðin', () => {
  const opnad = [];
  const morgun = { fjoldi: () => 17, opna(el) { opnad.push(el); } };
  const { SJ } = hlada({ morgun });
  const html = SJ.html('Agnar');
  assert.match(html, /data-t5="sj-morgun"[^>]*>Morgunskýrsla <span class="sj-c">17<\/span>/, 'hnappur með fjölda');
  const el = { dataset: { t5: 'sj-morgun' } };
  assert.equal(SJ.smellur(el), true);
  assert.deepEqual(opnad, [el], 'opna fær hnappinn svo fókusinn snúi aftur á hann');

  const an = hlada();
  assert.ok(!/sj-morgun/.test(an.SJ.html('Agnar')), 'enginn hnappur án 565');
  assert.equal(smella(an.SJ, 'sj-morgun'), true);
  assert.equal(an.tost.length, 1, 'segir frá í stað þess að gera ekkert');
  assert.ok(!/sj-morgun/.test(SJ.html('Bjarndís')), 'aðeins Agnar');
});

test('Kröfur: þrír dálkar, hvert mál á einum stað, ekki líka í Gamla halanum né „Nýtt"', () => {
  const rows = [
    { id: 1, status: 'nytt', assigned_to: 'Agnar', created_at: fyrir(0.1), title: 'A', customer_nafn: '<b>Félag</b>', summary: 'Níu slöngur', tags: ['krofur:rukka', 'stolpi-2026-gloppa'] },
    { id: 2, status: 'nytt', assigned_to: 'Agnar', created_at: fyrir(40), title: 'B', customer_nafn: 'Prufa 2', tags: ['krofur:kanna'] },
    { id: 3, status: 'nytt', created_at: fyrir(40), title: 'C', customer_nafn: 'Prufa 3', notes: 'Tillaga: skýring vantar enn', tags: ['stolpi-2026-gloppa'] },
    { id: 4, status: 'lokad', created_at: fyrir(1), title: 'D', tags: ['krofur:rukka'] },
  ];
  const { SJ } = hlada({ rows });
  assert.ok(!/Nýtt á þínu borði/.test(SJ.html('Agnar')));
  smella(SJ, 'sj-flipi', { v: 'krofur' });
  const h = SJ.html('Agnar');
  assert.match(h, /Kröfur<span class="sj-c">3<\/span>/);
  assert.deepEqual([...h.matchAll(/data-t5="sj-kr-opna" data-id="(\d+)"/g)].map((m) => m[1]), ['1', '2', '3']);
  assert.ok(!/<b>Félag/.test(h)); assert.match(h, /Níu slöngur/); assert.match(h, /<small>skýring vantar enn/);
  smella(SJ, 'sj-flipi', { v: 'halinn' });
  assert.match(SJ.html('Agnar'), /0 opin mál eldri/);
});

test('Kröfur „+ Skrá": vistar með réttu merki; mistakist vistun stendur textinn áfram', async () => {
  const { SJ, tost } = hlada();
  const inn = []; let bilar = true;
  const bord = SJ.S; smella(SJ, 'sj-flipi', { v: 'krofur' });
  smella(SJ, 'sj-skra');
  assert.match(SJ.html('Agnar'), /data-ritun="1" data-sjskra="nafn"/);
  smella(SJ, 'sj-skra-vista', { v: 'rukka' }); await bida();
  assert.equal(tost.pop().v, true, 'tómt form vistast ekki');
  Object.assign(bord.skra, { nafn: 'Prufa ehf', texti: 'Hleðsla "x"', kr: '18.400 kr', fyr: { id: 99, nafn: 'Prufa ehf' } });
  const sb = () => ({ from: () => ({ insert: (o) => ({ select: () => ({ single: async () => { if (bilar) return { error: { message: 'nei' } }; inn.push(o); return { data: { id: 1, tags: o.tags } }; } }) }) }) });
  hlada.sidasta.sb = sb;
  smella(SJ, 'sj-skra-vista', { v: 'kanna' }); await bida(); await bida();
  assert.match(tost.pop().t, /Vistaðist ekki/); assert.match(SJ.html('Agnar'), /Hleðsla &quot;x&quot;/);
  bilar = false;
  smella(SJ, 'sj-skra-vista', { v: 'kanna' }); await bida(); await bida();
  assert.equal(inn.length, 1);
  assert.deepEqual([...inn[0].tags], ['krofur:kanna']); assert.equal(inn[0].fyrirtaeki_id, 99);
  assert.equal(inn[0].summary, 'Hleðsla "x" · um 18.400 kr. með vsk');
  assert.equal(bord.skra, null, 'formið lokast');
});

// 28.12.2026 (Agnar: „kröfurnar eru leiðinlega fastar þarna, ég get ekkkkert gert við þetta, hent út eða bætt við"):
// línurnar voru aðeins hlekkir á mál sem opnaðist ekki. Nú er hver lína afgreidd á staðnum. Gervigrunnurinn hér
// hegðar sér eins og þjónninn: uppfærsla sem er skilyrt á updated_at skilar engu ef röðin breyttist á meðan.
function gervigrunnur(radir) {
  const g = { radir, skrif: [], bilar: false, a_undan: null };
  g.sb = () => ({ from: () => {
    let plastur = null; const skil = [];
    const q = {
      select: () => q, limit: () => q, order: () => q,
      update(o) { plastur = o; return q; },
      eq(k, v) { skil.push((r) => r[k] === v); return q; }, is(k, v) { skil.push((r) => (r[k] == null ? null : r[k]) === v); return q; },
      gte: () => q, contains(k, v) { const l = typeof v === 'string' ? JSON.parse(v) : v; skil.push((r) => l.every((x) => (r[k] || []).includes(x))); return q; },
      then(ja, nei) {
        if (g.bilar) return Promise.resolve({ data: null, error: { message: 'rofnaði' } }).then(ja, nei);
        if (plastur && g.a_undan) { g.a_undan(); g.a_undan = null; }
        const l = g.radir.filter((r) => skil.every((f) => f(r)));
        if (plastur) { l.forEach((r) => Object.assign(r, JSON.parse(JSON.stringify(plastur)))); g.skrif.push({ plastur, fjoldi: l.length }); }
        return Promise.resolve({ data: JSON.parse(JSON.stringify(l)), error: null }).then(ja, nei);
      },
    };
    return q;
  } });
  return g;
}
const krofurnar = () => [
  { id: 1, status: 'nytt', assigned_to: 'Agnar', created_at: fyrir(3), updated_at: 't0', title: 'Félag A: 9 slöngur', customer_nafn: 'Félag A', fyrirtaeki_id: 11, summary: '9 slöngur vantar', notes: 'Eldri nóta', tags: ['krofur:rukka', 'sl:x'] },
  { id: 2, status: 'nytt', assigned_to: 'Agnar', created_at: fyrir(2), updated_at: 't0', title: 'Hólabrú: senda R-1', customer_nafn: null, fyrirtaeki_id: 22, summary: 'R-1 bíður', notes: null, tags: ['samthykki', 'stolpi-2026-gloppa'] },
];
function krofuBord() {
  const rows = krofurnar(), g = gervigrunnur(JSON.parse(JSON.stringify(rows)));
  const h = hlada({ rows }), undo = [];
  hlada.sidasta.sb = g.sb;
  hlada.sidasta.toast = (t, v, aftur) => { h.tost.push({ t, v: !!v }); undo.push(aftur || null); };
  smella(h.SJ, 'sj-flipi', { v: 'krofur' });
  return Object.assign(h, { g, rows, undo });
}
const klara = async () => { for (let i = 0; i < 12; i++) await bida(); };

test('Kröfur: ✕ hendir línunni út með einum smelli, sagan geymist og „Afturkalla" skilar henni', async () => {
  const { SJ, g, tost, undo } = krofuBord();
  assert.match(SJ.html('Agnar'), /data-t5="sj-kr-henda" data-id="1"/);
  smella(SJ, 'sj-kr-henda', { id: '1' }); await klara();
  const r = g.radir[0];
  assert.equal(r.status, 'lokad'); assert.deepEqual(r.tags, ['krofur:rukka', 'sl:x', 'krofur:farid', 'krofur:hent']);
  assert.match(r.notes, /^Eldri nóta\n\n— Hent út úr Kröfum: Agnar · /);
  assert.ok(!/data-t5="sj-kr-opna" data-id="1"/.test(SJ.html('Agnar')), 'línan hverfur strax');
  assert.match(tost.pop().t, /Félag A/);
  await undo.pop()(); await klara();
  assert.equal(r.status, 'nytt'); assert.deepEqual(r.tags, ['krofur:rukka', 'sl:x']); assert.equal(r.notes, 'Eldri nóta');
  assert.match(SJ.html('Agnar'), /data-t5="sj-kr-opna" data-id="1"/);
});

test('Kröfur: ✓ Búið lokar með eigin merki', async () => {
  const { SJ, g } = krofuBord();
  smella(SJ, 'sj-kr-buid', { id: '1' }); await klara();
  assert.equal(g.radir[0].status, 'lokad'); assert.ok(g.radir[0].tags.includes('krofur:buid')); assert.ok(!g.radir[0].tags.includes('krofur:hent'));
});

test('Kröfur: bregðist vistun eða breyttist málið á annarri vél stendur línan og það er sagt', async () => {
  const { SJ, g, tost } = krofuBord();
  g.bilar = true; smella(SJ, 'sj-kr-henda', { id: '1' }); await klara();
  assert.ok(tost.pop().v); assert.match(SJ.html('Agnar'), /data-t5="sj-kr-opna" data-id="1"/);
  g.bilar = false; g.a_undan = () => { g.radir[0].updated_at = 't1'; g.radir[0].notes = 'Bjarndís skrifaði'; };
  smella(SJ, 'sj-kr-henda', { id: '1' }); await klara();
  assert.match(tost.pop().t, /annarri vél/); assert.equal(g.radir[0].status, 'nytt'); assert.equal(g.radir[0].notes, 'Bjarndís skrifaði');
  assert.match(SJ.html('Agnar'), /data-t5="sj-kr-opna" data-id="1"/);
});

test('Kröfur: færa milli dálka, gloppumerkið tapast ekki', async () => {
  const { SJ, g } = krofuBord();
  smella(SJ, 'sj-kr-opna', { id: '2' });
  assert.match(SJ.html('Agnar'), /data-t5="sj-kr-faera" data-id="2" data-v="krofur:rukka"/);
  smella(SJ, 'sj-kr-faera', { id: '2', v: 'krofur:rukka' }); await klara();
  assert.deepEqual(g.radir[1].tags, ['samthykki', 'stolpi-2026-gloppa', 'krofur:rukka']);
  smella(SJ, 'sj-kr-faera', { id: '2', v: 'stolpi-2026-gloppa' }); await klara();
  assert.deepEqual(g.radir[1].tags, ['samthykki', 'stolpi-2026-gloppa']);
  smella(SJ, 'sj-kr-faera', { id: '2', v: 'bull' }); await klara();
  assert.deepEqual(g.radir[1].tags, ['samthykki', 'stolpi-2026-gloppa'], 'óþekktur dálkur skrifar ekkert');
});

test('Kröfur: opin lína sýnir nótur, svartakka samþykkismáls og fullt mál; nafnið aldrei „Fyrirtæki #"', () => {
  const { SJ, ctx } = krofuBord();
  ctx.Companies = { list: [{ id: 22, nafn: 'Steypustöðin <Hólabrú>' }] };
  let h = SJ.html('Agnar');
  assert.ok(!/Fyrirtæki #/.test(h)); assert.match(h, /Steypustöðin &lt;Hólabrú&gt;/);
  assert.ok(!/sj-krp/.test(h), 'lokað þar til smellt er');
  smella(SJ, 'sj-kr-opna', { id: '1' }); h = SJ.html('Agnar');
  assert.match(h, /aria-expanded="true"/); assert.match(h, /Eldri nóta/); assert.match(h, /data-t5="sj-mal" data-id="1"/); assert.ok(!/data-svar="samthykkt"/.test(h));
  smella(SJ, 'sj-kr-opna', { id: '2' }); h = SJ.html('Agnar');
  assert.match(h, /data-t5="sj-samt" data-id="2" data-svar="samthykkt"/); assert.ok(!/Eldri nóta/.test(h), 'ein lína opin í einu');
  smella(SJ, 'sj-kr-opna', { id: '2' }); assert.ok(!/sj-krp/.test(SJ.html('Agnar')));
});

test('Kröfur: athugasemd bætist við nóturnar; tóm vistast ekki og texti tapast ekki þótt vistun bregðist', async () => {
  const { SJ, g, tost } = krofuBord();
  smella(SJ, 'sj-kr-opna', { id: '1' });
  smella(SJ, 'sj-kr-nota', { id: '1' }); await klara(); assert.equal(g.skrif.length, 0);
  SJ.S.krNota[1] = 'Hringdi, "bíður"'; g.bilar = true;
  smella(SJ, 'sj-kr-nota', { id: '1' }); await klara();
  assert.ok(tost.pop().v); assert.match(SJ.html('Agnar'), /value="Hringdi, &quot;bíður&quot;"/);
  g.bilar = false; smella(SJ, 'sj-kr-nota', { id: '1' }); await klara();
  assert.match(g.radir[0].notes, /^Eldri nóta\n\n— Agnar · \d\d\/\d\d kl\. \d\d:\d\d: Hringdi, "bíður"$/);
  assert.equal(g.radir[0].status, 'nytt'); assert.ok(!SJ.S.krNota[1]);
});

test('Kröfur: breyta fyrirtæki og texta á línunni sjálfri', async () => {
  const { SJ, g } = krofuBord();
  smella(SJ, 'sj-kr-opna', { id: '1' }); smella(SJ, 'sj-kr-breyta', { id: '1' });
  assert.match(SJ.html('Agnar'), /data-sjbr="texti" value="9 slöngur vantar"/);
  Object.assign(SJ.S.krBreyta, { nafn: 'Félag B', fyr: { id: 33, nafn: 'Félag B' }, texti: '7 slöngur' });
  smella(SJ, 'sj-kr-breyta-vista', { id: '1' }); await klara();
  const r = g.radir[0];
  assert.deepEqual([r.customer_nafn, r.fyrirtaeki_id, r.summary, r.title], ['Félag B', 33, '7 slöngur', 'Félag B: 7 slöngur']);
  assert.equal(SJ.S.krBreyta, null); assert.match(SJ.html('Agnar'), /Félag B/);
});

test('Kröfur: það sem er farið af listanum sést og er sett aftur inn', async () => {
  const { SJ, g } = krofuBord();
  smella(SJ, 'sj-kr-henda', { id: '1' }); await klara();
  smella(SJ, 'sj-kr-farid'); await klara();
  assert.match(SJ.html('Agnar'), /data-t5="sj-kr-aftur" data-id="1"/); assert.match(SJ.html('Agnar'), /Hent út/);
  smella(SJ, 'sj-kr-aftur', { id: '1' }); await klara();
  assert.equal(g.radir[0].status, 'nytt'); assert.deepEqual(g.radir[0].tags, ['krofur:rukka', 'sl:x']);
});
