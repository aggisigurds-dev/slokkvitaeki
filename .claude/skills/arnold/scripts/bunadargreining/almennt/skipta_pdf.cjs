// skipta_pdf.cjs --fra ÁÁÁÁ-MM-DD <company_id…>      (HUB_USER=<kaka> í SAMA skipanakalli)
// Gerir bæði PDF búnaðargreiningar upp á nýtt úr lifandi síðunni og setur þau á SÖMU slóð í Viðhengjum, þegar okkar eigið PDF reyndist rangt.
// vista_vidhengi.cjs yfirskrifar ekki samnefnda skrá, þess vegna þetta tól. Aðeins skrár stofnaðar eftir --fra eru snertar, svo eldri skjöl
// viðskiptavinar haldast. Gamla eintakið fer fyrst í ~/bgr-verk/gomul_pdf. Endar á STAÐFEST þegar endurlesin skrá er eins og sú nýja.
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const ENV = [process.env.LUNA_BRIDGE && path.join(process.env.LUNA_BRIDGE, '.env'), 'C:/Users/Slokkvitaeki/luna-bridge/.env', 'C:/projects/luna-bridge/.env'].find((p) => p && fs.existsSync(p));
if (ENV) for (const l of fs.readFileSync(ENV, 'utf8').split(/\r?\n/)) { const m = /^([A-Z_]+)=(.*)$/.exec(l); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim(); }
const U = process.env.SUPABASE_URL || 'https://osfdzskyvisifcwyjkuk.supabase.co', K = process.env.SUPABASE_SERVICE_ROLE_KEY;
const a = process.argv.slice(2), fra = a.includes('--fra') ? a[a.indexOf('--fra') + 1] : '', ids = a.filter((x) => /^\d+$/.test(x));
if (!K || !/^20\d\d-\d\d-\d\d$/.test(fra) || !ids.length) { console.error('Notkun: HUB_USER=<kaka> node skipta_pdf.cjs --fra ÁÁÁÁ-MM-DD <company_id…> (þarf SUPABASE_SERVICE_ROLE_KEY í luna-bridge/.env)'); process.exit(1); }
const H = { apikey: K, Authorization: 'Bearer ' + K }, sha = (b) => crypto.createHash('sha1').update(b).digest('hex');
const GEYMT = path.join(os.homedir(), 'bgr-verk', 'gomul_pdf'); fs.mkdirSync(GEYMT, { recursive: true });
(async () => {
  let fell = 0;
  for (const cid of ids) for (const [ham, lykill] of [['prenta', 'ein_s'], ['prenta-haedir', 'hver_h']]) {
    try {
      const listi = await (await fetch(U + '/storage/v1/object/list/samningar', { method: 'POST', headers: { 'Content-Type': 'application/json', ...H }, body: JSON.stringify({ prefix: 'company_attachments/' + cid, limit: 1000 }) })).json();
      const o = listi.filter((x) => x.name.includes('b_na_argreining_' + lykill) && x.created_at >= fra);
      if (o.length !== 1) throw new Error('fann ' + o.length + ' skrár stofnaðar eftir ' + fra);
      const url = U + '/storage/v1/object/samningar/' + encodeURI('company_attachments/' + cid + '/' + o[0].name);
      const gamalt = Buffer.from(await (await fetch(url, { headers: H })).arrayBuffer()), af = path.join(GEYMT, cid + '_' + ham + '.pdf');
      if (!fs.existsSync(af)) fs.writeFileSync(af, gamalt);
      const hra = path.join(GEYMT, cid + '_' + ham + '_nytt_hratt.pdf'), lit = path.join(GEYMT, cid + '_' + ham + '_nytt.pdf');
      execFileSync('node', [path.join(__dirname, 'pdf_ur_appinu.cjs'), cid, hra, 'https://slokkvitaeki.netlify.app', ham], { stdio: ['ignore', 'ignore', 'inherit'], timeout: 600000 });
      execFileSync('python', ['-c', 'import pymupdf,sys; d=pymupdf.open(sys.argv[1]); d.rewrite_images(quality=80); d.save(sys.argv[2], garbage=4, deflate=True)', hra, lit]);
      const nytt = fs.readFileSync(lit), r = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/pdf', 'cache-control': 'max-age=60', ...H }, body: nytt });
      if (!r.ok) throw new Error('PUT ' + r.status + ' ' + (await r.text()).slice(0, 150));
      const til = Buffer.from(await (await fetch(url + '?t=' + Date.now(), { headers: H })).arrayBuffer()), rett = sha(til) === sha(nytt);
      if (!rett) fell++;
      console.log(cid, ham, gamalt.length, '→', nytt.length, rett ? 'STAÐFEST' : 'ÓSAMRÆMI');
    } catch (e) { fell++; console.log(cid, ham, 'VILLA', e.message.slice(0, 200)); }
  }
  process.exit(fell ? 1 : 0);
})();
