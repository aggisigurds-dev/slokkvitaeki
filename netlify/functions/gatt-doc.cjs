// gatt-doc.js — eignarhaldsprófuð skjala-afhending fyrir Þjónustuvefinn.
//
//   GET /api/gatt-doc?doc=<customer_documents.id>
//
// 1) Les session → base_id (úr tokeni) EÐA opinn aðgangur um ?c=<slug> (félag
//    virkt MEÐ EKKERT lykilorð).  2) Sækir skjalið.  3) SANNREYNIR að skjalið
//    tilheyri base_id (annars 403 — IDOR-vörn, líka í opnum ham).  4) Skilar
// skammlífum signed-URL (Supabase Storage) eða beinir á /api/skjal (Drive).
// Vafrinn fær ALDREI hráan/opinberan bucket-hlekk né skjal annars félags.

const P = require('./_portal.cjs');
const HUB = require('./hub-adgangar.cjs'); // skjal-tóki á Drive-tilvísunina til Brunahólfs (lota 13)

const SIGN_TTL = 120; // sekúndur — mínútur, aldrei langt (leka-vörn)

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: P.secHeaders(), body: '' };
  if (event.httpMethod !== 'GET') return P.json(405, { error: 'GET only' });
  if (!P.dbReady()) return P.json(503, { error: 'Þjónustuvefur ekki uppsettur' });

  // Auðkenning: innskráð session EÐA opinn aðgangur um ?c=<slug> (félag virkt
  // MEÐ EKKERT lykilorð). Skjöl læsast sjálfkrafa um leið og lykilorð er sett.
  const session = P.getSession(event);
  const probe=event.queryStringParameters?.profa==='pdf';
  if(probe&&!session?.staff)return P.json(403,{error:'Aðeins starfsfólk'});
  async function verifyPdf(url){
    try{
      const res=await fetch(url,{redirect:'error',headers:{Range:'bytes=0-511'},signal:AbortSignal.timeout(7000)});
      const reader=res.body?.getReader();
      let prefix='';
      try {
        while(reader&&prefix.length<512){
          const part=await reader.read();if(part.done)break;
          prefix+=Buffer.from(part.value.subarray(0,512)).toString('latin1');
          if(prefix.includes('%PDF-'))break;
        }
      } finally {if(reader)await reader.cancel().catch(()=>{});}
      return P.json(200,{ok:res.ok&&prefix.includes('%PDF-')});
    }catch(_){return P.json(200,{ok:false});}
  }
  let baseId = null;
  if (session) {
    baseId = session.base_id;
  } else {
    const slug = String((event.queryStringParameters || {}).c || '').trim();
    if (slug) {
      try {
        const ur = await P.sbGet(`portal_users?slug=eq.${encodeURIComponent(slug)}&select=base_id,active,pass_hash&limit=1`);
        const u = (ur.ok ? await ur.json() : [])[0];
        if (u && u.active && !u.pass_hash) baseId = u.base_id;
      } catch (_) {}
    }
    if (baseId == null) return P.json(401, { error: 'Ekki innskráð(ur)' });
  }

  const q = event.queryStringParameters || {};
  if (q.felag && (!session || String(session.base_id)!==q.felag)) return P.json(409,{error:'Virk gátt hefur breyst.'});
  const docId = parseInt((event.queryStringParameters || {}).doc, 10);
  if (!docId) return P.json(400, { error: 'doc vantar' });

  try {
    if(!await require('./_gatt-samstilling.cjs').validUser(P,session))
      return P.json(401,{error:'Aðgangur hefur breyst. Skráðu þig inn aftur.'});
    const r = await P.sbGet(`customer_documents?id=eq.${docId}&select=id,customer_base_id,fyrirtaeki_id,storage_path,drive_file_id,doc_type&limit=1`);
    const rows = r.ok ? await r.json() : [];
    const doc = rows[0];
    if (!doc) return P.json(404, { error: 'Skjal finnst ekki' });

    // ── Eignarhald: skjalið verður að tilheyra base_id (session eða opnum aðgangi) ──
    //    Rekstrarfélag (26.10.2026): skjal systkinafélags (sama customers_base.rekstrarfelag) er líka heimilt — sami hópur
    //    og gatt.cjs sýnir.
    const hopur = await P.baseHopur(baseId);
    let owns = doc.customer_base_id != null && hopur.ids.includes(Number(doc.customer_base_id));
    if (!owns && doc.fyrirtaeki_id != null) {
      const fr = await P.sbGet(`fyrirtaeki?id=eq.${doc.fyrirtaeki_id}&select=customer_base_id&limit=1`);
      const frows = fr.ok ? await fr.json() : [];
      owns = !!(frows[0] && hopur.ids.includes(Number(frows[0].customer_base_id)));
    }
    if (!owns) return P.json(403, { error: 'Óheimill aðgangur' });
    if(session?.hlutverk==='leigutaki' && ['samningur','reikningur'].includes(doc.doc_type))
      return P.json(403,{error:'Enginn aðgangur að skjali.'});
    // Þjónustusamningar (verð, undirskriftir) eru aðeins fyrir innskráða: opin gátt fær þá ekki heldur eftir númeri.
    if (!session && doc.doc_type === 'samningur') return P.json(401, { error: 'Innskráningar er þörf til að opna samninga' });
    // 27.11.2026: skjal eða eign sem starfsfólk hefur falið í gátt félagsins (stillingar.falin_skjol / faldar_eignir) er
    // ekki afhent heldur, þótt einhver eigi gamla slóð.
    try {
      const sr = await P.sbGet(`portal_users?base_id=eq.${Number(baseId)}&active=eq.true&select=slug,stillingar&order=show_details.desc,created_at.asc&limit=1`);
      const acct = (sr.ok ? await sr.json() : [])[0];
      if (!acct || (q.c && q.c!==acct.slug)) return P.json(403,{error:'Enginn aðgangur að skjali.'});
      const st = acct.stillingar || {};
      const inni = (L, v) => Array.isArray(L) && v != null && L.map(Number).includes(Number(v));
      if (inni(st.falin_skjol, doc.id) || inni(st.faldar_eignir, doc.fyrirtaeki_id)) return P.json(404, { error: 'Skjal finnst ekki' });
    } catch (_) { return P.json(503,{error:'Ekki tókst að staðfesta aðgang.'}); }
    // Notandi með afmarkaðar eignir (leigutaki, eldvarnarfulltrúi einnar eignar): aðeins skjöl þeirra eigna
    if (session && Array.isArray(session.eignir) && session.eignir.length && !(doc.fyrirtaeki_id != null && session.eignir.includes(Number(doc.fyrirtaeki_id)))) return P.json(403, { error: 'Óheimill aðgangur' });

    // ── Afhending ──
    // (a) Supabase Storage → skammlífur signed URL (líka fyrir opinbera fatið,
    //     svo við réttum ALDREI út beina/ágiskanlega slóð).
    if (doc.storage_path) {
      const sp = String(doc.storage_path);
      const slash = sp.indexOf('/');
      const bucket = slash > -1 ? sp.slice(0, slash) : sp;
      const objectPath = slash > -1 ? sp.slice(slash + 1) : '';
      // encodeURI sleppir # ? & + — skráarnafn með „#" (t.d. „Úttekt #12.pdf") sleit slóðinni og
      // skjalið opnaðist aldrei hjá viðskiptavininum. Hver hluti er kóðaður fyrir sig svo skástrikin
      // standi eftir sem skástrik. Sama lagfæring var gerð annars staðar 2026-11; þessi stóð eftir.
      const encPath = objectPath.split('/').map(encodeURIComponent).join('/');
      const sign = await fetch(`${P.SUPABASE_URL}/storage/v1/object/sign/${bucket}/${encPath}`, {
        method: 'POST',
        headers: { apikey: P.SUPABASE_KEY, Authorization: `Bearer ${P.SUPABASE_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ expiresIn: SIGN_TTL }),
      });
      if (sign.ok) {
        const s = await sign.json();
        const signed = s.signedURL || s.signedUrl;
        if (signed) {
          if(probe)return verifyPdf(P.SUPABASE_URL+'/storage/v1'+signed);
          return { statusCode: 302, headers: { Location: `${P.SUPABASE_URL}/storage/v1${signed}`, 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' }, body: '' };
        }
      }
      // fall-through ef signun bregst
    }

    // (b) Drive → Drive-proxy. Hann býr á BRUNAHÓLF (brunaholf.netlify.app/api/skjal),
    //     ekki slokkvitaeki (þar er ekkert skjal-fall → 404). Proxy-inn þjónar
    //     Drive-PDF án notenda-auðkenningar (server-hlið Google OAuth). Eignarhald
    //     skjalsins er þegar sannreynt hér að ofan svo aðeins skjöl félagsins berast.
    if (doc.drive_file_id && !String(doc.drive_file_id).startsWith('sb:')) {
      // Lota 13 (17.11.2026): /api/skjal lokast óinnskráðum — skjal-tóki (aðeins þetta skjal, 10 mín) fylgir.
      const st = await HUB.skjalToki(doc.drive_file_id).catch(() => '');
      const slod = `https://brunaholf.netlify.app/api/skjal?id=${encodeURIComponent(doc.drive_file_id)}` + (st ? `&st=${encodeURIComponent(st)}` : '');
      if(probe)return verifyPdf(slod);
      return { statusCode: 302, headers: { Location: slod, 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' }, body: '' };
    }

    return P.json(404, { error: 'Engin skrá tengd þessu skjali' });
  } catch (e) {
    return P.json(500, { error: String((e && e.message) || e) });
  }
};
