// _vakt-hash.cjs — efnis-hash samþykkisins sem ræsir Verkefnavaktina (verkefnalisti.vakt.hash).
// SAMA FALL og brunaholf/netlify/functions/_vakt.js og luna-bridge/vakt-hash.js. Próf allra þriggja bera það við sama
// fasta gildi — breytist eitt verða hin að fylgja.
'use strict';
const crypto = require('crypto');

function myndir(r) {
  if (Array.isArray(r.request_image_urls) && r.request_image_urls.length) return r.request_image_urls.map(String);
  return r.request_image_url ? [String(r.request_image_url)] : [];
}

function efnisHash(r) {
  const efni = [String(r.title || ''), String(r.description || ''), String(r.feedback || ''), String(r.vefur || ''), myndir(r)];
  return crypto.createHash('sha256').update(JSON.stringify(efni)).digest('hex');
}

module.exports = { myndir, efnisHash };
