// hringaprof.cjs <company_id…>      (HUB_USER=<kaka> í SAMA skipanakalli)
// Lætur APPIÐ SJÁLFT teikna úrklippu með rauðum hring um hvert slökkvitæki og hverja slöngu í virkri búnaðargreiningu. Skrif eru stöðvuð.
// Úrklippa úr blaðinu sannar hnitin, ekki birtinguna: 28.12.2026 voru 20 af 46 greiningum rangar í appinu þótt hnitin væru rétt.
// Ein mynd á félag í ~/bgr-verk/hringir/h<cid>.png. LESTU HVERJA: hringurinn á að sitja á tákninu.
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const REPO = path.resolve(__dirname, '../../../../../..'), UT = path.join(os.homedir(), 'bgr-verk', 'hringir');
const ids = process.argv.slice(2).filter((x) => /^\d+$/.test(x));
if (!ids.length || !process.env.HUB_USER) { console.error('Notkun: HUB_USER=<kaka> node hringaprof.cjs <company_id…>'); process.exit(1); }
const NM = [process.env.LUNA_BRIDGE, 'C:/Users/Slokkvitaeki/luna-bridge', 'C:/projects/luna-bridge'].filter(Boolean).map((p) => p + '/node_modules').find((p) => fs.existsSync(p));
const JS = String.raw`const cid = __CID__;
const q = await DB.sb.from('bunadargreining').select('tki,teikningar,heimilisfang').eq('company_id', cid).is('fjarlaegt_at', null).limit(1);
const r = q.data[0];
document.getElementById('hr-ov') && document.getElementById('hr-ov').remove();
const o = document.createElement('div'); o.id = 'hr-ov';
o.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#fff;color:#000;display:flex;flex-wrap:wrap;gap:4px;align-content:flex-start;padding:4px;font:12px sans-serif;overflow:hidden';
document.documentElement.appendChild(o);
const L = r.tki.filter(t => /^(Handslökkvitæki|Brunaslanga)/.test(t.bunadur) && t.bx != null);
const hd = document.createElement('div'); hd.style.width = '100%'; hd.textContent = cid + ' ' + r.heimilisfang + ' n=' + L.length; o.appendChild(hd);
const N = L.length, W = N > 40 ? 150 : N > 24 ? 185 : N > 12 ? 225 : 300; let villur = 0;
for (const t of L) {
  const b = r.teikningar.find(x => x.id === t.blad), c = document.createElement('canvas');
  const d = document.createElement('div'); d.style.cssText = 'width:' + W + 'px';
  const g = 190;
  try {
    await TeiknForskodun.teikna({ image_url: b.mynd, frum: b.frum, skurdur: { x: Math.max(0, t.bx - g), y: Math.max(0, t.by - g), w: 2 * g, h: 2 * g },
      markers: [] }, c, 600, 1.6, /\.pdf(&|$)/i.test(decodeURIComponent(b.mynd)) ? 5000 : 0);
    { const X = c.getContext('2d'), k = c.width / (2 * g), cx = (t.bx - Math.max(0, t.bx - g)) * k, cy = (t.by - Math.max(0, t.by - g)) * k; X.strokeStyle = '#e00000'; X.lineWidth = 7; X.beginPath(); X.arc(cx, cy, 62, 0, 7); X.stroke(); }
    c.style.cssText = 'width:' + W + 'px;height:' + W + 'px;border:1px solid #999'; d.appendChild(c);
  } catch (e) { villur++; d.append('VILLA ' + e.message); }
  const s = document.createElement('div'); s.textContent = t.audkenni + ' ' + b.nafn.split(' — ')[0]; d.appendChild(s); o.appendChild(d);
}
try { TeiknForskodun.losaStora(); } catch (_) {}
return { cid, n: N, villur };`;
fs.mkdirSync(UT, { recursive: true });
let fell = 0;
for (let i = 0; i < ids.length; i += 8) {   // 8 félög í einni opnun: skipanalínan á Windows tekur ekki öll í einu
  const args = [path.join(REPO, '.claude/skills/run-slokkvitaeki/driver.cjs'), '--haed', '1100', '--ut', UT, '--bida-eftir', 'window.TeiknForskodun&&window.DB&&DB.sb&&window.TeiknGaedi&&window.Companies&&Companies.list&&Companies.list.length>100'];
  for (const c of ids.slice(i, i + 8)) args.push('--js', JS.replace('__CID__', c), '--mynd', 'h' + c + '.png');
  const r = spawnSync('node', args, { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 26, env: NM ? { ...process.env, NODE_PATH: NM } : process.env });
  const lina = ((r.stdout || '') + (r.stderr || '')).split(/\r?\n/).filter((l) => /cid|rror/.test(l)).map((l) => l.slice(0, 200)); console.log(lina.join('\n'));
  if (r.status) fell++;
}
console.log('Myndir:', UT); process.exit(fell ? 1 : 0);
