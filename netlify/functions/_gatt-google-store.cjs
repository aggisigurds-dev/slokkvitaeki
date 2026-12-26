'use strict';
const P=require('./_portal.cjs');
const one=async path=>{const r=await P.sbGet(path);if(!r.ok)throw Error('database unavailable');const j=await r.json();return j.length===1?j[0]:null};
const str=v=>encodeURIComponent(String(v));
module.exports={
 userById:id=>one('portal_notendur?id=eq.'+str(id)+'&select=id,base_id,email,nafn,hlutverk,eignir,active,pass_hash,locked_until,failed_attempts&limit=2'),
 companies:async id=>{const r=await P.sbGet('portal_users?base_id=eq.'+str(id)+'&active=eq.true&select=base_id,active,slug,theme,display_name&limit=20');if(!r.ok)throw Error('database unavailable');return await r.json()},
 linkBySub:sub=>one('portal_google_links?google_sub=eq.'+str(sub)+'&select=*&limit=2'),
 linkByUser:uid=>one('portal_google_links?portal_uid=eq.'+str(uid)+'&select=*&limit=2'),
 noteFailed:async u=>{const fails=Number(u.failed_attempts||0)+1;await P.sbPatch('portal_notendur?id=eq.'+str(u.id),{failed_attempts:fails,...(fails>=8?{locked_until:new Date(Date.now()+15*60000).toISOString()}:{})})},
 createLink:async row=>{const r=await P.sbPost('portal_google_links',row);if(!r.ok)return null;const j=await r.json();return j[0]||null}
};
