// 24.12.2026: teikningasafn sem svarar 200 með VEFSÍÐU (lokunarsíðu) má ekki koma út merkt sem PDF; sama svar með PDF fer í gegn.
const test = require('node:test'), assert = require('node:assert'), path = require('path'), { pathToFileURL } = require('url');
const F = path.join(__dirname, '..', 'netlify', 'functions');
const Hlid = require(path.join(F, '_starfshlid.cjs')), Spegill = require(path.join(F, '_teikn-spegill.cjs'));
Hlid.vefHlid = async () => null; Spegill.saekjaSpegil = async () => null; Spegill.skraIBidrod = async () => false;
const slod = 'https://teikningar.gardabaer.is/a/b.pdf';
const kalla = async (tegund, body) => {
  const fyrir = global.fetch; let n = 0;
  global.fetch = async () => { n++; return new Response(body, { status: 200, headers: { 'content-type': tegund } }); };
  try { const { default: fall } = await import(pathToFileURL(path.join(F, 'teikn-pdf.js')).href); const r = await fall(new Request('https://x.test/?url=' + encodeURIComponent(slod))); return { r, n, t: await r.text() }; }
  finally { global.fetch = fyrir; }
};
test('vefsíða í stað blaðs: 502 með skýringu, ekki auð PDF', async () => {
  const { r, t } = await kalla('text/html; charset=utf-8', '<!doctype html><title>Lokað</title>');
  assert.equal(r.status, 502); assert.match(t, /Teikningasafn/);
});
test('raunverulegt PDF fer óbreytt í gegn', async () => {
  const { r, t } = await kalla('application/pdf', '%PDF-1.4 x');
  assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'application/pdf'); assert.equal(t, '%PDF-1.4 x');
});
