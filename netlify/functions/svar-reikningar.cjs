// GET /api/svar-reikningar?digest_id=<email_digest.id>[&fyrirtaeki_id=<id>]
// Reikningarnir sem pósturinn gæti verið að spyrja um, raðaðir (samsvörun fremst), með PDF-slóð og tilbúnum svartexta.
// Aðeins innskráðir starfsmenn. Les aðeins — sendir ekkert. Reglan sjálf: _svar-reikningur.cjs.
'use strict';

const P = require('./_portal.cjs');
const H = require('./_starfshlid.cjs');
const R = require('./_svar-reikningur.cjs');

const lesa = async (qs) => {
  const r = await P.sbGet(qs);
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${(await r.text()).slice(0, 160)}`);
  return r.json();
};

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: P.secHeaders(), body: '' };
  if (event.httpMethod !== 'GET') return P.json(405, { error: 'GET' });
  const g = await H.krefjastStarfsmanns(event);
  if (g) return g;
  const p = event.queryStringParameters || {};
  const id = Number(p.digest_id);
  if (!Number.isInteger(id) || id <= 0) return P.json(400, { error: 'digest_id vantar' });
  try {
    const post = (await lesa(`email_digest?select=id,sender_email,subject,snippet,body_preview&id=eq.${id}&limit=1`))[0];
    if (!post) return P.json(404, { error: 'Pósturinn fannst ekki' });
    const svar = await R.finnaFyrirPost(lesa, post, { fyrirtaekiId: Number(p.fyrirtaeki_id) || null, grunnslod: P.SUPABASE_URL });
    svar.sjalfval = (R.sjalfvalinn(svar) || {}).num || null;   // ótvíræður: svarið má standa tilbúið
    return P.json(200, svar);
  } catch (e) {
    return P.json(502, { error: 'Náði ekki í reikningana: ' + String((e && e.message) || e).slice(0, 160) });
  }
};
