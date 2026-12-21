// Próf: Teya-KPI og Sækja Teya í Hreyfingarlista (167) — hrein talning + að hlutirnir séu í skránni.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'js/patches/167-hreyfingarlisti.js'), 'utf8');

function saekjaFall(nafn) {
  const re = new RegExp('function ' + nafn + '\\([\\s\\S]*?\\n  \\}');
  const m = SRC.match(re);
  assert.ok(m, nafn + ' fannst ekki í 167');
  return m[0];
}

test('167 ber Teya-spjald, Sækja Teya og /api/teya-pickup', () => {
  assert.match(SRC, /Teya posi/);
  assert.match(SRC, /Sækja Teya/);
  assert.match(SRC, /Keyrir sjálfvirka sókn á Teya posafærslum/);
  assert.match(SRC, /\/api\/teya-pickup/);
  assert.match(SRC, /Sjálfvirk Teya-sókn er hafin í bakgrunni/);
  assert.match(SRC, /_hr-teya-saekja/);
  assert.match(SRC, /teyaKpiHtml\(\)/);
  assert.doesNotMatch(SRC, /TEYA_PICKUP_WEBHOOK_SECRET/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), /167-hreyfingarlisti\.js\?v=20261220teya/);
});

test('posiYfirlit telur samþykkt, pörun og síðustu dagsetningu á tímabili', () => {
  const ctx = { Math, String };
  vm.runInNewContext(saekjaFall('posiYfirlit') + '\nthis.posiYfirlit = posiYfirlit;', ctx);
  const radir = [
    { faersludagur: '2026-12-18', teya_stada: 'SAMÞYKKT', stada: 'parad', matched_sala_id: '1', tegund: 'PAYMENT', upphaed: 1000 },
    { faersludagur: '2026-12-10', teya_stada: 'SAMÞYKKT', stada: 'nytt', matched_sala_id: null, tegund: 'PAYMENT', upphaed: 500 },
    { faersludagur: '2026-12-09', teya_stada: 'SAMÞYKKT', stada: 'nytt', matched_sala_id: null, tegund: 'REFUND', upphaed: 200 },
    { faersludagur: '2026-12-08', teya_stada: 'HAFNAÐ', stada: 'nytt', matched_sala_id: null, tegund: 'PAYMENT', upphaed: 900 },
    { faersludagur: '2026-11-01', teya_stada: 'SAMÞYKKT', stada: 'parad', matched_sala_id: '2', tegund: 'PAYMENT', upphaed: 50 }
  ];
  const des = ctx.posiYfirlit(radir, '2026-12-01', '2026-12-31');
  assert.equal(des.n, 3);
  assert.equal(des.samtals, 1300);
  assert.equal(des.parad, 1);
  assert.equal(des.oparad, 2);
  assert.equal(des.sidast, '2026-12-18');
  const allt = ctx.posiYfirlit(radir, '0000-01-01', '9999-12-31');
  assert.equal(allt.n, 4);
  assert.equal(allt.samtals, 1350);
});
