// Speglunarvaktin: hægur taktur þegar ekkert bíður, strax hratt þegar blað berst, og lokunarsíða lendir aldrei í speglinum (24.12.2026).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawnSync } = require('node:child_process');
process.env.SUPABASE_SERVICE_ROLE_KEY = 'x';
const SKRA = path.join(__dirname, '..', 'tools', 'teikn-spegill-vakt.cjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'spegill-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

// Heil umferð í eigin ferli á uppgerðri klukku og uppgerðu neti
function umferd(nafn, { blad, html }) {
  const h = path.join(tmp, nafn + '.cjs'), t = path.join(tmp, nafn);
  fs.mkdirSync(t);
  fs.writeFileSync(h, `
    let nu = Date.parse('2026-12-28T10:00:00Z'); Date.now = () => nu;
    const fs = require('node:fs'), st = fs.statSync; let merki = 0;
    fs.appendFileSync = () => {};
    const wf = fs.writeFileSync; fs.writeFileSync = (f, ...r) => { if (/teikn-spegill-vinna$/.test(f)) { merki = nu; return; } return wf(f, ...r); };
    fs.statSync = (f, ...r) => { if (/teikn-spegill-vinna$/.test(f)) { if (!merki) throw new Error('ENOENT'); return { mtimeMs: merki }; } return st(f, ...r); };
    global.setTimeout = (f, ms) => { nu += ms; setImmediate(f); return 0; };
    AbortSignal.timeout = () => undefined;
    const t0 = nu; let bidur = false, buid = false;
    const svar = (status, body, teg) => ({ ok: status < 400, status, headers: { get: () => teg || null }, json: async () => body, text: async () => '', arrayBuffer: async () => Buffer.from(body || '') });
    global.fetch = async (u, i = {}) => {
      u = String(u); const m = i.method || 'GET';
      if (/teikn_spegill_bidrod\\?select/.test(u)) { bidur = ${blad} && !buid && nu - t0 >= 16000; console.log('SPURT ' + (nu - t0) / 1000); return svar(200, bidur ? [{ slod: 'https://teikningar.hafnarfjordur.is/data/prof.pdf', tilraunir: 0 }] : []); }
      if (m === 'PATCH') { buid = true; console.log('MERKT ' + i.body); return svar(204); }
      if (m === 'HEAD') return svar(404);
      if (m === 'POST') { console.log('HLADID'); return svar(200); }
      return ${html} ? svar(200, '<!DOCTYPE html><html>' + 'x'.repeat(500), 'text/html; charset=utf-8') : svar(200, '%PDF-1.4' + 'x'.repeat(500), 'application/pdf');
    };`);
  const r = spawnSync(process.execPath, ['-r', h, SKRA], { encoding: 'utf8', timeout: 20000, env: { ...process.env, TEMP: t, TMP: t, TMPDIR: t } });
  return { ut: r.stdout + r.stderr, spurt: (r.stdout.match(/^SPURT .+$/gm) || []).map((x) => Number(x.slice(6))) };
}

test('tóm biðröð: fjögur köll á umferð, ekki tuttugu', () => {
  const { spurt } = umferd('tom', { blad: false, html: false });
  assert.deepStrictEqual(spurt, [0, 15, 30, 45]);
});

test('blað berst: sótt innan 15 s og takturinn verður strax 3 s', () => {
  const { spurt, ut } = umferd('blad', { blad: true, html: false });
  assert.match(ut, /^HLADID$/m);
  assert.deepStrictEqual(spurt.slice(0, 6), [0, 15, 30, 30, 33, 36]);
});

test('lokunarsíða er ekki spegluð og telst ekki sem tilraun', () => {
  const { ut } = umferd('html', { blad: true, html: true });
  assert.doesNotMatch(ut, /^HLADID$/m);
  const m = JSON.parse(/^MERKT (.+)$/m.exec(ut)[1]);
  assert.match(m.villa, /lokaður/);
  assert.ok(m.lokid_at && !('tilraunir' in m));
});
