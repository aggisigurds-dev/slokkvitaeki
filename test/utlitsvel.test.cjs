// Útlitsvél (tools/utlitsvel/): skyndimynd → strigi → breytingalisti. Keyrsla:
//   node --test test/utlitsvel.test.cjs
//
// AF HVERJU: Agnar 10.12.2026 — önnur lota átti að bæta nokkrum tölum í hetjukassa og sneri allri síðunni við.
// Útlitsvélin má aldrei gera það: það sem Agnar breytir á striganum kemur til baka sem LISTI, og listinn má hvorki
// týna breytingu né finna upp breytingu sem hann gerði ekki. Það er það sem þessi próf verja.
// Gögnin hér eru tilbúin (engin kúnnagögn — repóið er opinbert).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const U = require(path.join(__dirname, '..', 'tools', 'utlitsvel', '_uv.cjs'));
const { smida } = require(path.join(__dirname, '..', 'tools', 'utlitsvel', 'smida.cjs'));
const { beraHtml, beraFanga } = require(path.join(__dirname, '..', 'tools', 'utlitsvel', 'bera-saman.cjs'));

const LETUR = { 'font-family': 'Poppins, sans-serif', 'font-size': '14px', 'font-weight': '400', color: 'rgb(255, 255, 255)', 'white-space': 'nowrap', 'line-height': '20px' };
function snap() {
  return {
    utgafa: 1, slod: 'https://daemi.test/#syn', timi: '2026-12-10T12:00:00.000Z', gluggi: { w: 1500, h: 900, dpr: 1 }, thema: 'bh2', build: 'abc1234', raetur: ['.haus'],
    w: 600, h: 120, bakgrunnur: 'rgb(233, 240, 250)', letur: [{ nafn: 'Poppins', thyngdir: ['400', '600'] }], myndir: ['https://daemi.test/img/bak.webp'], ath: [],
    born: [{
      k: 'r0 (rót)', g: 'box', src: '.haus', si: -1, tag: 'div', x: 0, y: 0, w: 600, h: 120, bl: 0, bt: 0,
      st: { 'background-color': 'rgb(2, 25, 60)', 'background-image': 'linear-gradient(rgba(1, 16, 44, 0.3), rgba(1, 16, 44, 0.3)), url("https://daemi.test/img/bak.webp")', 'background-size': 'cover', 'background-position': '50% 38%', 'background-repeat': 'no-repeat' },
      born: [
        { k: 'r0 .nafn /texti', g: 'text', src: '.haus .nafn', si: -1, tag: 'span', x: 24, y: 20, w: 150, h: 29, st: Object.assign({}, LETUR, { 'font-size': '21px', 'font-weight': '600', 'line-height': '29px' }), t: 'Dæmafélagið ehf.', born: [] },
        { k: 'r0 .takki', g: 'box', src: '.haus .takki', si: -1, tag: 'button', x: 440, y: 60, w: 120, h: 32, bl: 1, bt: 1, st: { 'background-color': 'rgba(255, 255, 255, 0.08)', border: '1px solid rgba(255, 255, 255, 0.4)', 'border-radius': '8px' },
          born: [
            { k: 'r0 .takki svg', g: 'icon', src: '.haus .takki svg', si: -1, tag: 'svg', x: 452, y: 69, w: 14, h: 14, st: {}, svg: '<svg viewBox="0 0 24 24" fill="none" stroke="rgb(230, 237, 248)" stroke-width="1.85" width="14" height="14" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle></svg>', born: [] },
            { k: 'r0 .takki /texti', g: 'text', src: '.haus .takki', si: -1, tag: 'button', x: 474, y: 66, w: 70, h: 20, st: Object.assign({}, LETUR), t: 'Opna gátt', born: [] }
          ] },
        { k: 'r0 .lina', g: 'text', src: '.haus .lina', si: -1, tag: 'p', x: 24, y: 60, w: 200, h: 40, linur: 2, st: Object.assign({}, LETUR, { 'white-space': 'pre', 'line-height': '20px' }), t: 'Fyrri lína\nSeinni lína {{ekki hola}}', born: [] }
      ]
    }]
  };
}
const smidad = () => smida(snap(), { nafn: 'Daemi', titill: 'Dæmi', eignir: { 'https://daemi.test/img/bak.webp': '/_blob/abc' } });

test('jafna: sami litur og sama lengd í ólíkum rithætti telst eins', () => {
  assert.equal(U.jafna('#FFF'), U.jafna('rgb(255, 255, 255)'));
  assert.equal(U.jafna('#ff670280'), U.jafna('rgba(255,103,2,0.5)'));
  assert.equal(U.jafna('rgb(255 103 2 / 50%)'), U.jafna('rgba(255, 103, 2, 0.5)'));
  assert.equal(U.jafna('12.00px'), U.jafna('12px'));
  assert.equal(U.jafna('"Poppins",  sans-serif'), U.jafna("Poppins, sans-serif"));
  assert.notEqual(U.jafna('#ff6702'), U.jafna('#ff6802'));
});

test('lesaStil: semíkomma innan sviga klýfur ekki', () => {
  const s = U.lesaStil('left: 4px; background-image: url("a;b.png"), linear-gradient(red, blue); color: #fff');
  assert.equal(s.left, '4px');
  assert.match(s['background-image'], /a;b\.png/);
  assert.equal(s.color, '#fff');
});

test('smida: reglur strigans — engin url() í inline style, engin data:-slóð, holur varðar, börn inni í kassa', () => {
  const ut = smidad();
  const a = ut.artboard;
  assert.match(a, /<script src="\.\/support\.js"><\/script>/);
  assert.match(a, /\$preview":\{"width":600,"height":120\}/);
  assert.ok(!/style="[^"]*url\(/.test(a), 'url() má aðeins standa í <helmet><style>');
  assert.ok(!/data:/.test(a), 'engin data:-slóð');
  assert.match(a, /\.uvb-1\{background-image:[^}]*url\(\/_blob\/abc\)/);
  assert.ok(!a.includes('{{'), 'tvöfaldir slaufusvigar í texta mega ekki verða að holu');
  assert.deepEqual(ut.vantar, []);
  const { rammar } = U.rammarUrHtml(a);
  const tk = rammar.find((r) => r.k === 'r0 .takki /texti');
  assert.equal(tk.fk, 'r0 .takki', 'texti hnapps liggur inni í hnappinum');
  assert.equal(tk.stil.left, '33px', 'staða barns er innan padding-box foreldris (474 − 440 − 1px rammi)');
  assert.equal(ut.grunnur.rammar.length, 6);
});

test('smida: mynd sem vantar er talin upp og hallinn stendur', () => {
  const ut = smida(snap(), { nafn: 'Daemi', eignir: {} });
  assert.deepEqual(ut.vantar, ['https://daemi.test/img/bak.webp']);
  assert.match(ut.artboard, /\.uvb-1\{background-image:linear-gradient\([^}]*, none\}/);
});

test('bera-saman A: óbreyttur strigi gefur tóman lista', () => {
  const ut = smidad();
  const b = beraHtml(ut.grunnur, ut.artboard);
  assert.deepEqual([b.breytt.length, b.eytt.length, b.ny.length, b.afrit.length, b.rod.length], [0, 0, 0, 0, 0]);
});

test('bera-saman A: færsla, stærð, litur, letur og texti koma hvert á sinn ramma — og ekkert annað', () => {
  const ut = smidad();
  let h = ut.artboard;
  const skipta = (fra, til) => { assert.ok(h.includes(fra), 'vantar í prófgögn: ' + fra); h = h.replace(fra, til); };
  // hnappurinn: 24px til hægri, 6px upp, 20px breiðari, appelsínugulur
  skipta('data-uv="r0 .takki" data-uv-src=".haus .takki" style="position: absolute; left: 440px; top: 60px; width: 120px;', 'data-uv="r0 .takki" data-uv-src=".haus .takki" style="position: absolute; left: 464px; top: 54px; width: 140px;');
  skipta('background-color: rgba(255, 255, 255, 0.08)', 'background-color: #FF6702');
  // nafnið: stærra letur; ritillinn má skrifa litinn öðruvísi án þess að það teljist breyting
  skipta('font-size: 21px', 'font-size: 24px');
  skipta('font-weight: 600; color: rgb(255, 255, 255)', 'font-weight: 600; color: #ffffff');
  skipta('>Opna gátt<', '>Opna gáttina<');
  const b = beraHtml(ut.grunnur, h);
  assert.deepEqual(b.breytt.map((x) => x.k).sort(), ['r0 .nafn /texti', 'r0 .takki', 'r0 .takki /texti']);
  const takki = b.breytt.find((x) => x.k === 'r0 .takki');
  assert.deepEqual(takki.atridi.find((x) => x.teg === 'faert') && [takki.atridi.find((x) => x.teg === 'faert').dx, takki.atridi.find((x) => x.teg === 'faert').dy], [24, -6]);
  assert.deepEqual(takki.atridi.find((x) => x.teg === 'staerd').w, [120, 140]);
  assert.equal(takki.atridi.filter((x) => x.teg === 'stil').map((x) => x.eig).join(), 'background-color');
  assert.equal(takki.src, '.haus .takki');
  const nafn = b.breytt.find((x) => x.k === 'r0 .nafn /texti');
  assert.deepEqual(nafn.atridi.map((x) => x.eig), ['font-size'], 'sami litur í öðrum rithætti er EKKI breyting');
  // börn hnappsins færðust með honum — þau eru ekki talin færð
  assert.deepEqual(b.breytt.find((x) => x.k === 'r0 .takki /texti').atridi.map((x) => x.teg), ['texti']);
  assert.equal(b.eytt.length + b.ny.length + b.afrit.length + b.rod.length, 0);
});

test('bera-saman A: eytt, nýtt, afritað, hópað og endurraðað er allt tilkynnt', () => {
  const ut = smidad();
  let h = ut.artboard;
  // eyða línutextanum (pre, tvær línur)
  const lina = h.match(/ *<div data-uv="r0 \.lina"[^>]*>[\s\S]*?<\/div>\n/);
  assert.ok(lina);
  h = h.replace(lina[0], '');
  // nýtt stak án lykils + afrit af nafninu
  const nafn = h.match(/ *<div data-uv="r0 \.nafn \/texti"[^>]*>[^<]*<\/div>\n/)[0];
  h = h.replace(nafn, nafn + '  <div style="position: absolute; left: 300px; top: 10px; width: 80px; height: 24px; background-color: #ff6702">Nýtt</div>\n' + nafn.replace('left: 24px', 'left: 200px'));
  let b = beraHtml(ut.grunnur, h);
  assert.deepEqual(b.eytt.map((x) => x.k), ['r0 .lina']);
  assert.equal(b.ny.length, 1);
  assert.match(b.ny[0].lysing, /Nýtt/);
  assert.equal(b.afrit.length, 1);
  assert.equal(b.afrit[0].ax, 200);
  assert.equal(b.breytt.length, 0);

  // hópur: hnappurinn vafinn í nýjan ramma og staðan endurskrifuð innan hans — hann hefur EKKI færst á striganum
  h = ut.artboard.replace('<div data-uv="r0 .takki" data-uv-src=".haus .takki" style="position: absolute; left: 440px; top: 60px;', '<div style="position: absolute; left: 400px; top: 50px; width: 180px; height: 60px">\n<div data-uv="r0 .takki" data-uv-src=".haus .takki" style="position: absolute; left: 40px; top: 10px;');
  h = h.replace(/(>Opna gátt<\/div>\n *<\/div>\n)/, '$1</div>\n');
  b = beraHtml(ut.grunnur, h);
  assert.equal(b.breytt.length, 0, 'hópun ein og sér færir ekkert: ' + JSON.stringify(b.breytt));
  assert.equal(b.ny.length, 1);
  assert.match(b.ny[0].lysing, /hópur/);

  // röð: nafnið fært aftast (ofan á allt)
  const n2 = ut.artboard.match(/ *<div data-uv="r0 \.nafn \/texti"[^>]*>[^<]*<\/div>\n/)[0];
  h = ut.artboard.replace(n2, '').replace(/( *<\/div>\n<\/div>\n<\/x-dc>)/, n2 + '$1');
  b = beraHtml(ut.grunnur, h);
  assert.equal(b.rod.length, 1);
  assert.equal(b.rod[0].eftir[b.rod[0].eftir.length - 1], 'r0 .nafn /texti');
});

test('bera-saman A: staða sem er ekki í px er sögð óviss, ekki giskað', () => {
  const ut = smidad();
  const h = ut.artboard.replace('data-uv="r0 .takki" data-uv-src=".haus .takki" style="position: absolute; left: 440px; top: 60px;', 'data-uv="r0 .takki" data-uv-src=".haus .takki" style="position: relative;');
  const b = beraHtml(ut.grunnur, h);
  const takki = b.breytt.find((x) => x.k === 'r0 .takki');
  assert.ok(takki.atridi.some((x) => x.teg === 'oviss'));
  assert.ok(!takki.atridi.some((x) => x.teg === 'faert'));
});

test('bera-saman B: ný skyndimynd — aðeins það sem hreyfðist umfram vikmörk', () => {
  const ut = smidad();
  const nytt = snap();
  nytt.build = 'def5678';
  nytt.born[0].born[0].x += 0.6;                      // innan vikmarka
  nytt.born[0].born[1].y -= 6;                        // hnappurinn upp um 6
  nytt.born[0].born[1].st['background-color'] = '#ff6702';
  nytt.born[0].born.pop();                            // línan horfin
  const b = beraFanga(ut.grunnur, nytt, 1);
  assert.deepEqual(b.breytt.map((x) => x.k), ['r0 .takki']);
  assert.equal(b.breytt[0].atridi.length, 2);
  assert.deepEqual(b.horfid.map((x) => x.k), ['r0 .lina']);
  assert.deepEqual(b.build, ['abc1234', 'def5678']);
});

test('bera-saman A: það sem ritill strigans skrifar sjálfur er ekki breyting (mælt á fyrstu raunbreytingu 10.12.2026)', () => {
  const ut = smidad();
  let h = ut.artboard;
  // 1) ritillinn endurskrifar sjálflokuð SVG-stök og má raða eigindum að vild
  assert.ok(h.includes('<circle cx="12" cy="12" r="3"></circle>'));
  h = h.replace('<circle cx="12" cy="12" r="3"></circle>', '<circle r="3" cy="12" cx="12"/>');
  // 2) hann færir klasagildi (myndbakgrunn) inn í inline style þegar hann snertir stak, og bætir við margin: 0px
  const regla = h.match(/\.uvb-1\{background-image:([^}]*)\}/)[1];
  h = h.replace('data-uv="r0 (rót)" data-uv-src=".haus" class="uvb-1" style="position: absolute; left: 0px;', 'data-uv="r0 (rót)" data-uv-src=".haus" class="uvb-1" style="margin: 0px; background-image: ' + regla.replace(/"/g, '&quot;') + '; position: absolute; left: -1px;');
  const b = beraHtml(ut.grunnur, h);
  assert.deepEqual(b.breytt.map((x) => x.k), ['r0 (rót)']);
  assert.deepEqual(b.breytt[0].atridi.map((x) => x.teg), ['faert'], 'aðeins 1px færslan er breyting: ' + JSON.stringify(b.breytt[0].atridi.map((x) => x.lysing)));
});

// ── Útlitsvinnustofan (utlitsvinnustofa.html) reiknar listann í vafranum með js/utlitsvel/kjarni.js ──────────────
test("pakka: js/utlitsvel/kjarni.js er eins og nýsmíðuð úr tólunum (vafrinn og lotan reikna sama listann)", () => {
  const { execFileSync } = require("node:child_process");
  execFileSync(process.execPath, [path.join(__dirname, "..", "tools", "utlitsvel", "pakka.cjs"), "--athuga"], { stdio: "pipe" });
});

test("kjarni.js eins og vinnustofan notar hann: fryst án breytinga = tómur listi; leturstærð dregur línuhæðina með sér sem EINA breytingu", () => {
  const fs = require("node:fs");
  const window = {};
  new Function("window", fs.readFileSync(path.join(__dirname, "..", "js", "utlitsvel", "kjarni.js"), "utf8"))(window);
  const K = window.UVKjarni;
  assert.ok(K && K.smida && K.beraHtml && K.linurHtml, "UVKjarni vantar föll");
  const ut = K.smida(snap(), { nafn: "Skyndimynd", titill: "Skyndimynd", eignir: {} });
  const vefja = (inni) => "<x-dc><helmet><style>" + ut.stig.reglur.join("\n") + "</style></helmet>" + inni + "</x-dc>";
  const g = Object.assign({}, ut.grunnur, { html: vefja(ut.stig.markup) });
  const b0 = K.beraHtml(g, vefja(ut.stig.markup));
  assert.deepEqual([b0.breytt.length, b0.eytt.length, b0.ny.length, b0.afrit.length, b0.rod.length], [0, 0, 0, 0, 0]);
  let h = ut.stig.markup;
  assert.ok(h.includes("font-size: 21px") && h.includes("line-height: 29px"), "prófgögn: nafnið á að vera 21px/29px");
  h = h.replace("font-size: 21px", "font-size: 28px").replace("line-height: 29px", "line-height: 38.7px");
  const b = K.beraHtml(g, vefja(h));
  assert.equal(b.breytt.length, 1);
  assert.deepEqual(b.breytt[0].atridi.map((x) => x.lysing), ["font-size: 21px → 28px"]);
  const L = K.linurHtml(b, g);
  assert.ok(Array.isArray(L) && /Framkvæmdu AÐEINS/.test(L[L.length - 1]), "lokalínan á að standa síðust: vinnustofan skiptir henni út fyrir skjámyndir");
  // línuhæð sem breytist EIN er hins vegar breyting
  const b2 = K.beraHtml(g, vefja(ut.stig.markup.replace("line-height: 29px", "line-height: 40px")));
  assert.deepEqual(b2.breytt[0].atridi.map((x) => x.lysing), ["line-height: 29px → 40px"]);
});

test("skel.js hefur öll auðkenni sem vinnustofa.js notar (sama eintak þjónar slokkvitaeki og brunaholf)", () => {
  const fs = require("node:fs");
  const lesa = (n) => fs.readFileSync(path.join(__dirname, "..", "js", "utlitsvel", n), "utf8");
  const v = lesa("vinnustofa.js"), s = lesa("skel.js"), h = lesa("hlada.js");
  const ids = [...new Set([...v.matchAll(/\$\(\x27(uv-[a-z0-9-]+)\x27\)/g)].map((m) => m[1]))];
  assert.ok(ids.length > 15, "fann of fá auðkenni í vinnustofa.js: " + ids.length);
  const vantar = ids.filter((id) => !s.includes('id="' + id + '"') && !s.includes("'" + id + "'"));
  assert.deepEqual(vantar, [], "vinnustofa.js notar auðkenni sem skel.js býr ekki til");
  for (const n of ["skel.js", "honnunarkerfi.js", "kjarni.js", "vinnustofa.js"]) assert.ok(h.includes("'" + n + "'"), "hlada.js hleður ekki " + n);
  const skel = fs.readFileSync(path.join(__dirname, "..", "utlitsvinnustofa.html"), "utf8");
  assert.match(skel, /js\/utlitsvel\/hlada\.js/, "utlitsvinnustofa.html á að vera þunn skel sem hleður hlada.js");
});
