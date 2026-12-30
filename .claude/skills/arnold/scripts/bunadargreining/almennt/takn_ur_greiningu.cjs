// takn_ur_greiningu.cjs [--skrifa] <company_id…>
// Færir staðfesta staði úr virkri búnaðargreiningu í teikning_takn (bláa ljósið og bláu hringirnir í appinu).
// Aðeins tegund sem greiningin fann á hæðinni er skrifuð; „ekkert tákn“ er aldrei ályktað af greiningu. Án --skrifa er aðeins talið.
const fs = require('fs'), os = require('os'), path = require('path');
const ENV = [process.env.LUNA_BRIDGE && path.join(process.env.LUNA_BRIDGE, '.env'), 'C:/Users/Slokkvitaeki/luna-bridge/.env', 'C:/projects/luna-bridge/.env'].find((p) => p && fs.existsSync(p));
if (ENV) for (const l of fs.readFileSync(ENV, 'utf8').split(/\r?\n/)) { const m = /^([A-Z_]+)=(.*)$/.exec(l); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim(); }
const U = process.env.SUPABASE_URL || 'https://osfdzskyvisifcwyjkuk.supabase.co', K = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!K) { console.error('Vantar SUPABASE_SERVICE_ROLE_KEY (luna-bridge/.env)'); process.exit(1); }
const H = { apikey: K, Authorization: 'Bearer ' + K, 'Content-Type': 'application/json' };
const skrifa = process.argv.includes('--skrifa'), ids = process.argv.slice(2).filter((x) => /^\d+$/.test(x));
const sott = async (q) => { const r = await fetch(U + '/rest/v1/' + q, { headers: H }); if (!r.ok) throw new Error(r.status + ' ' + (await r.text()).slice(0, 200)); return r.json(); };
const teg = (b) => (/^Handslökkvitæki/.test(b) ? 'sl' : /^Brunaslanga/.test(b) ? 'sg' : null);
(async () => {
  const inn = 'company_id=in.(' + ids.join(',') + ')';
  const [gr, bord, takn] = [await sott('bunadargreining?select=id,company_id,tki,teikningar&fjarlaegt_at=is.null&' + inn), await sott('teikning_bord?select=company_id,haedir&' + inn), await sott('teikning_takn?select=*&' + inn)];
  const ut = []; let obreytt = 0;
  for (const g of gr) {
    const haedir = (bord.find((b) => b.company_id === g.company_id) || {}).haedir || [];
    for (const t of g.teikningar || []) {
      const h = haedir.find((x) => String(x.id) === String(t.id));
      if (!h || !t.frum || !(t.frum.b > 0)) { console.log('sleppt', g.company_id, t.nafn, h ? 'blaðstærð vantar' : 'hæð ekki á borði'); continue; }
      if (h.image_url !== t.mynd) { console.log('sleppt', g.company_id, t.nafn, 'annað blað á borðinu'); continue; }
      const minir = (g.tki || []).filter((x) => x.blad === t.id && x.bx != null && teg(x.bunadur)).map((x) => [teg(x.bunadur), Math.round(x.bx / t.frum.b * 1e4), Math.round(x.by / t.frum.h * 1e4)]);
      if (!minir.length) continue;
      const g0 = takn.find((x) => x.company_id === g.company_id && x.haed_id === String(h.id)), gild = g0 && g0.image_url === h.image_url ? g0 : null;
      const mitt = (k) => minir.some((s) => s[0] === k);
      const stadir = minir.concat(((gild && gild.stadir) || []).filter((s) => !mitt(s[0])));
      const ny = { company_id: g.company_id, haed_id: String(h.id), image_url: h.image_url, slokkvitaeki: mitt('sl') || (gild ? gild.slokkvitaeki : null), slanga: mitt('sg') || (gild ? gild.slanga : null), stadir,
        heimild: 'Búnaðargreining nr. ' + g.id + ', hver staður séður á mynd', maelt_at: new Date().toISOString() };
      const eins = gild && gild.slokkvitaeki === ny.slokkvitaeki && gild.slanga === ny.slanga && (gild.stadir || []).length === stadir.length && stadir.every((s) => gild.stadir.some((q) => q[0] === s[0] && Math.abs(q[1] - s[1]) < 60 && Math.abs(q[2] - s[2]) < 60));
      if (eins) { obreytt++; continue; }
      ut.push(ny);
    }
  }
  console.log('óbreytt', obreytt, '· breytist', ut.length, '· ljós kviknar á', ut.filter((x) => x.slokkvitaeki && !(takn.find((q) => q.company_id === x.company_id && q.haed_id === x.haed_id) || {}).slokkvitaeki).length, 'hæðum');
  if (!skrifa || !ut.length) return;
  fs.mkdirSync(path.join(os.homedir(), 'bgr-verk'), { recursive: true });
  const af = path.join(os.homedir(), 'bgr-verk', 'afrit_teikning_takn_' + Date.now() + '.json'); fs.writeFileSync(af, JSON.stringify(takn)); console.log('afrit', af);
  const r = await fetch(U + '/rest/v1/teikning_takn?on_conflict=company_id,haed_id', { method: 'POST', headers: Object.assign({ Prefer: 'resolution=merge-duplicates,return=minimal' }, H), body: JSON.stringify(ut) });
  if (!r.ok) throw new Error('skrif ' + r.status + ' ' + (await r.text()).slice(0, 300));
  const til = await sott('teikning_takn?select=company_id,haed_id,stadir&' + inn);
  const rett = ut.filter((x) => { const q = til.find((y) => y.company_id === x.company_id && y.haed_id === x.haed_id); return q && JSON.stringify(q.stadir) === JSON.stringify(x.stadir); }).length;
  console.log('endurlesið rétt', rett, 'af', ut.length);
})().catch((e) => { console.error('VILLA', e.message); process.exit(1); });
