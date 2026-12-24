// 24.12.2026 (Agnar: „ég vil bara að teikningar séu geymdar á Supabase"): blað er lesið úr geymslunni okkar; vanti það er það sótt í
// safnið, sent óbreytt áfram og geymt um leið. Næsta opnun snertir ekki safnið.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), { pathToFileURL } = require('url');
const F = path.join(__dirname, '..', 'netlify', 'functions');
const Hlid = require(path.join(F, '_starfshlid.cjs')), S = require(path.join(F, '_teikn-spegill.cjs'));
Hlid.vefHlid = async () => null; process.env.SUPABASE_SERVICE_ROLE_KEY = 'prof';
const JPG = Buffer.concat([Buffer.from([0xFF, 0xD8]), Buffer.alloc(3000, 7), Buffer.from([0xFF, 0xD9])]);
const PDF = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(3000, 32), Buffer.from('\n%%EOF\n')]);
const TIF = Buffer.concat([Buffer.from([0x49, 0x49, 42, 0]), Buffer.alloc(3000, 9)]);
const RVK = 'https://skjalasafn.reykjavik.is/fotoweb/archives/5000/2018-03-2000957.tif.info';

// Gervigeymsla + gervisafn. `safn(url)` svarar fyrir allt sem er ekki Supabase.
function heimur(safn) {
  const geymt = new Map(), safnkoll = [];
  const fetch = async (u, o = {}) => {
    u = String((u && u.url) || u);
    const m = /\/storage\/v1\/object\/(public\/)?turbopaint\/(.+)$/.exec(u);
    if (m && m[1]) { const x = geymt.get(m[2]); return x ? new Response(x.b, { headers: { 'content-type': x.t, 'content-length': String(x.b.length) } }) : new Response('{}', { status: 400 }); }
    if (m) { geymt.set(m[2], { b: Buffer.from(o.body), t: o.headers['Content-Type'] }); return new Response('{}'); }
    safnkoll.push(u); return safn(u, o);
  };
  return { geymt, safnkoll, fetch };
}
const svar = (b, t, l, val = '0') => new Response(b, { headers: { 'content-type': t, 'content-length': String(l || b.length), 'x-plan-val': val } });
async function kalla(H, fall, slod, auka = '') {
  const f0 = global.fetch, bid = []; global.fetch = H.fetch;
  try { const { default: g } = await import(pathToFileURL(path.join(F, fall + '.js')).href); const r = await g(new Request('https://x.test/?url=' + encodeURIComponent(slod) + auka), { waitUntil: (p) => bid.push(p) }); const b = Buffer.from(await r.arrayBuffer()); await Promise.all(bid); return { r, b }; } finally { global.fetch = f0; }
}
test('mynd: sótt einu sinni í safnið, geymd á Supabase og lesin þaðan eftir það', async () => {
  const H = heimur(() => svar(JPG, 'image/jpeg'));
  const a = await kalla(H, 'teikn-mynd', RVK); assert.equal(a.r.headers.get('x-teikn-leid'), 'beint'); assert.ok(a.b.equals(JPG), 'óbreytt til vafrans');
  assert.ok(H.geymt.get(S.myndLykill(RVK)).b.equals(JPG)); const n = H.safnkoll.length;
  const b = await kalla(H, 'teikn-mynd', RVK); assert.equal(b.r.headers.get('x-teikn-leid'), 'spegill'); assert.ok(b.b.equals(JPG)); assert.equal(H.safnkoll.length, n);
});
test('frumrit: bein PDF bæjanna og TIF skjalasafnsins geymast undir réttri tegund', async () => {
  const KOP = 'https://gagnasja.kopavogur.is/teikn/KOP_1.pdf', H = heimur(() => svar(PDF, 'application/pdf'));
  const a = await kalla(H, 'teikn-pdf', KOP); assert.equal(a.r.status, 200); assert.equal(H.geymt.get(S.spegilLykill(KOP)).t, 'application/pdf');
  assert.equal((await kalla(H, 'teikn-pdf', KOP)).r.headers.get('x-teikn-leid'), 'spegill'); assert.equal(H.safnkoll.length, 1);
  const G = heimur((u, o) => (o.method === 'POST' ? new Response('', { status: 202, headers: { location: '/verk/1' } }) : svar(TIF, 'application/octet-stream')));
  const t = await kalla(G, 'teikn-pdf', RVK, '&nidurhal=1'); assert.equal(t.r.headers.get('content-type'), 'image/tiff'); assert.match(t.r.headers.get('content-disposition'), /2018-03-2000957\.tif"/);
  assert.equal(G.geymt.get(S.spegilLykill(RVK)).t, 'image/tiff');
});
test('klippt skrá, villusíða og óþekkt snið verða aldrei að eintakinu okkar', async () => {
  for (const [b, t, l] of [[JPG.subarray(0, 2500), 'image/jpeg', 0], [JPG, 'image/jpeg', JPG.length + 900], [Buffer.from('<html>'.padEnd(4000, 'x')), 'image/jpeg', 0]]) {
    const H = heimur(() => svar(b, t, l)); await kalla(H, 'teikn-mynd', RVK).catch(() => {}); assert.equal(H.geymt.size, 0);
  }
  // safnið svaraði villu á stóru myndinni og fetch-plan skilaði næsta kosti: vafrinn fær hann, geymslan ekki (merkin eru í pixlum þeirrar stóru)
  for (const s of [() => svar(JPG, 'image/jpeg', 0, '1'), () => svar(TIF, 'image/tiff')]) { const H = heimur(s), a = await kalla(H, 'teikn-mynd', RVK); assert.equal(a.r.status, 200); assert.equal(H.geymt.size, 0); }
  assert.equal(S.heilt(PDF.subarray(0, 2600), 0), ''); assert.equal(S.heilt(TIF, 0), '', 'TIF án þekktrar lengdar er ekki sannanlega heil');
});
test('safnið niðri: blað sem er geymt opnast samt', async () => {
  const H = heimur(() => { throw new Error('safnið svarar ekki'); }); H.geymt.set(S.myndLykill(RVK), { b: JPG, t: 'image/jpeg' });
  assert.equal((await kalla(H, 'teikn-mynd', RVK)).r.status, 200);
  assert.equal((await kalla(H, 'teikn-mynd', RVK.replace('957', '958'))).r.status, 502);
});
test('stórt blað á hægu neti: þakið gildir um hausana, ekki lesturinn', async () => {
  const f0 = global.fetch; global.fetch = async (u, o) => new Response(new ReadableStream({ async start(c) { c.enqueue(JPG.subarray(0, 1000)); await new Promise((r) => setTimeout(r, 120)); if (o.signal.aborted) c.error(new Error('slitið')); else { c.enqueue(JPG.subarray(1000)); c.close(); } } }), { headers: { 'content-type': 'image/jpeg' } });
  try { const r = await S.saekjaSpegil(RVK, 40, S.myndLykill(RVK)); assert.ok(Buffer.from(await r.arrayBuffer()).equals(JPG)); } finally { global.fetch = f0; }
});
test('aðeins teikningasnið fara út úr geymslunni', async () => {
  const H = heimur(() => svar(JPG, 'image/jpeg')); H.geymt.set(S.myndLykill(RVK), { b: Buffer.from('<svg/>'.padEnd(3000)), t: 'image/svg+xml' });
  const a = await kalla(H, 'teikn-mynd', RVK); assert.equal(a.r.headers.get('x-teikn-leid'), 'beint'); assert.ok(a.b.equals(JPG)); assert.equal(a.r.headers.get('x-content-type-options'), 'nosniff');
});
